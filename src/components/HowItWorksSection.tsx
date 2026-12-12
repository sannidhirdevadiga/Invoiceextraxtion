import { motion } from 'motion/react';

const STEPS = [
  {
    number: '01',
    title: 'Upload',
    description:
      'Drop an invoice or receipt in PDF, PNG, or JPEG format. Magic-byte verification validates every file before extraction begins.',
    detail: 'Up to 10 MB · Single-page or itemized scans',
    visual: 'upload',
  },
  {
    number: '02',
    title: 'Extract',
    description:
      'Document intelligence reads vendor details, dates, currencies, individual line items, taxes, and totals while preserving missing fields as null.',
    detail: 'Per-field confidence · Never fabricates missing data',
    visual: 'extract',
  },
  {
    number: '03',
    title: 'Verify',
    description:
      'Deterministic arithmetic checks reconcile line totals, subtotals, tax, and grand totals—flagging discrepancies down to the cent before CSV export.',
    detail: 'Live revalidation on edits · Clean RFC-4180 CSV',
    visual: 'verify',
  },
] as const;

function StepVisual({ type }: { type: 'upload' | 'extract' | 'verify' }) {
  if (type === 'upload') {
    return (
      <div className="relative flex h-36 items-center justify-center overflow-hidden border border-[#E3DDD2] bg-[#FAF8F3]">
        <motion.div
          whileHover={{ y: -6, rotate: -4 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="absolute h-20 w-16 -translate-x-5 translate-y-2 -rotate-6 border border-[#D9D2C4] bg-[#EFEAE0]"
        />
        <motion.div
          whileHover={{ y: -10, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="relative h-24 w-20 border border-[#CFC7B8] bg-white p-2.5 shadow-sm"
        >
          <div className="mb-2 h-1 w-7 bg-[#C76B48]" />
          <div className="space-y-1.5">
            <div className="h-1 w-full bg-[#20201E]/20" />
            <div className="h-1 w-4/5 bg-[#20201E]/12" />
            <div className="h-1 w-3/5 bg-[#20201E]/12" />
          </div>
          <div className="mt-4 flex justify-between font-mono text-[8px] text-[#85827C]">
            <span>PDF</span>
            <span>$14.8k</span>
          </div>
        </motion.div>
      </div>
    );
  }

  if (type === 'extract') {
    return (
      <div className="relative flex h-36 flex-col justify-center overflow-hidden border border-[#E3DDD2] bg-[#FAF8F3] px-5">
        <div className="space-y-2 font-mono text-[11px] tabular-figures">
          <div className="flex items-center justify-between border-b border-[#E3DDD2] pb-1.5">
            <span className="text-[#85827C]">vendor</span>
            <span className="text-[#20201E]">Atelier Vance Ltd</span>
          </div>
          <div className="flex items-center justify-between border-b border-[#E3DDD2] pb-1.5">
            <span className="text-[#85827C]">invoice_no</span>
            <span className="text-[#C76B48]">INV-2026-0842</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#85827C]">line_items</span>
            <span className="text-[#20201E]">4 rows · 98% conf</span>
          </div>
        </div>
        <motion.div
          animate={{ y: [-52, 52, -52] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#C76B48]/70 shadow-[0_0_12px_2px_rgba(199,107,72,0.45)]"
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-36 flex-col justify-center overflow-hidden border border-[#E3DDD2] bg-[#20201E] px-5 text-[#F6F3EC]">
      <div className="space-y-2 font-mono text-[11px] tabular-figures">
        <div className="flex items-center justify-between text-[#C8C2B8]">
          <span>Calculated</span>
          <span>₹60.50</span>
        </div>
        <div className="flex items-center justify-between text-[#C8C2B8]">
          <span>Invoice Printed</span>
          <span>₹62.00</span>
        </div>
        <div className="flex items-center justify-between border-t border-white/15 pt-2 text-[#F0B69C]">
          <span>Variance Detected</span>
          <span className="font-semibold">+₹1.50</span>
        </div>
      </div>
    </div>
  );
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-b border-[#E3DDD2] bg-[#F6F3EC] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#85827C]">Workflow architecture</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3.25rem)] font-normal leading-[1.06] tracking-[-0.02em] text-[#20201E] text-balance">
              Three deliberate stages from raw paper to verified ledger.
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#5E5B55] lg:col-span-5 lg:pb-1">
            No black-box corrections. Every figure printed on your document is
            preserved verbatim, audited mathematically, and opened for review.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <motion.article
              key={step.number}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.65,
                delay: index * 0.12,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="flex flex-col justify-between border border-[#E3DDD2] bg-white p-6 sm:p-7"
            >
              <div>
                <div className="flex items-baseline justify-between border-b border-[#E3DDD2] pb-4">
                  <span className="font-mono text-xs font-medium text-[#C76B48]">
                    {step.number} — {step.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#85827C]">
                    Stage {index + 1}
                  </span>
                </div>

                <div className="mt-6">
                  <StepVisual type={step.visual} />
                </div>

                <h3 className="mt-6 font-serif text-2xl font-normal text-[#20201E]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#57544E]">
                  {step.description}
                </p>
              </div>

              <p className="mt-6 border-t border-[#EFEAE0] pt-4 font-mono text-[11px] text-[#85827C]">
                {step.detail}
              </p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
