import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { ProcessedDocumentRecord } from './shared/types.ts';
import { useInvoiceHistory } from './hooks/useInvoiceHistory.ts';
import { Navbar } from './components/Navbar.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { HowItWorksSection } from './components/HowItWorksSection.tsx';
import { UploadWorkspace } from './components/UploadWorkspace.tsx';
import { SampleShowcase } from './components/SampleShowcase.tsx';
import { HistorySection } from './components/HistorySection.tsx';
import { ResultsWorkbench } from './components/ResultsWorkbench.tsx';
import { AboutAndFooter } from './components/AboutAndFooter.tsx';

export default function App() {
  const {
    records,
    isLoading,
    storageMode,
    prependRecord,
    saveEditedRecord,
    removeRecord,
  } = useInvoiceHistory();

  const [activeRecord, setActiveRecord] =
    useState<ProcessedDocumentRecord | null>(null);
  const [activeLocalPreviewUrl, setActiveLocalPreviewUrl] = useState<
    string | null
  >(null);
  const [showOpeningCurtain, setShowOpeningCurtain] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!showOpeningCurtain) return;
    const timer = window.setTimeout(() => {
      setShowOpeningCurtain(false);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [showOpeningCurtain]);

  // Revoke any local object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (activeLocalPreviewUrl) {
        URL.revokeObjectURL(activeLocalPreviewUrl);
      }
    };
  }, [activeLocalPreviewUrl]);

  const scrollToSection = useCallback((sectionId: string) => {
    const attemptScroll = () => {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (activeRecord) {
      setActiveRecord(null);
      setActiveLocalPreviewUrl(null);
      window.setTimeout(attemptScroll, 80);
    } else {
      attemptScroll();
    }
  }, [activeRecord]);

  const handleExtractionComplete = useCallback(
    (record: ProcessedDocumentRecord, localObjectUrl: string) => {
      prependRecord(record);
      setActiveLocalPreviewUrl(localObjectUrl);
      setActiveRecord(record);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [prependRecord],
  );

  const handleOpenSample = useCallback((sample: ProcessedDocumentRecord) => {
    setActiveLocalPreviewUrl(null);
    setActiveRecord(sample);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenHistoryRecord = useCallback(
    (record: ProcessedDocumentRecord) => {
      setActiveLocalPreviewUrl(null);
      setActiveRecord(record);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleSaveEditedRecord = useCallback(
    async (updated: ProcessedDocumentRecord) => {
      await saveEditedRecord(updated);
      setActiveRecord(updated);
    },
    [saveEditedRecord],
  );

  const handleBackToWorkspace = useCallback(() => {
    setActiveRecord(null);
    setActiveLocalPreviewUrl(null);
    window.setTimeout(() => {
      document
        .getElementById('workspace')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#20201E]">
      {/* Brief editorial opening entrance */}
      <AnimatePresence>
        {showOpeningCurtain && (
          <motion.div
            key="opening-curtain"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#20201E] text-[#F6F3EC]"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="text-center"
            >
              <p className="font-serif text-3xl tracking-[0.14em] sm:text-4xl">
                PAPERTRAIL
              </p>
              <div className="mx-auto mt-3 h-px w-16 bg-[#C76B48]" />
              <p className="mt-3 font-mono text-[11px] tracking-widest text-[#B8B2A6]">
                Every document. Accounted for.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Navbar
        activeView={activeRecord ? 'results' : 'landing'}
        onNavigateSection={scrollToSection}
        onPrimaryAction={() => scrollToSection('workspace')}
      />

      <main>
        <AnimatePresence mode="wait">
          {activeRecord ? (
            <ResultsWorkbench
              key={activeRecord.id}
              record={activeRecord}
              localPreviewUrl={activeLocalPreviewUrl}
              onBack={handleBackToWorkspace}
              onSaveRecord={handleSaveEditedRecord}
            />
          ) : (
            <motion.div
              key="landing-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <HeroSection
                onUploadClick={() => scrollToSection('workspace')}
                onExploreWorkflow={() => scrollToSection('how-it-works')}
              />
              <HowItWorksSection />
              <UploadWorkspace onExtractionComplete={handleExtractionComplete} />
              <SampleShowcase onOpenSample={handleOpenSample} />
              <HistorySection
                records={records}
                isLoading={isLoading}
                storageMode={storageMode}
                onOpenRecord={handleOpenHistoryRecord}
                onDeleteRecord={removeRecord}
                onUploadNow={() => scrollToSection('workspace')}
              />
              <AboutAndFooter
                onNavigateSection={scrollToSection}
                onPrimaryAction={() => scrollToSection('workspace')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
