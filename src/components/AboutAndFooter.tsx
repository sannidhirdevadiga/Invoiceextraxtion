import { MagneticButton } from './MagneticButton.tsx';

interface AboutAndFooterProps {
  onNavigateSection: (sectionId: string) => void;
  onPrimaryAction: () => void;
}

export function AboutAndFooter({
  onNavigateSection,
  onPrimaryAction,
}: AboutAndFooterProps) {
  return (
    <>
      <section
        id="about"
        className="border-b border-[#E3DDD2] bg-[#F6F3EC] py-20 sm:py-28"
      >
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs text-[#85827C]">About PAPERTRAIL</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3.3rem)] font-normal leading-[1.06] tracking-[-0.02em] text-[#20201E] text-balance">
              Every document. Accounted for.
            </h2>
          </div>

          <div className="space-y-5 text-base leading-relaxed text-[#57544E] lg:col-span-6">
            <p>
              Financial records should never rely on silent guesswork. PAPERTRAIL
              separates visual document reading from deterministic accounting
              verification—extracting what is printed on the page while running
              strict line-by-line arithmetic checks against every subtotal, tax,
              discount, and grand total.
            </p>
            <p>
              When a field is missing from a scan, it stays explicitly marked as
              missing. When a receipt total disagrees with its line items, the
              exact variance is surfaced immediately for human confirmation and
              clean CSV export.
            </p>
            <div className="pt-3">
              <MagneticButton variant="primary" size="md" onClick={onPrimaryAction}>
                Process an invoice
              </MagneticButton>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#20201E] text-[#D7D1C6]">
        <div className="mx-auto flex max-w-[1360px] flex-col justify-between gap-6 px-5 py-12 sm:flex-row sm:items-center sm:px-8 lg:px-12">
          <div>
            <p className="font-serif text-lg tracking-[0.06em] text-[#F6F3EC]">
              PAPERTRAIL
            </p>
            <p className="mt-1 text-xs text-[#9C968D]">
              Every document. Accounted for.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#B5AFA5]">
            <button
              type="button"
              onClick={() => onNavigateSection('hero')}
              className="hover:text-[#F6F3EC] transition-colors cursor-pointer"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('how-it-works')}
              className="hover:text-[#F6F3EC] transition-colors cursor-pointer"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('workspace')}
              className="hover:text-[#F6F3EC] transition-colors cursor-pointer"
            >
              Upload
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('samples')}
              className="hover:text-[#F6F3EC] transition-colors cursor-pointer"
            >
              Samples
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('history')}
              className="hover:text-[#F6F3EC] transition-colors cursor-pointer"
            >
              History
            </button>
          </div>

          <p className="font-mono text-[11px] text-[#85827C]">
            © {new Date().getFullYear()} PAPERTRAIL
          </p>
        </div>
      </footer>
    </>
  );
}
