import { useMemo, useState } from 'react';
import { Download, ExternalLink, Search, Trash2 } from 'lucide-react';
import type { ProcessedDocumentRecord, ValidationStatus } from '../shared/types.ts';
import { triggerCsvDownload } from '../shared/csv.ts';
import { formatMoney, formatTimestamp } from '../shared/format.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface HistorySectionProps {
  records: ProcessedDocumentRecord[];
  isLoading: boolean;
  storageMode: 'sqlite' | 'local';
  onOpenRecord: (record: ProcessedDocumentRecord) => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onUploadNow: () => void;
}

type StatusFilter = 'all' | ValidationStatus;

const FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'verified', label: 'Verified' },
  { value: 'calculation_mismatch', label: 'Mismatch' },
  { value: 'missing_info', label: 'Missing info' },
  { value: 'needs_review', label: 'Needs review' },
];

export function HistorySection({
  records,
  isLoading,
  storageMode,
  onOpenRecord,
  onDeleteRecord,
  onUploadNow,
}: HistorySectionProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter !== 'all' && rec.validation.status !== filter) return false;
      if (!q) return true;
      return (
        rec.fileName.toLowerCase().includes(q) ||
        (rec.data.vendorName || '').toLowerCase().includes(q) ||
        (rec.data.invoiceNumber || '').toLowerCase().includes(q)
      );
    });
  }, [records, filter, query]);

  return (
    <section
      id="history"
      className="border-b border-[#E3DDD2] bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-[#85827C]">
              Processing ledger ·{' '}
              {storageMode === 'sqlite' ? 'SQLite persisted' : 'Local archive'}
            </p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3.1rem)] font-normal leading-[1.08] tracking-[-0.02em] text-[#20201E]">
              Processing history.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85827C]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vendor or invoice…"
                aria-label="Search processing history"
                className="w-56 border border-[#E3DDD2] bg-[#FAF8F3] py-2 pl-9 pr-3 text-xs text-[#20201E] placeholder:text-[#85827C] focus:border-[#C76B48] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Interactive status filter tabs */}
            <div className="flex items-center gap-1 border border-[#E3DDD2] bg-[#FAF8F3] p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === f.value
                      ? 'bg-[#20201E] text-[#F6F3EC]'
                      : 'text-[#5E5B55] hover:text-[#20201E]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 border border-[#E3DDD2]">
          {isLoading ? (
            <div className="px-6 py-16 text-center font-mono text-xs text-[#85827C]">
              Loading processing archive…
            </div>
          ) : records.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-serif text-2xl text-[#20201E]">
                No processed invoices yet.
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#6C6962]">
                Upload a PDF, PNG, or JPEG document above. Every extracted
                invoice is stored automatically so you can reopen, edit, or
                re-export CSVs anytime.
              </p>
              <button
                type="button"
                onClick={onUploadNow}
                className="mt-6 border border-[#20201E] bg-[#20201E] px-5 py-2.5 text-sm font-medium text-[#F6F3EC] hover:bg-[#32322F] transition-colors cursor-pointer"
              >
                Upload your first invoice
              </button>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-[#85827C]">
              No records match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E3DDD2] bg-[#FAF8F3] font-mono text-[11px] text-[#85827C]">
                    <th className="px-5 py-3.5 font-medium">Document</th>
                    <th className="px-4 py-3.5 font-medium">Vendor</th>
                    <th className="px-4 py-3.5 font-medium">Invoice no.</th>
                    <th className="px-4 py-3.5 font-medium">Processed</th>
                    <th className="px-4 py-3.5 text-right font-medium">
                      Grand total
                    </th>
                    <th className="px-4 py-3.5 font-medium">Validation</th>
                    <th className="px-5 py-3.5 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] text-sm">
                  {filteredRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      className="transition-colors hover:bg-[#FAF8F3]/75"
                    >
                      <td className="max-w-[200px] truncate px-5 py-4 font-mono text-xs text-[#20201E]">
                        {rec.fileName}
                      </td>
                      <td className="px-4 py-4 font-medium text-[#20201E]">
                        {rec.data.vendorName || (
                          <span className="text-[#85827C]">Unspecified</span>
                        )}
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-[#5E5B55]">
                        {rec.data.invoiceNumber || '—'}
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-[#85827C] tabular-figures">
                        {formatTimestamp(rec.processedAt)}
                      </td>
                      <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-[#20201E] tabular-figures">
                        {formatMoney(rec.data.grandTotal, rec.data.currency)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusIndicator
                          status={rec.validation.status}
                          compact
                        />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenRecord(rec)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#20201E] hover:text-[#C76B48] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Reopen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerCsvDownload(rec)}
                            aria-label={`Export CSV for ${rec.fileName}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#5E5B55] hover:text-[#20201E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>CSV</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            aria-label={`Delete ${rec.fileName}`}
                            className="text-[#A8A298] hover:text-[#672F29] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
