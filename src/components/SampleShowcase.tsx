import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import type { ProcessedDocumentRecord } from '../shared/types.ts';
import { SAMPLE_INVOICES } from '../data/samples.ts';
import { formatMoney } from '../shared/format.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface SampleShowcaseProps {
  onOpenSample: (sample: ProcessedDocumentRecord) => void;
}

export function SampleShowcase({ onOpenSample }: SampleShowcaseProps) {
  return (
    <section
      id="samples"
      className="border-b border-[#E3DDD2] bg-[#F6F3EC] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-[#C76B48]">
              Interactive demonstration mode
            </p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3.1rem)] font-normal leading-[1.08] tracking-[-0.02em] text-[#20201E]">
              Explore a sample invoice.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#5E5B55]">
            Curated sample cases illustrating verified extraction, arithmetic
            mismatch detection, and missing-field handling—kept strictly
            separate from live uploads.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {SAMPLE_INVOICES.map((sample, idx) => {
            const isMismatch =
              sample.validation.status === 'calculation_mismatch';
            return (
              <motion.button
                key={sample.id}
                type="button"
                onClick={() => onOpenSample(sample)}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.1,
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
                  <div className="flex items-center justify-between gap-3 border-b border-[#E3DDD2] pb-4">
                    <span className="font-mono text-xs text-[#85827C]">
                      {sample.sampleLabel}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[#85827C] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#C76B48]" />
                  </div>

                  <div className="mt-5">
                    <StatusIndicator status={sample.validation.status} />
                    <h3 className="mt-3 font-serif text-2xl font-normal text-[#20201E]">
                      {sample.data.vendorName}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5E5B55]">
                      {sample.sampleSummary}
                    </p>
                  </div>
                </div>

                {/* Live mathematical summary preview */}
                <div className="mt-7 border-t border-[#E3DDD2] pt-4 font-mono text-xs tabular-figures">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-[#85827C]">Invoice total</span>
                    <span className="font-semibold text-[#20201E]">
                      {formatMoney(
                        sample.validation.invoiceGrandTotal,
                        sample.data.currency,
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-[#85827C]">Calculated</span>
                    <span className="text-[#20201E]">
                      {formatMoney(
                        sample.validation.expectedGrandTotal,
                        sample.data.currency,
                      )}
                    </span>
                  </div>
                  {isMismatch && sample.validation.grandTotalDifference !== null && (
                    <div className="mt-2 flex items-center justify-between border-t border-[#672F29]/20 pt-2 text-[#672F29]">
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
                  <p className="mt-3 text-[11px] font-medium text-[#C76B48] group-hover:underline underline-offset-4">
                    Inspect sample audit
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
