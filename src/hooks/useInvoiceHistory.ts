import { useCallback, useEffect, useState } from 'react';
import type { ProcessedDocumentRecord } from '../shared/types.ts';

const LOCAL_STORAGE_KEY = 'papertrail_history_v1';

function readLocalHistory(): ProcessedDocumentRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProcessedDocumentRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalHistory(records: ProcessedDocumentRecord[]): void {
  try {
    // Strip large previews before saving to localStorage quota
    const compact = records.slice(0, 40).map((r) => ({
      ...r,
      previewDataUrl:
        r.previewDataUrl && r.previewDataUrl.length <= 120_000
          ? r.previewDataUrl
          : null,
    }));
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function useInvoiceHistory() {
  const [records, setRecords] = useState<ProcessedDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<'sqlite' | 'local'>('sqlite');

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/history');
      if (!res.ok) throw new Error('History endpoint unavailable');
      const json = (await res.json()) as { records?: ProcessedDocumentRecord[] };
      const serverRecords = Array.isArray(json.records) ? json.records : [];
      setRecords(serverRecords);
      setStorageMode('sqlite');
      writeLocalHistory(serverRecords);
    } catch {
      const fallback = readLocalHistory();
      setRecords(fallback);
      setStorageMode('local');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const prependRecord = useCallback((record: ProcessedDocumentRecord) => {
    setRecords((prev) => {
      const next = [record, ...prev.filter((r) => r.id !== record.id)];
      writeLocalHistory(next);
      return next;
    });
  }, []);

  const saveEditedRecord = useCallback(
    async (updated: ProcessedDocumentRecord) => {
      setRecords((prev) => {
        const next = prev.map((r) => (r.id === updated.id ? updated : r));
        writeLocalHistory(next);
        return next;
      });

      try {
        await fetch(`/api/history/${encodeURIComponent(updated.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: updated.data }),
        });
      } catch {
        // Already saved to local fallback mirror
      }
    },
    [],
  );

  const removeRecord = useCallback(async (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      writeLocalHistory(next);
      return next;
    });

    try {
      await fetch(`/api/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      // Already removed locally
    }
  }, []);

  return {
    records,
    isLoading,
    storageMode,
    prependRecord,
    saveEditedRecord,
    removeRecord,
  };
}
