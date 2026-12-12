import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MagneticButton } from './MagneticButton.tsx';

interface NavbarProps {
  activeView: 'landing' | 'results';
  onNavigateSection: (sectionId: string) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS = [
  { label: 'Product', id: 'hero' },
  { label: 'How it works', id: 'how-it-works' },
  { label: 'History', id: 'history' },
  { label: 'About', id: 'about' },
];

export function Navbar({
  activeView,
  onNavigateSection,
  onPrimaryAction,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-300 ${
        scrolled || activeView === 'results'
          ? 'bg-[#F6F3EC]/96 border-b border-[#E3DDD2]'
          : 'bg-[#F6F3EC]/80 border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8 lg:px-12">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('hero')}
          className="font-serif text-xl font-medium tracking-[0.06em] text-[#20201E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C76B48]"
        >
          PAPERTRAIL
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#5E5B55]"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.id)}
              className="group relative py-1 text-[#5E5B55] hover:text-[#20201E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.label}
              <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-[#C76B48] transition-transform duration-200 group-hover:scale-x-100" />
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary CTA + mobile drawer button */}
        <div className="flex items-center gap-3 shrink-0">
          <MagneticButton
            variant="primary"
            size="sm"
            onClick={() => {
              setMobileOpen(false);
              onPrimaryAction();
            }}
            className="hidden sm:inline-flex"
          >
            Process an invoice
          </MagneticButton>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#E3DDD2] bg-white/70 text-[#20201E] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="border-b border-[#E3DDD2] bg-[#F6F3EC] px-5 pb-6 pt-3 md:hidden"
          >
            <div className="flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.id)}
                  className="py-2 text-left text-base font-medium text-[#20201E] border-b border-[#E3DDD2]/60"
                >
                  {item.label}
                </button>
              ))}
              <MagneticButton
                variant="primary"
                size="md"
                onClick={() => {
                  setMobileOpen(false);
                  onPrimaryAction();
                }}
                className="mt-2 w-full"
              >
                Process an invoice
              </MagneticButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
