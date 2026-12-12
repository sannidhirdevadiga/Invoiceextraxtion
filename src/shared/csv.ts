import type { ProcessedDocumentRecord, ValidationStatus } from './types.ts';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Mitigate spreadsheet formula injection when exporting untrusted document text
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatValidationStatusLabel(status: ValidationStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified';
    case 'calculation_mismatch':
      return 'Calculation mismatch';
    case 'missing_info':
      return 'Missing information';
    case 'needs_review':
      return 'Needs review';
  }
}

export function buildInvoiceCsv(record: ProcessedDocumentRecord): string {
  const { data, validation } = record;
  const headers = [
    'Vendor',
    'Invoice Number',
    'Invoice Date',
    'Due Date',
    'Currency',
    'Line Item Description',
    'Quantity',
    'Unit Price',
    'Line Total',
    'Subtotal',
    'Tax',
    'Discount',
    'Grand Total',
    'Calculated Total',
    'Difference',
    'Validation Status',
  ];

  const statusLabel = formatValidationStatusLabel(validation.status);
  const rows: string[][] = [];

  if (data.lineItems.length === 0) {
    rows.push([
      escapeCsvCell(data.vendorName),
      escapeCsvCell(data.invoiceNumber),
      escapeCsvCell(data.invoiceDate),
      escapeCsvCell(data.dueDate),
      escapeCsvCell(data.currency),
      '',
      '',
      '',
      '',
      escapeCsvCell(data.subtotal),
      escapeCsvCell(data.tax),
      escapeCsvCell(data.discount),
      escapeCsvCell(data.grandTotal),
      escapeCsvCell(validation.expectedGrandTotal),
      escapeCsvCell(validation.grandTotalDifference),
      escapeCsvCell(statusLabel),
    ]);
  } else {
    data.lineItems.forEach((item) => {
      rows.push([
        escapeCsvCell(data.vendorName),
        escapeCsvCell(data.invoiceNumber),
        escapeCsvCell(data.invoiceDate),
        escapeCsvCell(data.dueDate),
        escapeCsvCell(data.currency),
        escapeCsvCell(item.description),
        escapeCsvCell(item.quantity),
        escapeCsvCell(item.unitPrice),
        escapeCsvCell(item.lineTotal),
        escapeCsvCell(data.subtotal),
        escapeCsvCell(data.tax),
        escapeCsvCell(data.discount),
        escapeCsvCell(data.grandTotal),
        escapeCsvCell(validation.expectedGrandTotal),
        escapeCsvCell(validation.grandTotalDifference),
        escapeCsvCell(statusLabel),
      ]);
    });
  }

  const lines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))];
  return '\uFEFF' + lines.join('\r\n');
}

export function triggerCsvDownload(record: ProcessedDocumentRecord): void {
  const csv = buildInvoiceCsv(record);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeBase = (
    record.data.invoiceNumber ||
    record.data.vendorName ||
    record.fileName.replace(/\.[^.]+$/, '') ||
    'papertrail-invoice'
  )
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  const link = document.createElement('a');
  link.href = url;
  link.download = `papertrail-${safeBase || 'export'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
