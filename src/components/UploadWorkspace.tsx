import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ProcessedDocumentRecord } from '../shared/types.ts';
import { formatFileSize } from '../shared/format.ts';
import { MagneticButton } from './MagneticButton.tsx';

interface UploadWorkspaceProps {
  onExtractionComplete: (
    record: ProcessedDocumentRecord,
    localObjectUrl: string,
  ) => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);
const ACCEPTED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const PROCESSING_STAGES = [
  { id: '01', label: 'Reading document' },
  { id: '02', label: 'Extracting text' },
  { id: '03', label: 'Identifying invoice fields' },
  { id: '04', label: 'Validating calculations' },
  { id: '05', label: 'Preparing results' },
];

export function UploadWorkspace({ onExtractionComplete }: UploadWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState<number>(-1);

  useEffect(() => {
    return () => {
      // Do not revoke if handed off; only revoke replaced previews via handleClear
    };
  }, []);

  const validateClientFile = (file: File): string | null => {
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ACCEPTED_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    const hasAllowedMime =
      file.type === '' ? hasAllowedExt : ACCEPTED_MIME_TYPES.has(file.type);

    if (!hasAllowedExt || !hasAllowedMime) {
      return 'Unsupported file format. Please upload a PDF, PNG, JPG, or JPEG invoice or receipt.';
    }
    if (file.size === 0) {
      return 'The selected file is empty (0 bytes). Please choose a valid document.';
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File size (${formatFileSize(file.size)}) exceeds the 10 MB maximum limit.`;
    }
    return null;
  };

  const handleSelectFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      const validationErr = validateClientFile(file);
      if (validationErr) {
        setErrorMessage(validationErr);
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const url = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(url);
      setErrorMessage(null);
    },
    [previewUrl],
  );

  const handleClearFile = () => {
    if (isProcessing) return;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setErrorMessage(null);
    setActiveStageIndex(-1);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleProcessDocument = async () => {
    if (!selectedFile || !previewUrl || isProcessing) return;
    setErrorMessage(null);
    setIsProcessing(true);
    setActiveStageIndex(0);

    // Advance early visual stages honestly while waiting for real server response
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setActiveStageIndex(1), 550));
    timers.push(window.setTimeout(() => setActiveStageIndex(2), 1400));

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/extract', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        record?: ProcessedDocumentRecord;
        error?: string;
      };

      timers.forEach((t) => window.clearTimeout(t));

      if (!response.ok || !payload.record) {
        setIsProcessing(false);
        setActiveStageIndex(-1);
        setErrorMessage(
          payload.error ||
            'Extraction failed. Verify the document is legible and try again.',
        );
        return;
      }

      // Briefly show deterministic validation & preparation stages before transitioning
      setActiveStageIndex(3);
      await new Promise((r) => setTimeout(r, 280));
      setActiveStageIndex(4);
      await new Promise((r) => setTimeout(r, 240));

      const completedRecord = payload.record;
      const handedPreviewUrl = previewUrl;

      setIsProcessing(false);
      setActiveStageIndex(-1);
      setSelectedFile(null);
      setPreviewUrl(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }

      onExtractionComplete(completedRecord, handedPreviewUrl);
    } catch (err) {
      timers.forEach((t) => window.clearTimeout(t));
      setIsProcessing(false);
      setActiveStageIndex(-1);
      setErrorMessage(
        err instanceof Error
          ? `Network error during document extraction: ${err.message}`
          : 'Could not reach the extraction service. Please try again.',
      );
    }
  };

  const isPdf =
    selectedFile?.type === 'application/pdf' ||
    selectedFile?.name.toLowerCase().endsWith('.pdf');

  return (
    <section
      id="workspace"
      className="border-b border-[#E3DDD2] bg-[#EFEAE0]/55 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-[#85827C]">Upload workspace</p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.5vw,3.1rem)] font-normal leading-[1.08] tracking-[-0.02em] text-[#20201E]">
              Process a live document.
            </h2>
          </div>
          <p className="font-mono text-xs text-[#85827C]">
            PDF, PNG, JPG, JPEG · Max 10 MB
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
          className="sr-only"
          aria-label="Choose an invoice or receipt file"
        />

        <AnimatePresence mode="wait">
          {!selectedFile ? (
            <motion.div
              key="dropzone"
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: isDragging ? 1.012 : 1,
              }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0] ?? null;
                handleSelectFile(dropped);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`group relative flex min-h-[340px] cursor-pointer flex-col items-center justify-center border bg-white px-6 py-14 text-center transition-all duration-300 ${
                isDragging
                  ? 'border-[#C76B48] bg-[#FCF9F4] shadow-[0_28px_70px_rgba(199,107,72,0.16)]'
                  : 'border-[#DCD5C8] hover:border-[#B9B0A0] shadow-[0_14px_40px_rgba(32,32,30,0.04)]'
              }`}
            >
              {/* Architectural corner registration marks */}
              <span
                className={`pointer-events-none absolute left-4 top-4 h-5 w-5 border-l-2 border-t-2 transition-colors ${
                  isDragging ? 'border-[#C76B48]' : 'border-[#20201E]/25 group-hover:border-[#C76B48]'
                }`}
              />
              <span
                className={`pointer-events-none absolute right-4 top-4 h-5 w-5 border-r-2 border-t-2 transition-colors ${
                  isDragging ? 'border-[#C76B48]' : 'border-[#20201E]/25 group-hover:border-[#C76B48]'
                }`}
              />
              <span
                className={`pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b-2 border-l-2 transition-colors ${
                  isDragging ? 'border-[#C76B48]' : 'border-[#20201E]/25 group-hover:border-[#C76B48]'
                }`}
              />
              <span
                className={`pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b-2 border-r-2 transition-colors ${
                  isDragging ? 'border-[#C76B48]' : 'border-[#20201E]/25 group-hover:border-[#C76B48]'
                }`}
              />

              {/* Layered paper icon composition */}
              <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
                <motion.div
                  animate={{
                    rotate: isDragging ? -10 : -5,
                    x: isDragging ? -10 : -4,
                    y: isDragging ? -4 : 2,
                  }}
                  className="absolute h-16 w-12 border border-[#DED7C9] bg-[#F6F3EC]"
                />
                <motion.div
                  animate={{
                    rotate: isDragging ? 9 : 4,
                    x: isDragging ? 10 : 4,
                    y: isDragging ? -2 : 3,
                  }}
                  className="absolute h-16 w-12 border border-[#DED7C9] bg-[#EFEAE0]"
                />
                <motion.div
                  animate={{ y: isDragging ? -8 : 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="relative flex h-16 w-14 items-center justify-center border border-[#20201E]/20 bg-white shadow-sm"
                >
                  <Upload
                    className={`h-5 w-5 transition-colors ${
                      isDragging ? 'text-[#C76B48]' : 'text-[#20201E]'
                    }`}
                  />
                </motion.div>
              </div>

              <h3 className="font-serif text-2xl font-normal text-[#20201E] sm:text-3xl">
                {isDragging
                  ? 'Release to place document on the scanner'
                  : 'Drop an invoice or receipt here'}
              </h3>
              <p className="mt-2.5 max-w-md text-sm text-[#6C6962]">
                Or click anywhere in this frame to select a PDF, PNG, or JPEG
                file from your device.
              </p>

              <div className="mt-7">
                <span className="inline-flex items-center gap-2 border border-[#20201E] bg-[#20201E] px-5 py-2.5 text-sm font-medium text-[#F6F3EC] transition-colors group-hover:bg-[#32322F]">
                  Choose a file
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="selected-preview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="grid grid-cols-1 gap-8 border border-[#E3DDD2] bg-white p-6 sm:p-8 lg:grid-cols-12"
            >
              {/* Document preview panel */}
              <div className="relative overflow-hidden border border-[#E3DDD2] bg-[#FAF8F3] lg:col-span-6">
                <div className="flex h-[340px] items-center justify-center p-4 sm:h-[400px]">
                  {isPdf && previewUrl ? (
                    <iframe
                      src={previewUrl}
                      title="PDF preview"
                      className="h-full w-full border-0 bg-white"
                    />
                  ) : previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={selectedFile.name}
                      className="max-h-full max-w-full object-contain shadow-sm"
                    />
                  ) : null}
                </div>

                {/* Live scanning beam overlay during extraction */}
                {isProcessing && (
                  <motion.div
                    initial={{ top: '0%' }}
                    animate={{ top: ['0%', '96%', '0%'] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-x-0 h-1 bg-[#C76B48] shadow-[0_0_24px_6px_rgba(199,107,72,0.55)]"
                  />
                )}
              </div>

              {/* Controls & stage tracker */}
              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#E3DDD2] pb-5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#85827C]">
                        {isPdf ? (
                          <FileText className="h-3.5 w-3.5 text-[#C76B48]" />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5 text-[#C76B48]" />
                        )}
                        <span className="font-mono">
                          {isPdf ? 'PDF Document' : 'Image Document'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-figures">
                          {formatFileSize(selectedFile.size)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate font-serif text-2xl text-[#20201E]">
                        {selectedFile.name}
                      </h3>
                    </div>

                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={handleClearFile}
                      aria-label="Remove selected file"
                      className="inline-flex items-center gap-1.5 border border-[#E3DDD2] px-3 py-1.5 text-xs font-medium text-[#5E5B55] hover:border-[#672F29] hover:text-[#672F29] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  {/* Five-stage extraction pipeline */}
                  <div className="mt-6 space-y-3">
                    <p className="font-mono text-xs text-[#85827C]">
                      {isProcessing
                        ? 'Processing pipeline active'
                        : 'Ready for structured extraction and audit'}
                    </p>
                    <ol className="space-y-2.5">
                      {PROCESSING_STAGES.map((stage, idx) => {
                        const isDone = isProcessing && activeStageIndex > idx;
                        const isCurrent = isProcessing && activeStageIndex === idx;
                        return (
                          <li
                            key={stage.id}
                            className={`flex items-center justify-between border px-4 py-2.5 text-sm transition-colors ${
                              isCurrent
                                ? 'border-[#C76B48] bg-[#FCF6F2] text-[#20201E]'
                                : isDone
                                  ? 'border-[#E3DDD2] bg-[#FAF8F3] text-[#20201E]'
                                  : 'border-[#EFEAE0] bg-white text-[#85827C]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs text-[#C76B48]">
                                {stage.id}
                              </span>
                              <span className={isCurrent ? 'font-medium' : ''}>
                                {stage.label}
                              </span>
                            </div>
                            <span className="shrink-0">
                              {isDone ? (
                                <Check className="h-4 w-4 text-[#2E6F4E]" />
                              ) : isCurrent ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#C76B48]" />
                              ) : (
                                <span className="font-mono text-[11px] text-[#B8B2A6]">
                                  Pending
                                </span>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3 pt-4 border-t border-[#E3DDD2]">
                  <MagneticButton
                    variant="primary"
                    size="lg"
                    disabled={isProcessing}
                    onClick={handleProcessDocument}
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Extracting &amp; verifying…</span>
                      </>
                    ) : (
                      <span>Extract &amp; verify invoice</span>
                    )}
                  </MagneticButton>
                  <MagneticButton
                    variant="secondary"
                    size="lg"
                    disabled={isProcessing}
                    onClick={() => inputRef.current?.click()}
                  >
                    Replace file
                  </MagneticButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Honest error display */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              role="alert"
              className="mt-5 flex items-start gap-3 border border-[#672F29]/30 bg-[#FAF0ED] px-5 py-4 text-sm text-[#672F29]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p className="font-medium">Could not process document</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#672F29]/90">
                  {errorMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs font-medium underline underline-offset-2 cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
