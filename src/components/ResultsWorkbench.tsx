import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  HelpCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  InvoiceData,
  InvoiceLineItem,
  ProcessedDocumentRecord,
} from '../shared/types.ts';
import {
  LOW_CONFIDENCE_THRESHOLD,
  validateInvoice,
} from '../shared/validation.ts';
import { triggerCsvDownload } from '../shared/csv.ts';
import { formatFileSize, formatMoney } from '../shared/format.ts';
import { generateDocumentPreviewSvgDataUrl } from '../data/samples.ts';
import { StatusIndicator } from './StatusIndicator.tsx';
import { MagneticButton } from './MagneticButton.tsx';

interface ResultsWorkbenchProps {
  record: ProcessedDocumentRecord;
  localPreviewUrl?: string | null;
  onBack: () => void;
  onSaveRecord: (updated: ProcessedDocumentRecord) => Promise<void>;
}

function parseOptionalNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const cleaned = trimmed.replace(/,/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function ConfidenceTag({
  value,
  isMissing,
}: {
  value?: number | null;
  isMissing?: boolean;
}) {
  if (isMissing) {
    return <span className="font-mono text-[11px] text-[#85827C]">Missing</span>;
  }
  if (value === null || value === undefined) return null;
  const pct = Math.round(value * 100);
  const low = value < LOW_CONFIDENCE_THRESHOLD;
  return (
    <span
      className={`font-mono text-[11px] tabular-figures ${
        low ? 'text-[#C76B48] font-medium' : 'text-[#85827C]'
      }`}
    >
      {low ? `Low · ${pct}%` : `${pct}%`}
    </span>
  );
}

export function ResultsWorkbench({
  record,
  localPreviewUrl,
  onBack,
  onSaveRecord,
}: ResultsWorkbenchProps) {
  const [draft, setDraft] = useState<InvoiceData>(record.data);
  const [zoom, setZoom] = useState(1);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(false);
  const [csvExported, setCsvExported] = useState(false);

  // Sync draft when user switches to a different record or sample
  useEffect(() => {
    setDraft(record.data);
    setZoom(1);
    setHasUnsavedEdits(false);
    setSaveFeedback(false);
  }, [record.id]);

  // Live deterministic revalidation on every single field edit
  const liveValidation = useMemo(() => validateInvoice(draft), [draft]);

  const currentRecord: ProcessedDocumentRecord = useMemo(
    () => ({
      ...record,
      data: draft,
      validation: liveValidation,
    }),
    [record, draft, liveValidation],
  );

  const updateField = <K extends keyof InvoiceData>(
    key: K,
    value: InvoiceData[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setHasUnsavedEdits(true);
  };

  const updateLineItem = (
    id: string,
    patch: Partial<InvoiceLineItem>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
    setHasUnsavedEdits(true);
  };

  const addLineItem = () => {
    const newId = `item-${Date.now()}`;
    setDraft((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        {
          id: newId,
          description: '',
          quantity: 1,
          unitPrice: 0,
          lineTotal: 0,
          confidence: 1,
        },
      ],
    }));
    setHasUnsavedEdits(true);
  };

  const removeLineItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== id),
    }));
    setHasUnsavedEdits(true);
  };

  const handleSave = async () => {
    if (record.isSample || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveRecord(currentRecord);
      setHasUnsavedEdits(false);
      setSaveFeedback(true);
      window.setTimeout(() => setSaveFeedback(false), 2200);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    triggerCsvDownload(currentRecord);
    setCsvExported(true);
    window.setTimeout(() => setCsvExported(false), 2400);
  };

  const resolvedPreviewSrc = useMemo(() => {
    if (localPreviewUrl) return localPreviewUrl;
    if (record.previewDataUrl) return record.previewDataUrl;
    return generateDocumentPreviewSvgDataUrl(record.data, {
      badge: 'RECONSTRUCTED ARCHIVE REFERENCE',
      mismatchHighlight: record.validation.status === 'calculation_mismatch',
    });
  }, [localPreviewUrl, record]);

  const isLocalPdf =
    Boolean(localPreviewUrl) && record.mimeType === 'application/pdf';

  const currency = draft.currency || 'USD';
  const hasGrandTotalMismatch =
    liveValidation.grandTotalDifference !== null &&
    Math.abs(liveValidation.grandTotalDifference) > liveValidation.tolerance;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-[calc(100vh-4rem)] bg-[#F6F3EC] pb-24 pt-8"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E3DDD2] pb-5">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#5E5B55] hover:text-[#20201E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to workspace</span>
            </button>
            <span className="text-[#D4CDC0]" aria-hidden="true">
              /
            </span>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#85827C]">
              <span className="font-mono text-[#20201E]">{record.fileName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-figures">
                {formatFileSize(record.fileSize)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {record.isSample
                  ? 'Sample demonstration'
                  : record.extractionMethod === 'pdf-fallback'
                    ? 'PDF text extraction'
                    : 'Document vision extraction'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!record.isSample && (
              <MagneticButton
                variant="secondary"
                size="sm"
                disabled={!hasUnsavedEdits || isSaving}
                onClick={handleSave}
              >
                {saveFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#2E6F4E]" />
                    <span>Saved to history</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span>{isSaving ? 'Saving…' : 'Save changes'}</span>
                  </>
                )}
              </MagneticButton>
            )}

            <MagneticButton
              variant="primary"
              size="sm"
              onClick={handleExportCsv}
            >
              {csvExported ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#F0B69C]" />
                  <span>CSV downloaded</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </>
              )}
            </MagneticButton>
          </div>
        </div>

        {/* Sample transparency banner */}
        {record.isSample && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#C76B48]/35 bg-[#FCF6F2] px-5 py-3.5 text-sm text-[#672F29]">
            <p>
              <strong className="font-semibold">
                {record.sampleLabel || 'Sample demonstration'}:
              </strong>{' '}
              This is a curated demonstration document. Edit any line item, tax,
              or total on the right to see live arithmetic revalidation.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-[#672F29] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Upload your own file
            </button>
          </div>
        )}

        {/* Two-column desktop split (stacks cleanly on tablet/mobile) */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* LEFT: Original Document Preview + Zoom Controls */}
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <div className="border border-[#E3DDD2] bg-white">
              <div className="flex items-center justify-between border-b border-[#E3DDD2] px-4 py-3">
                <span className="font-mono text-xs text-[#85827C]">
                  Source document
                </span>
                {!isLocalPdf && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                      aria-label="Zoom out"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E3DDD2] text-[#20201E] hover:bg-[#F6F3EC] transition-colors cursor-pointer"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-12 text-center font-mono text-xs text-[#5E5B55] tabular-figures">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                      aria-label="Zoom in"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#E3DDD2] text-[#20201E] hover:bg-[#F6F3EC] transition-colors cursor-pointer"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      aria-label="Reset zoom"
                      className="ml-1 inline-flex h-8 w-8 items-center justify-center border border-[#E3DDD2] text-[#5E5B55] hover:bg-[#F6F3EC] hover:text-[#20201E] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="h-[460px] overflow-auto bg-[#EFEAE0]/60 p-4 sm:h-[580px] lg:h-[680px]">
                {isLocalPdf && localPreviewUrl ? (
                  <iframe
                    src={localPreviewUrl}
                    title={record.fileName}
                    className="h-full w-full border border-[#E3DDD2] bg-white"
                  />
                ) : (
                  <div className="flex min-h-full items-start justify-center">
                    <img
                      src={resolvedPreviewSrc}
                      alt={`Original document preview for ${record.fileName}`}
                      style={{
                        width: `${Math.round(zoom * 100)}%`,
                        maxWidth: 'none',
                      }}
                      className="border border-[#E3DDD2] bg-white shadow-sm transition-all duration-150"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Structured Editable Ledger & Validation Audit */}
          <div className="space-y-8 lg:col-span-7">
            {/* 1. Overall Validation Summary & Arithmetic Reconciliation */}
            <motion.div
              layout
              className={`border p-6 transition-colors ${
                liveValidation.status === 'calculation_mismatch'
                  ? 'border-[#672F29]/40 bg-[#FDF5F2]'
                  : liveValidation.status === 'verified'
                    ? 'border-[#2E6F4E]/30 bg-white'
                    : 'border-[#C76B48]/40 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3DDD2] pb-4">
                <div>
                  <p className="font-mono text-[11px] text-[#85827C]">
                    Audit reconciliation
                  </p>
                  <div className="mt-1.5 flex items-center gap-3">
                    <StatusIndicator status={liveValidation.status} />
                    <span className="text-xs text-[#85827C]">
                      · {liveValidation.issues.length === 0
                        ? 'All mathematical and field checks passed'
                        : `${liveValidation.issues.length} ${liveValidation.issues.length === 1 ? 'finding' : 'findings'} flagged`}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#85827C]">
                  Tolerance ±{formatMoney(liveValidation.tolerance, currency)}
                </span>
              </div>

              {/* Explicit Invoice vs Calculated vs Difference strip */}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="border border-[#E3DDD2] bg-[#FAF8F3] p-4">
                  <p className="font-mono text-[11px] text-[#85827C]">
                    Invoice total
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-[#20201E] tabular-figures">
                    {formatMoney(liveValidation.invoiceGrandTotal, currency)}
                  </p>
                </div>

                <div className="border border-[#E3DDD2] bg-[#FAF8F3] p-4">
                  <p className="font-mono text-[11px] text-[#85827C]">
                    Calculated total
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold text-[#20201E] tabular-figures">
                    {formatMoney(liveValidation.expectedGrandTotal, currency)}
                  </p>
                </div>

                <div
                  className={`border p-4 ${
                    hasGrandTotalMismatch
                      ? 'border-[#672F29] bg-[#672F29] text-[#F6F3EC]'
                      : 'border-[#E3DDD2] bg-[#FAF8F3] text-[#2E6F4E]'
                  }`}
                >
                  <p
                    className={`font-mono text-[11px] ${
                      hasGrandTotalMismatch ? 'text-[#F0B69C]' : 'text-[#85827C]'
                    }`}
                  >
                    Difference
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-figures">
                    {liveValidation.grandTotalDifference !== null
                      ? formatMoney(
                          liveValidation.grandTotalDifference,
                          currency,
                          true,
                        )
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Detailed issues list */}
              <AnimatePresence initial={false}>
                {liveValidation.issues.length > 0 && (
                  <motion.ul
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-5 divide-y divide-[#E3DDD2] border-t border-[#E3DDD2] pt-2"
                  >
                    {liveValidation.issues.map((issue) => (
                      <li
                        key={issue.id}
                        className="flex items-start gap-3 py-3 text-sm"
                      >
                        {issue.severity === 'error' ? (
                          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#672F29]" />
                        ) : issue.severity === 'warning' ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C76B48]" />
                        ) : (
                          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#85827C]" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#20201E]">
                            {issue.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#5E5B55]">
                            {issue.message}
                          </p>
                        </div>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </motion.div>

            {/* 2. Editable Invoice Details */}
            <div className="border border-[#E3DDD2] bg-white p-6">
              <div className="mb-5 flex items-baseline justify-between border-b border-[#E3DDD2] pb-3">
                <h2 className="font-serif text-xl font-normal text-[#20201E]">
                  Invoice details
                </h2>
                <span className="font-mono text-[11px] text-[#85827C]">
                  Click any field to edit
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="field-vendor"
                      className="text-xs font-medium text-[#5E5B55]"
                    >
                      Vendor name
                    </label>
                    <ConfidenceTag
                      value={draft.confidences.vendorName}
                      isMissing={!draft.vendorName}
                    />
                  </div>
                  <input
                    id="field-vendor"
                    type="text"
                    value={draft.vendorName ?? ''}
                    placeholder="Missing on document"
                    onChange={(e) =>
                      updateField(
                        'vendorName',
                        e.target.value.trim() === '' ? null : e.target.value,
                      )
                    }
                    className={`w-full border px-3.5 py-2.5 text-sm text-[#20201E] placeholder:text-[#A9A399] focus:border-[#C76B48] focus:outline-none ${
                      !draft.vendorName
                        ? 'border-[#C76B48]/50 bg-[#FCF9F6]'
                        : 'border-[#E3DDD2] bg-[#FAF8F3]/60'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="field-inv-number"
                      className="text-xs font-medium text-[#5E5B55]"
                    >
                      Invoice number
                    </label>
                    <ConfidenceTag
                      value={draft.confidences.invoiceNumber}
                      isMissing={!draft.invoiceNumber}
                    />
                  </div>
                  <input
                    id="field-inv-number"
                    type="text"
                    value={draft.invoiceNumber ?? ''}
                    placeholder="Missing on document"
                    onChange={(e) =>
                      updateField(
                        'invoiceNumber',
                        e.target.value.trim() === '' ? null : e.target.value,
                      )
                    }
                    className={`w-full border px-3.5 py-2.5 font-mono text-sm text-[#20201E] placeholder:text-[#A9A399] focus:border-[#C76B48] focus:outline-none ${
                      !draft.invoiceNumber
                        ? 'border-[#C76B48]/50 bg-[#FCF9F6]'
                        : 'border-[#E3DDD2] bg-[#FAF8F3]/60'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="field-currency"
                      className="text-xs font-medium text-[#5E5B55]"
                    >
                      Currency (ISO)
                    </label>
                    <ConfidenceTag
                      value={draft.confidences.currency}
                      isMissing={!draft.currency}
                    />
                  </div>
                  <input
                    id="field-currency"
                    type="text"
                    maxLength={6}
                    value={draft.currency ?? ''}
                    placeholder="USD, INR, EUR..."
                    onChange={(e) =>
                      updateField(
                        'currency',
                        e.target.value.trim() === ''
                          ? null
                          : e.target.value.toUpperCase(),
                      )
                    }
                    className="w-full border border-[#E3DDD2] bg-[#FAF8F3]/60 px-3.5 py-2.5 font-mono text-sm uppercase text-[#20201E] placeholder:text-[#A9A399] focus:border-[#C76B48] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="field-invoice-date"
                      className="text-xs font-medium text-[#5E5B55]"
                    >
                      Invoice date (YYYY-MM-DD)
                    </label>
                    <ConfidenceTag
                      value={draft.confidences.invoiceDate}
                      isMissing={!draft.invoiceDate}
                    />
                  </div>
                  <input
                    id="field-invoice-date"
                    type="text"
                    value={draft.invoiceDate ?? ''}
                    placeholder="YYYY-MM-DD"
                    onChange={(e) =>
                      updateField(
                        'invoiceDate',
                        e.target.value.trim() === '' ? null : e.target.value,
                      )
                    }
                    className={`w-full border px-3.5 py-2.5 font-mono text-sm text-[#20201E] tabular-figures placeholder:text-[#A9A399] focus:border-[#C76B48] focus:outline-none ${
                      !draft.invoiceDate
                        ? 'border-[#C76B48]/50 bg-[#FCF9F6]'
                        : 'border-[#E3DDD2] bg-[#FAF8F3]/60'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="field-due-date"
                      className="text-xs font-medium text-[#5E5B55]"
                    >
                      Due date (YYYY-MM-DD)
                    </label>
                    <ConfidenceTag
                      value={draft.confidences.dueDate}
                      isMissing={!draft.dueDate}
                    />
                  </div>
                  <input
                    id="field-due-date"
                    type="text"
                    value={draft.dueDate ?? ''}
                    placeholder="Missing on document"
                    onChange={(e) =>
                      updateField(
                        'dueDate',
                        e.target.value.trim() === '' ? null : e.target.value,
                      )
                    }
                    className="w-full border border-[#E3DDD2] bg-[#FAF8F3]/60 px-3.5 py-2.5 font-mono text-sm text-[#20201E] tabular-figures placeholder:text-[#A9A399] focus:border-[#C76B48] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 3. Editable Line-Item Ledger Table */}
            <div className="border border-[#E3DDD2] bg-white p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DDD2] pb-3">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#20201E]">
                    Line items
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[#85827C] tabular-figures">
                    {draft.lineItems.length}{' '}
                    {draft.lineItems.length === 1 ? 'item' : 'items'} · Sum{' '}
                    {formatMoney(liveValidation.lineItemsSum, currency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center gap-1.5 border border-[#E3DDD2] px-3 py-1.5 text-xs font-medium text-[#20201E] hover:border-[#20201E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add row</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E3DDD2] font-mono text-[11px] text-[#85827C]">
                      <th className="py-2.5 pr-3 font-medium">Description</th>
                      <th className="w-20 px-2 py-2.5 text-right font-medium">
                        Qty
                      </th>
                      <th className="w-28 px-2 py-2.5 text-right font-medium">
                        Unit price
                      </th>
                      <th className="w-28 px-2 py-2.5 text-right font-medium">
                        Line total
                      </th>
                      <th className="w-16 pl-2 py-2.5 text-right font-medium">
                        Audit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {draft.lineItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-sm text-[#85827C]"
                        >
                          No line items extracted. Click &ldquo;Add row&rdquo; to
                          enter items manually.
                        </td>
                      </tr>
                    ) : (
                      draft.lineItems.map((item) => {
                        const rowCheck = liveValidation.lineItemChecks[item.id];
                        const isRowMismatch = rowCheck?.status === 'mismatch';
                        return (
                          <tr
                            key={item.id}
                            className={
                              isRowMismatch ? 'bg-[#FDF5F2]' : 'hover:bg-[#FAF8F3]/70'
                            }
                          >
                            <td className="py-2.5 pr-3">
                              <input
                                type="text"
                                value={item.description ?? ''}
                                placeholder="Item description"
                                onChange={(e) =>
                                  updateLineItem(item.id, {
                                    description:
                                      e.target.value.trim() === ''
                                        ? null
                                        : e.target.value,
                                  })
                                }
                                className="w-full border border-transparent bg-transparent px-1.5 py-1 text-sm text-[#20201E] focus:border-[#C76B48] focus:bg-white focus:outline-none"
                              />
                            </td>
                            <td className="px-2 py-2.5">
                              <input
                                type="number"
                                step="any"
                                value={item.quantity ?? ''}
                                placeholder="—"
                                onChange={(e) =>
                                  updateLineItem(item.id, {
                                    quantity: parseOptionalNumberInput(
                                      e.target.value,
                                    ),
                                  })
                                }
                                className="w-full border border-[#E3DDD2] bg-[#FAF8F3]/60 px-2 py-1 text-right font-mono text-sm text-[#20201E] tabular-figures focus:border-[#C76B48] focus:bg-white focus:outline-none"
                              />
                            </td>
                            <td className="px-2 py-2.5">
                              <input
                                type="number"
                                step="0.01"
                                value={item.unitPrice ?? ''}
                                placeholder="—"
                                onChange={(e) =>
                                  updateLineItem(item.id, {
                                    unitPrice: parseOptionalNumberInput(
                                      e.target.value,
                                    ),
                                  })
                                }
                                className={`w-full border px-2 py-1 text-right font-mono text-sm text-[#20201E] tabular-figures focus:border-[#C76B48] focus:bg-white focus:outline-none ${
                                  item.unitPrice === null
                                    ? 'border-[#C76B48]/50 bg-[#FCF9F6]'
                                    : 'border-[#E3DDD2] bg-[#FAF8F3]/60'
                                }`}
                              />
                            </td>
                            <td className="px-2 py-2.5">
                              <input
                                type="number"
                                step="0.01"
                                value={item.lineTotal ?? ''}
                                placeholder="—"
                                onChange={(e) =>
                                  updateLineItem(item.id, {
                                    lineTotal: parseOptionalNumberInput(
                                      e.target.value,
                                    ),
                                  })
                                }
                                className={`w-full border px-2 py-1 text-right font-mono text-sm font-medium tabular-figures focus:border-[#C76B48] focus:bg-white focus:outline-none ${
                                  isRowMismatch
                                    ? 'border-[#672F29] bg-white text-[#672F29]'
                                    : 'border-[#E3DDD2] bg-[#FAF8F3]/60 text-[#20201E]'
                                }`}
                              />
                            </td>
                            <td className="pl-2 py-2.5">
                              <div className="flex items-center justify-end gap-2">
                                {rowCheck?.status === 'verified' ? (
                                  <span title="Line math verified">
                                    <CheckCircle2 className="h-4 w-4 text-[#2E6F4E]" />
                                  </span>
                                ) : rowCheck?.status === 'mismatch' ? (
                                  <span
                                    title={`Expected ${formatMoney(rowCheck.expected, currency)}`}
                                  >
                                    <AlertOctagon className="h-4 w-4 text-[#672F29]" />
                                  </span>
                                ) : (
                                  <span title="Incomplete quantity or unit price">
                                    <HelpCircle className="h-4 w-4 text-[#85827C]" />
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeLineItem(item.id)}
                                  aria-label={`Remove ${item.description || 'line item'}`}
                                  className="text-[#A8A298] hover:text-[#672F29] transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. Editable Financial Totals */}
            <div className="border border-[#E3DDD2] bg-white p-6">
              <div className="mb-5 flex items-baseline justify-between border-b border-[#E3DDD2] pb-3">
                <h2 className="font-serif text-xl font-normal text-[#20201E]">
                  Financial summary
                </h2>
                <span className="font-mono text-[11px] text-[#85827C]">
                  Recalculates immediately on edit
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      key: 'subtotal',
                      label: 'Subtotal',
                      id: 'fin-subtotal',
                      val: draft.subtotal,
                      conf: draft.confidences.subtotal,
                    },
                    {
                      key: 'tax',
                      label: 'Tax / VAT / GST',
                      id: 'fin-tax',
                      val: draft.tax,
                      conf: draft.confidences.tax,
                    },
                    {
                      key: 'discount',
                      label: 'Discount',
                      id: 'fin-discount',
                      val: draft.discount,
                      conf: draft.confidences.discount,
                    },
                    {
                      key: 'grandTotal',
                      label: 'Grand total (printed)',
                      id: 'fin-grand-total',
                      val: draft.grandTotal,
                      conf: draft.confidences.grandTotal,
                    },
                  ] as const
                ).map((field) => {
                  const isGrandHighlight =
                    field.key === 'grandTotal' && hasGrandTotalMismatch;
                  return (
                    <div key={field.key}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          htmlFor={field.id}
                          className="text-xs font-medium text-[#5E5B55]"
                        >
                          {field.label}
                        </label>
                        <ConfidenceTag
                          value={field.conf}
                          isMissing={field.val === null}
                        />
                      </div>
                      <input
                        id={field.id}
                        type="number"
                        step="0.01"
                        value={field.val ?? ''}
                        placeholder="—"
                        onChange={(e) =>
                          updateField(
                            field.key,
                            parseOptionalNumberInput(e.target.value),
                          )
                        }
                        className={`w-full border px-3.5 py-2.5 text-right font-mono text-base tabular-figures focus:border-[#C76B48] focus:outline-none ${
                          isGrandHighlight
                            ? 'border-[#672F29] bg-[#FDF5F2] font-semibold text-[#672F29]'
                            : field.key === 'grandTotal'
                              ? 'border-[#20201E]/35 bg-[#FAF8F3] font-semibold text-[#20201E]'
                              : 'border-[#E3DDD2] bg-[#FAF8F3]/60 text-[#20201E]'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
