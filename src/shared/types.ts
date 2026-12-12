export interface InvoiceLineItem {
  id: string;
  description: string | null;
  quantity: number | null;
  unitPrice: number | null;
  lineTotal: number | null;
  confidence?: number | null;
}

export interface FieldConfidences {
  vendorName?: number | null;
  invoiceNumber?: number | null;
  invoiceDate?: number | null;
  dueDate?: number | null;
  currency?: number | null;
  subtotal?: number | null;
  tax?: number | null;
  discount?: number | null;
  grandTotal?: number | null;
}

export interface InvoiceData {
  vendorName: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  currency: string | null;
  lineItems: InvoiceLineItem[];
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  grandTotal: number | null;
  confidences: FieldConfidences;
  notes?: string | null;
}

export type ValidationStatus =
  | 'verified'
  | 'calculation_mismatch'
  | 'needs_review'
  | 'missing_info';

export type ValidationIssueCode =
  | 'MISSING_FIELD'
  | 'INVALID_DATE'
  | 'DATE_ORDER'
  | 'INVALID_QUANTITY'
  | 'NEGATIVE_PRICE'
  | 'LINE_ITEM_MISMATCH'
  | 'SUBTOTAL_MISMATCH'
  | 'TAX_ANOMALY'
  | 'GRAND_TOTAL_MISMATCH'
  | 'LOW_CONFIDENCE'
  | 'NO_LINE_ITEMS';

export interface ValidationIssue {
  id: string;
  code: ValidationIssueCode;
  severity: 'error' | 'warning' | 'info';
  field: string;
  lineItemId?: string;
  title: string;
  message: string;
  expected?: number | null;
  actual?: number | null;
  difference?: number | null;
}

export interface LineItemCheckResult {
  status: 'verified' | 'mismatch' | 'incomplete';
  expected: number | null;
  actual: number | null;
  difference: number | null;
}

export interface ValidationSummary {
  status: ValidationStatus;
  issues: ValidationIssue[];
  lineItemsSum: number | null;
  expectedSubtotal: number | null;
  invoiceSubtotal: number | null;
  subtotalDifference: number | null;
  expectedGrandTotal: number | null;
  invoiceGrandTotal: number | null;
  grandTotalDifference: number | null;
  lineItemChecks: Record<string, LineItemCheckResult>;
  missingFields: string[];
  lowConfidenceFields: string[];
  tolerance: number;
}

export type ExtractionMethod = 'gemini' | 'pdf-fallback' | 'sample';

export interface ProcessedDocumentRecord {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  processedAt: string;
  extractionMethod: ExtractionMethod;
  isSample?: boolean;
  sampleLabel?: string;
  sampleSummary?: string;
  previewDataUrl?: string | null;
  data: InvoiceData;
  validation: ValidationSummary;
}
