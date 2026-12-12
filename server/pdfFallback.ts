import zlib from 'node:zlib';
import type { InvoiceData, InvoiceLineItem } from '../src/shared/types.ts';

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractTextFromPdfStream(content: string): string[] {
  const chunks: string[] = [];
  // Extract parenthesized literal strings inside Tj / TJ operators
  const tjMatches = content.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
  for (const m of tjMatches) {
    const decoded = decodePdfLiteralString(m[1]).trim();
    if (decoded) chunks.push(decoded);
  }

  const tjArrayMatches = content.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const m of tjArrayMatches) {
    const inner = m[1];
    const parts: string[] = [];
    const strMatches = inner.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
    for (const sm of strMatches) {
      parts.push(decodePdfLiteralString(sm[1]));
    }
    const joined = parts.join('').trim();
    if (joined) chunks.push(joined);
  }

  return chunks;
}

export function extractRawTextFromPdfBuffer(buffer: Buffer): string {
  const latin = buffer.toString('latin1');
  const lines: string[] = [];

  // Scan stream ... endstream blocks, decompressing FlateDecode where possible
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRegex.exec(latin)) !== null) {
    const streamBody = match[1];
    const streamBuf = Buffer.from(streamBody, 'latin1');

    let textCandidate = '';
    try {
      const inflated = zlib.inflateSync(streamBuf);
      textCandidate = inflated.toString('utf8');
    } catch {
      try {
        const inflatedRaw = zlib.inflateRawSync(streamBuf);
        textCandidate = inflatedRaw.toString('utf8');
      } catch {
        textCandidate = streamBody;
      }
    }

    if (textCandidate.includes('Tj') || textCandidate.includes('TJ')) {
      const extracted = extractTextFromPdfStream(textCandidate);
      lines.push(...extracted);
    }
  }

  return lines.join('\n').trim();
}

function parseNumber(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[,$\s₹€£]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function detectCurrency(text: string): string | null {
  if (text.includes('₹') || /\bINR\b/i.test(text)) return 'INR';
  if (text.includes('€') || /\bEUR\b/i.test(text)) return 'EUR';
  if (text.includes('£') || /\bGBP\b/i.test(text)) return 'GBP';
  if (text.includes('$') || /\bUSD\b/i.test(text)) return 'USD';
  return null;
}

function normalizeDateToIso(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const d = new Date(trimmed);
  if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1990 && d.getUTCFullYear() <= 2100) {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return trimmed;
}

export function parseInvoiceFromRawText(rawText: string): InvoiceData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fullText = lines.join('\n');
  const currency = detectCurrency(fullText);

  const vendorCandidate =
    lines.find(
      (l) =>
        l.length >= 3 &&
        l.length <= 80 &&
        !/^(invoice|receipt|tax invoice|bill to|date|page)/i.test(l),
    ) ?? null;

  const invNumMatch =
    fullText.match(
      /(?:invoice\s*(?:no\.?|number|#)|inv\s*#?)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-/]{2,28})/i,
    );
  const invoiceNumber = invNumMatch ? invNumMatch[1].trim() : null;

  const invDateMatch = fullText.match(
    /(?:invoice\s*date|issued|date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/i,
  );
  const invoiceDate = normalizeDateToIso(invDateMatch ? invDateMatch[1] : null);

  const dueDateMatch = fullText.match(
    /(?:due\s*date|payment\s*due)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/i,
  );
  const dueDate = normalizeDateToIso(dueDateMatch ? dueDateMatch[1] : null);

  const subtotalMatch = fullText.match(
    /sub[\s-]*total\s*[:\-]?\s*[$₹€£]?\s*([\d,]+\.\d{2})/i,
  );
  const taxMatch = fullText.match(
    /(?:tax|vat|gst)\s*(?:\([^)]*\))?\s*[:\-]?\s*[$₹€£]?\s*([\d,]+\.\d{2})/i,
  );
  const discountMatch = fullText.match(
    /discount\s*[:\-]?\s*-?\s*[$₹€£]?\s*([\d,]+\.\d{2})/i,
  );
  const grandTotalMatch = fullText.match(
    /(?:grand\s*total|total\s*due|amount\s*due|balance\s*due|total)\s*[:\-]?\s*[$₹€£]?\s*([\d,]+\.\d{2})/i,
  );

  // Extract tabular line items matching "Description   Qty   UnitPrice   Total"
  const lineItems: InvoiceLineItem[] = [];
  let rowIdx = 0;
  for (const line of lines) {
    if (/^(subtotal|sub-total|tax|vat|gst|discount|total|grand total|amount due)/i.test(line)) {
      continue;
    }
    const rowMatch = line.match(
      /^(.{3,70}?)\s+(\d+(?:\.\d+)?)\s+[$₹€£]?([\d,]+\.\d{2})\s+[$₹€£]?([\d,]+\.\d{2})$/,
    );
    if (rowMatch) {
      rowIdx += 1;
      lineItems.push({
        id: `line-${rowIdx}`,
        description: rowMatch[1].trim(),
        quantity: parseNumber(rowMatch[2]),
        unitPrice: parseNumber(rowMatch[3]),
        lineTotal: parseNumber(rowMatch[4]),
        confidence: 0.72,
      });
    }
  }

  return {
    vendorName: vendorCandidate,
    invoiceNumber,
    invoiceDate,
    dueDate,
    currency,
    lineItems,
    subtotal: parseNumber(subtotalMatch?.[1]),
    tax: parseNumber(taxMatch?.[1]),
    discount: parseNumber(discountMatch?.[1]),
    grandTotal: parseNumber(grandTotalMatch?.[1]),
    confidences: {
      vendorName: vendorCandidate ? 0.68 : null,
      invoiceNumber: invoiceNumber ? 0.76 : null,
      invoiceDate: invoiceDate ? 0.74 : null,
      dueDate: dueDate ? 0.74 : null,
      currency: currency ? 0.8 : null,
      subtotal: subtotalMatch ? 0.75 : null,
      tax: taxMatch ? 0.75 : null,
      discount: discountMatch ? 0.72 : null,
      grandTotal: grandTotalMatch ? 0.78 : null,
    },
    notes: 'Extracted via server-side PDF text parser fallback.',
  };
}
