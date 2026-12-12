import type {
  InvoiceData,
  LineItemCheckResult,
  ValidationIssue,
  ValidationStatus,
  ValidationSummary,
} from './types.ts';

export const ROUNDING_TOLERANCE = 0.02;
export const LOW_CONFIDENCE_THRESHOLD = 0.78;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function parseStrictDate(value: string | null): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();

  // Accept strict ISO YYYY-MM-DD first
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month - 1 &&
      d.getUTCDate() === day
    ) {
      return d;
    }
    return null;
  }

  // Fallback parse for readable dates like "Mar 14, 2026"
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  if (d.getUTCFullYear() < 1970 || d.getUTCFullYear() > 2100) return null;
  return d;
}

const REQUIRED_FIELD_LABELS: Array<{ key: keyof InvoiceData; label: string }> = [
  { key: 'vendorName', label: 'Vendor name' },
  { key: 'invoiceNumber', label: 'Invoice number' },
  { key: 'invoiceDate', label: 'Invoice date' },
  { key: 'grandTotal', label: 'Grand total' },
];

const CONFIDENCE_FIELD_LABELS: Record<string, string> = {
  vendorName: 'Vendor name',
  invoiceNumber: 'Invoice number',
  invoiceDate: 'Invoice date',
  dueDate: 'Due date',
  currency: 'Currency',
  subtotal: 'Subtotal',
  tax: 'Tax',
  discount: 'Discount',
  grandTotal: 'Grand total',
};

export function validateInvoice(data: InvoiceData): ValidationSummary {
  const issues: ValidationIssue[] = [];
  const missingFields: string[] = [];
  const lowConfidenceFields: string[] = [];
  const lineItemChecks: Record<string, LineItemCheckResult> = {};

  let issueCounter = 0;
  const pushIssue = (issue: Omit<ValidationIssue, 'id'>) => {
    issueCounter += 1;
    issues.push({ id: `issue-${issueCounter}`, ...issue });
  };

  // 1. Required fields check
  for (const req of REQUIRED_FIELD_LABELS) {
    const val = data[req.key];
    const isEmpty =
      val === null ||
      val === undefined ||
      (typeof val === 'string' && val.trim() === '');
    if (isEmpty) {
      missingFields.push(req.key);
      pushIssue({
        code: 'MISSING_FIELD',
        severity: 'warning',
        field: req.key,
        title: `Missing ${req.label.toLowerCase()}`,
        message: `${req.label} was not found on the document and requires manual entry.`,
      });
    }
  }

  if (!data.dueDate || data.dueDate.trim() === '') {
    missingFields.push('dueDate');
  }

  // 2. Date validity & ordering
  const parsedInvoiceDate = data.invoiceDate
    ? parseStrictDate(data.invoiceDate)
    : null;
  const parsedDueDate = data.dueDate ? parseStrictDate(data.dueDate) : null;

  if (data.invoiceDate && data.invoiceDate.trim() !== '' && !parsedInvoiceDate) {
    pushIssue({
      code: 'INVALID_DATE',
      severity: 'error',
      field: 'invoiceDate',
      title: 'Invalid invoice date',
      message: `"${data.invoiceDate}" is not a valid calendar date. Use YYYY-MM-DD.`,
    });
  }

  if (data.dueDate && data.dueDate.trim() !== '' && !parsedDueDate) {
    pushIssue({
      code: 'INVALID_DATE',
      severity: 'warning',
      field: 'dueDate',
      title: 'Invalid due date',
      message: `"${data.dueDate}" is not a valid calendar date. Use YYYY-MM-DD.`,
    });
  }

  if (parsedInvoiceDate && parsedDueDate && parsedDueDate.getTime() < parsedInvoiceDate.getTime()) {
    pushIssue({
      code: 'DATE_ORDER',
      severity: 'warning',
      field: 'dueDate',
      title: 'Due date precedes invoice date',
      message: `Due date (${data.dueDate}) is earlier than the invoice date (${data.invoiceDate}).`,
    });
  }

  // 3. Line item checks
  const items = Array.isArray(data.lineItems) ? data.lineItems : [];
  if (items.length === 0) {
    pushIssue({
      code: 'NO_LINE_ITEMS',
      severity: 'warning',
      field: 'lineItems',
      title: 'No line items detected',
      message: 'No itemized rows were extracted. Verify against the original document.',
    });
  }

  let runningLineSum = 0;
  let hasAnyLineTotal = false;

  items.forEach((item, index) => {
    const rowLabel = item.description?.trim() || `Row ${index + 1}`;

    if (isFiniteNumber(item.quantity) && item.quantity <= 0) {
      pushIssue({
        code: 'INVALID_QUANTITY',
        severity: 'error',
        field: `lineItems.${item.id}.quantity`,
        lineItemId: item.id,
        title: `Invalid quantity on "${rowLabel}"`,
        message: `Quantity must be greater than zero (found ${item.quantity}).`,
      });
    }

    if (isFiniteNumber(item.unitPrice) && item.unitPrice < 0) {
      pushIssue({
        code: 'NEGATIVE_PRICE',
        severity: 'warning',
        field: `lineItems.${item.id}.unitPrice`,
        lineItemId: item.id,
        title: `Negative unit price on "${rowLabel}"`,
        message: `Unit price is negative (${item.unitPrice}). Confirm whether this is a credit or discount.`,
      });
    }

    if (
      isFiniteNumber(item.quantity) &&
      isFiniteNumber(item.unitPrice) &&
      isFiniteNumber(item.lineTotal)
    ) {
      const expected = round2(item.quantity * item.unitPrice);
      const actual = round2(item.lineTotal);
      const diff = round2(actual - expected);

      if (Math.abs(diff) > ROUNDING_TOLERANCE) {
        lineItemChecks[item.id] = {
          status: 'mismatch',
          expected,
          actual,
          difference: diff,
        };
        pushIssue({
          code: 'LINE_ITEM_MISMATCH',
          severity: 'error',
          field: `lineItems.${item.id}.lineTotal`,
          lineItemId: item.id,
          title: `Line calculation mismatch on "${rowLabel}"`,
          message: `${item.quantity} × ${item.unitPrice.toFixed(2)} equals ${expected.toFixed(2)}, but line total is ${actual.toFixed(2)}.`,
          expected,
          actual,
          difference: diff,
        });
      } else {
        lineItemChecks[item.id] = {
          status: 'verified',
          expected,
          actual,
          difference: diff,
        };
      }
      runningLineSum += actual;
      hasAnyLineTotal = true;
    } else if (isFiniteNumber(item.lineTotal)) {
      lineItemChecks[item.id] = {
        status: 'incomplete',
        expected: null,
        actual: round2(item.lineTotal),
        difference: null,
      };
      runningLineSum += round2(item.lineTotal);
      hasAnyLineTotal = true;
      pushIssue({
        code: 'MISSING_FIELD',
        severity: 'info',
        field: `lineItems.${item.id}`,
        lineItemId: item.id,
        title: `Incomplete pricing on "${rowLabel}"`,
        message: 'Quantity or unit price is missing for this line item.',
      });
    } else if (isFiniteNumber(item.quantity) && isFiniteNumber(item.unitPrice)) {
      const expected = round2(item.quantity * item.unitPrice);
      lineItemChecks[item.id] = {
        status: 'incomplete',
        expected,
        actual: null,
        difference: null,
      };
      runningLineSum += expected;
      hasAnyLineTotal = true;
      pushIssue({
        code: 'MISSING_FIELD',
        severity: 'warning',
        field: `lineItems.${item.id}.lineTotal`,
        lineItemId: item.id,
        title: `Missing line total on "${rowLabel}"`,
        message: `Expected ${expected.toFixed(2)} from quantity × unit price, but line total is missing.`,
        expected,
        actual: null,
        difference: null,
      });
    } else {
      lineItemChecks[item.id] = {
        status: 'incomplete',
        expected: null,
        actual: null,
        difference: null,
      };
    }
  });

  const lineItemsSum = hasAnyLineTotal ? round2(runningLineSum) : null;
  const invoiceSubtotal = isFiniteNumber(data.subtotal) ? round2(data.subtotal) : null;
  const expectedSubtotal = lineItemsSum;
  let subtotalDifference: number | null = null;

  // 4. Subtotal consistency
  if (expectedSubtotal !== null && invoiceSubtotal !== null) {
    subtotalDifference = round2(invoiceSubtotal - expectedSubtotal);
    if (Math.abs(subtotalDifference) > ROUNDING_TOLERANCE) {
      pushIssue({
        code: 'SUBTOTAL_MISMATCH',
        severity: 'error',
        field: 'subtotal',
        title: 'Subtotal does not match line items',
        message: `Line items sum to ${expectedSubtotal.toFixed(2)}, while the invoice subtotal reads ${invoiceSubtotal.toFixed(2)}.`,
        expected: expectedSubtotal,
        actual: invoiceSubtotal,
        difference: subtotalDifference,
      });
    }
  }

  // 5. Tax & discount sanity
  const taxVal = isFiniteNumber(data.tax) ? round2(data.tax) : 0;
  const discountVal = isFiniteNumber(data.discount) ? round2(Math.abs(data.discount)) : 0;

  if (isFiniteNumber(data.tax) && data.tax < 0) {
    pushIssue({
      code: 'TAX_ANOMALY',
      severity: 'warning',
      field: 'tax',
      title: 'Negative tax value',
      message: `Tax is negative (${data.tax.toFixed(2)}). Confirm whether this represents a tax rebate.`,
    });
  }

  const baseForGrandTotal =
    lineItemsSum !== null
      ? lineItemsSum
      : invoiceSubtotal !== null
        ? invoiceSubtotal
        : null;

  if (
    baseForGrandTotal !== null &&
    baseForGrandTotal > 0 &&
    isFiniteNumber(data.tax) &&
    data.tax > 0
  ) {
    const impliedRate = data.tax / baseForGrandTotal;
    if (impliedRate > 0.35) {
      pushIssue({
        code: 'TAX_ANOMALY',
        severity: 'warning',
        field: 'tax',
        title: 'Unusually high tax rate',
        message: `Implied tax rate is ${(impliedRate * 100).toFixed(1)}% of subtotal. Verify tax figure.`,
      });
    }
  }

  // 6. Grand total reconciliation
  const expectedGrandTotal =
    baseForGrandTotal !== null
      ? round2(baseForGrandTotal + taxVal - discountVal)
      : null;
  const invoiceGrandTotal = isFiniteNumber(data.grandTotal)
    ? round2(data.grandTotal)
    : null;

  let grandTotalDifference: number | null = null;
  if (expectedGrandTotal !== null && invoiceGrandTotal !== null) {
    grandTotalDifference = round2(invoiceGrandTotal - expectedGrandTotal);
    if (Math.abs(grandTotalDifference) > ROUNDING_TOLERANCE) {
      pushIssue({
        code: 'GRAND_TOTAL_MISMATCH',
        severity: 'error',
        field: 'grandTotal',
        title: 'Grand total mismatch detected',
        message: `Calculated total is ${expectedGrandTotal.toFixed(2)}, but the invoice states ${invoiceGrandTotal.toFixed(2)} (difference of ${grandTotalDifference > 0 ? '+' : ''}${grandTotalDifference.toFixed(2)}).`,
        expected: expectedGrandTotal,
        actual: invoiceGrandTotal,
        difference: grandTotalDifference,
      });
    }
  }

  // 7. Low confidence audit
  if (data.confidences) {
    for (const [key, score] of Object.entries(data.confidences)) {
      if (typeof score === 'number' && score > 0 && score < LOW_CONFIDENCE_THRESHOLD) {
        lowConfidenceFields.push(key);
        pushIssue({
          code: 'LOW_CONFIDENCE',
          severity: 'info',
          field: key,
          title: `Low extraction confidence on ${(CONFIDENCE_FIELD_LABELS[key] || key).toLowerCase()}`,
          message: `Confidence score is ${Math.round(score * 100)}%. Visually confirm this field against the source document.`,
        });
      }
    }
  }

  // 8. Overall status resolution
  const hasCalculationMismatch = issues.some(
    (i) =>
      i.code === 'GRAND_TOTAL_MISMATCH' ||
      i.code === 'SUBTOTAL_MISMATCH' ||
      i.code === 'LINE_ITEM_MISMATCH',
  );
  const hasRequiredMissing = REQUIRED_FIELD_LABELS.some((r) =>
    missingFields.includes(r.key),
  );
  const hasWarningsOrErrors = issues.some(
    (i) => i.severity === 'error' || i.severity === 'warning',
  );

  let status: ValidationStatus = 'verified';
  if (hasCalculationMismatch) {
    status = 'calculation_mismatch';
  } else if (hasRequiredMissing) {
    status = 'missing_info';
  } else if (hasWarningsOrErrors || lowConfidenceFields.length > 0) {
    status = 'needs_review';
  }

  return {
    status,
    issues,
    lineItemsSum,
    expectedSubtotal,
    invoiceSubtotal,
    subtotalDifference,
    expectedGrandTotal,
    invoiceGrandTotal,
    grandTotalDifference,
    lineItemChecks,
    missingFields,
    lowConfidenceFields,
    tolerance: ROUNDING_TOLERANCE,
  };
}
