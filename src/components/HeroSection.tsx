import { lazy, Suspense } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { MagneticButton } from './MagneticButton.tsx';

const LazyInvoiceSculpture = lazy(() =>
  import('./three/InvoiceSculpture.tsx').then((m) => ({
    default: m.InvoiceSculpture,
  })),
);

interface HeroSectionProps {
  onUploadClick: () => void;
  onExploreWorkflow: () => void;
}

const HEADLINE_LINES = [
  ['Your', 'invoices.'],
  ['Understood.'],
];

export function HeroSection({
  onUploadClick,
  onExploreWorkflow,
}: HeroSectionProps) {
  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b border-[#E3DDD2] bg-[#F6F3EC] paper-grain"
    >
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-[1360px] grid-cols-1 items-stretch gap-8 px-5 pb-14 pt-8 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12 lg:pb-16 lg:pt-12">
        {/* Left editorial column */}
        <div className="flex flex-col justify-center lg:col-span-5 lg:py-8">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="mb-6 font-mono text-xs tracking-wide text-[#85827C]"
          >
            Every document. Accounted for.
          </motion.p>

          <h1 className="font-serif text-[clamp(3rem,6vw,5.25rem)] font-normal leading-[0.98] tracking-[-0.025em] text-[#20201E] text-balance">
            {HEADLINE_LINES.map((words, lineIndex) => (
              <span
                key={lineIndex}
                className={`block ${lineIndex === 1 ? 'italic text-[#672F29]' : ''}`}
              >
                {words.map((word, wordIndex) => (
                  <span
                    key={word}
                    className="mr-[0.22em] inline-block overflow-hidden pb-1 align-bottom"
                  >
                    <motion.span
                      className="inline-block"
                      initial={{ y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.72,
                        delay: 0.2 + lineIndex * 0.16 + wordIndex * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.52, ease: [0.16, 1, 0.3, 1] }}
            className="mt-7 max-w-[44ch] text-base leading-relaxed text-[#57544E] sm:text-lg"
          >
            Turn invoices and receipts into structured, verified financial data.
            Automatically.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.64, ease: [0.16, 1, 0.3, 1] }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <MagneticButton variant="primary" size="lg" onClick={onUploadClick}>
              <span>Upload an invoice</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              size="lg"
              onClick={onExploreWorkflow}
            >
              Explore the workflow
            </MagneticButton>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.8 }}
            className="mt-12 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E3DDD2] pt-6 text-xs text-[#85827C]"
          >
            <span>PDF, PNG, JPEG</span>
            <span aria-hidden="true">·</span>
            <span>Deterministic math audit</span>
            <span aria-hidden="true">·</span>
            <span>Editable ledger &amp; CSV</span>
          </motion.div>
        </div>

        {/* Right 3D sculpture viewport */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative min-h-[420px] sm:min-h-[500px] lg:col-span-7 lg:min-h-[600px]"
        >
          {/* Subtle architectural frame backdrop behind the 3D scene */}
          <div
            className="pointer-events-none absolute inset-4 border border-[#E3DDD2]/80 bg-gradient-to-b from-[#FAF8F3]/60 to-[#EFEAE0]/50"
            aria-hidden="true"
          />
          <Suspense
            fallback={
              <div className="flex h-full min-h-[420px] items-center justify-center font-mono text-xs text-[#85827C]">
                Preparing 3D studio scene…
              </div>
            }
          >
            <LazyInvoiceSculpture className="relative z-10 h-full min-h-[420px] sm:min-h-[500px] lg:min-h-[600px]" />
          </Suspense>
        </motion.div>
      </div>

      {/* Subtle scroll indicator */}
      <motion.button
        type="button"
        onClick={onExploreWorkflow}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.0, duration: 0.6 }}
        className="mx-auto mb-6 flex items-center gap-2 text-xs text-[#85827C] hover:text-[#20201E] transition-colors cursor-pointer"
      >
        <span>Scroll to workflow</span>
        <motion.span
          animate={{ y: [0, 4, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </motion.span>
      </motion.button>
    </section>
  );
}
