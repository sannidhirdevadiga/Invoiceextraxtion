import { GoogleGenAI, Type } from '@google/genai';
import type { ExtractionMethod, InvoiceData } from '../src/shared/types.ts';
import {
  extractRawTextFromPdfBuffer,
  parseInvoiceFromRawText,
} from './pdfFallback.ts';

export type SupportedMime = 'application/pdf' | 'image/png' | 'image/jpeg';

export function detectVerifiedMimeType(buffer: Buffer): SupportedMime | null {
  if (buffer.length < 8) return null;

  // PDF magic bytes: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  return null;
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are a precision financial document extraction engine for PAPERTRAIL.
Analyze the uploaded invoice or receipt image/PDF and extract every visible field into structured JSON.

CRITICAL RULES:
1. NEVER invent, guess, or fabricate values that are not explicitly visible on the document. If a field is missing, obscured, or absent, return null.
2. NEVER auto-correct arithmetic errors. Report the EXACT numbers printed on the document (including subtotal, tax, discount, line totals, and grand total) even when the document's math is wrong—our downstream deterministic audit engine checks the arithmetic.
3. Format dates as YYYY-MM-DD whenever the calendar date is unambiguous; otherwise preserve the exact printed date string.
4. Report currency as a 3-letter ISO 4217 code (e.g., USD, INR, EUR, GBP) when identifiable from symbols or text, or null if absent.
5. For every extracted top-level field and line item, assign a realistic confidence score between 0.0 and 1.0 reflecting visual legibility and certainty (return null confidence when the field value itself is null).
6. Extract every individual line item row accurately in document order.`;

const INVOICE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    vendorName: { type: Type.STRING, nullable: true },
    invoiceNumber: { type: Type.STRING, nullable: true },
    invoiceDate: { type: Type.STRING, nullable: true },
    dueDate: { type: Type.STRING, nullable: true },
    currency: { type: Type.STRING, nullable: true },
    subtotal: { type: Type.NUMBER, nullable: true },
    tax: { type: Type.NUMBER, nullable: true },
    discount: { type: Type.NUMBER, nullable: true },
    grandTotal: { type: Type.NUMBER, nullable: true },
    notes: { type: Type.STRING, nullable: true },
    confidences: {
      type: Type.OBJECT,
      properties: {
        vendorName: { type: Type.NUMBER, nullable: true },
        invoiceNumber: { type: Type.NUMBER, nullable: true },
        invoiceDate: { type: Type.NUMBER, nullable: true },
        dueDate: { type: Type.NUMBER, nullable: true },
        currency: { type: Type.NUMBER, nullable: true },
        subtotal: { type: Type.NUMBER, nullable: true },
        tax: { type: Type.NUMBER, nullable: true },
        discount: { type: Type.NUMBER, nullable: true },
        grandTotal: { type: Type.NUMBER, nullable: true },
      },
    },
    lineItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING, nullable: true },
          quantity: { type: Type.NUMBER, nullable: true },
          unitPrice: { type: Type.NUMBER, nullable: true },
          lineTotal: { type: Type.NUMBER, nullable: true },
          confidence: { type: Type.NUMBER, nullable: true },
        },
      },
    },
  },
  required: ['lineItems'],
};

function toNullableString(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNullableNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v.replace(/[,$\s₹€£]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toConfidence(v: unknown): number | null {
  const n = toNullableNumber(v);
  if (n === null) return null;
  return Math.max(0, Math.min(1, n));
}

function sanitizeExtractedPayload(raw: Record<string, unknown>): InvoiceData {
  const rawConf = (raw.confidences ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(raw.lineItems) ? raw.lineItems : [];

  return {
    vendorName: toNullableString(raw.vendorName),
    invoiceNumber: toNullableString(raw.invoiceNumber),
    invoiceDate: toNullableString(raw.invoiceDate),
    dueDate: toNullableString(raw.dueDate),
    currency: toNullableString(raw.currency)?.toUpperCase() ?? null,
    subtotal: toNullableNumber(raw.subtotal),
    tax: toNullableNumber(raw.tax),
    discount: toNullableNumber(raw.discount),
    grandTotal: toNullableNumber(raw.grandTotal),
    notes: toNullableString(raw.notes),
    confidences: {
      vendorName: toConfidence(rawConf.vendorName),
      invoiceNumber: toConfidence(rawConf.invoiceNumber),
      invoiceDate: toConfidence(rawConf.invoiceDate),
      dueDate: toConfidence(rawConf.dueDate),
      currency: toConfidence(rawConf.currency),
      subtotal: toConfidence(rawConf.subtotal),
      tax: toConfidence(rawConf.tax),
      discount: toConfidence(rawConf.discount),
      grandTotal: toConfidence(rawConf.grandTotal),
    },
    lineItems: rawItems.map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        id: `item-${idx + 1}`,
        description: toNullableString(obj.description),
        quantity: toNullableNumber(obj.quantity),
        unitPrice: toNullableNumber(obj.unitPrice),
        lineTotal: toNullableNumber(obj.lineTotal),
        confidence: toConfidence(obj.confidence),
      };
    }),
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function extractInvoiceFromBuffer(
  buffer: Buffer,
  mimeType: SupportedMime,
): Promise<{ data: InvoiceData; method: ExtractionMethod }> {
  const ai = getGeminiClient();

  if (ai) {
    const base64Data = buffer.toString('base64');
    const maxAttempts = 2;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: 'Extract all invoice and receipt details, line items, financial totals, and field confidence scores from this document.',
              },
            ],
          },
          config: {
            systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: INVOICE_RESPONSE_SCHEMA,
          },
        });

        const text = response.text?.trim();
        if (!text) {
          throw new Error('Model returned an empty extraction payload.');
        }

        const parsed = JSON.parse(text) as Record<string, unknown>;
        return {
          data: sanitizeExtractedPayload(parsed),
          method: 'gemini',
        };
      } catch (err) {
        lastError = err;
        const message = err instanceof Error ? err.message : String(err);
        const isTransient = /503|429|timeout|network|UNAVAILABLE/i.test(message);
        if (attempt < maxAttempts && isTransient) {
          await sleep(650 * attempt);
          continue;
        }
        break;
      }
    }

    // If Gemini failed on a text-based PDF, try deterministic PDF fallback before failing
    if (mimeType === 'application/pdf') {
      const rawText = extractRawTextFromPdfBuffer(buffer);
      if (rawText.length >= 25) {
        return {
          data: parseInvoiceFromRawText(rawText),
          method: 'pdf-fallback',
        };
      }
    }

    const errMsg =
      lastError instanceof Error ? lastError.message : 'Document extraction failed.';
    throw new Error(
      `Document extraction service could not process this file: ${errMsg}`,
    );
  }

  // No Gemini API key configured: genuine PDF text parser fallback if PDF has readable text
  if (mimeType === 'application/pdf') {
    const rawText = extractRawTextFromPdfBuffer(buffer);
    if (rawText.length >= 25) {
      return {
        data: parseInvoiceFromRawText(rawText),
        method: 'pdf-fallback',
      };
    }
    throw new Error(
      'This PDF appears to be scanned or image-only, and server-side AI extraction is not configured. Configure GEMINI_API_KEY in Settings > Secrets to extract scanned PDFs and images.',
    );
  }

  throw new Error(
    'Server-side document vision extraction requires GEMINI_API_KEY in Settings > Secrets to read PNG/JPEG invoices.',
  );
}
