import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { motion } from 'motion/react';
import type { ProcessedDocumentRecord, ValidationStatus } from '../shared/types.ts';
import { SAMPLE_INVOICES } from '../data/samples.ts';
import { formatMoney } from '../shared/format.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface SampleShowcaseProps {
  onOpenSample: (sample: ProcessedDocumentRecord) => void;
}

type SampleFilter = 'all' | ValidationStatus;

const INITIAL_VISIBLE_COUNT = 6;

export function SampleShowcase({ onOpenSample }: SampleShowcaseProps) {
  const [filter, setFilter] = useState<SampleFilter>('all');
  const [expanded, setExpanded] = useState(false);

  const counts = useMemo(() => {
    const map: Record<SampleFilter, number> = {
      all: SAMPLE_INVOICES.length,
      verified: 0,
      calculation_mismatch: 0,
      missing_info: 0,
      needs_review: 0,
    };
    for (const s of SAMPLE_INVOICES) {
      map[s.validation.status] += 1;
    }
    return map;
  }, []);

  const filteredSamples = useMemo(() => {
    if (filter === 'all') return SAMPLE_INVOICES;
    return SAMPLE_INVOICES.filter((s) => s.validation.status === filter);
  }, [filter]);

  const visibleSamples =
    expanded || filter !== 'all'
      ? filteredSamples
      : filteredSamples.slice(0, INITIAL_VISIBLE_COUNT);

  const filters: Array<{ value: SampleFilter; label: string }> = [
    { value: 'all', label: `All (${counts.all})` },
    { value: 'verified', label: `Verified (${counts.verified})` },
    { value: 'calculation_mismatch', label: `Mismatch (${counts.calculation_mismatch})` },
    { value: 'missing_info', label: `Missing (${counts.missing_info})` },
    { value: 'needs_review', label: `Needs review (${counts.needs_review})` },
  ];

  return (
    <section
      id="samples"
      className="border-b border-[#E3DDD2] bg-[#F6F3EC] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs text-[#C76B48]">
              Interactive demonstration library · {SAMPLE_INVOICES.length} curated cases
            </p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3.1rem)] font-normal leading-[1.08] tracking-[-0.02em] text-[#20201E]">
              Explore a sample invoice.
            </h2>
          </div>

          {/* Interactive status filter segmented bar */}
          <div className="flex flex-wrap items-center gap-1 border border-[#E3DDD2] bg-white p-1">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5E5B55]">
          Click any sample document to inspect the full extraction workbench,
          audit math discrepancies, edit fields live, or export CSV—kept
          strictly separate from uploaded files.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleSamples.map((sample, idx) => {
            const isMismatch =
              sample.validation.status === 'calculation_mismatch';
            return (
              <motion.button
                key={sample.id}
                type="button"
                onClick={() => onOpenSample(sample)}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.4,
                  delay: Math.min(idx * 0.04, 0.28),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -4 }}
                className={`group flex flex-col justify-between border p-6 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C76B48] ${
                  isMismatch
                    ? 'border-[#672F29]/45 bg-[#FDF8F5] hover:border-[#672F29]'
                    : 'border-[#E3DDD2] bg-white hover:border-[#20201E]/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-3.5">
                    <span className="font-mono text-xs text-[#85827C]">
                      {sample.sampleLabel}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#85827C] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#C76B48]" />
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status={sample.validation.status} compact />
                      <span className="font-mono text-[11px] text-[#85827C]">
                        {sample.data.currency || 'N/A'}
                      </span>
                    </div>
                    <h3 className="mt-2.5 font-serif text-xl font-normal text-[#20201E]">
                      {sample.data.vendorName || 'Unlabeled Vendor Document'}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5E5B55]">
                      {sample.sampleSummary}
                    </p>
                  </div>
                </div>

                {/* Live mathematical summary preview */}
                <div className="mt-6 border-t border-[#E3DDD2] pt-3.5 font-mono text-xs tabular-figures">
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-[#85827C]">Invoice total</span>
                    <span className="font-semibold text-[#20201E]">
                      {formatMoney(
                        sample.validation.invoiceGrandTotal,
                        sample.data.currency,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-[#85827C]">Calculated</span>
                    <span className="text-[#20201E]">
                      {formatMoney(
                        sample.validation.expectedGrandTotal,
                        sample.data.currency,
                      )}
                    </span>
                  </div>
                  {isMismatch &&
                    sample.validation.grandTotalDifference !== null &&
                    Math.abs(sample.validation.grandTotalDifference) >
                      sample.validation.tolerance && (
                      <div className="mt-1.5 flex items-center justify-between border-t border-[#672F29]/20 pt-1.5 text-[#672F29]">
                        <span className="font-medium">Detected variance</span>
                        <span className="font-semibold">
                          {formatMoney(
                            sample.validation.grandTotalDifference,
                            sample.data.currency,
                            true,
                          )}
                        </span>
                      </div>
                    )}
                  <p className="mt-2.5 text-[11px] font-medium text-[#C76B48] group-hover:underline underline-offset-4">
                    Inspect sample audit
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Expand / collapse toggle when viewing All */}
        {filter === 'all' && filteredSamples.length > INITIAL_VISIBLE_COUNT && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-2 border border-[#20201E]/25 bg-white px-6 py-3 text-sm font-medium text-[#20201E] hover:border-[#20201E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {expanded ? (
                <>
                  <span>Show fewer samples</span>
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  <span>
                    View all {filteredSamples.length} sample invoices
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
