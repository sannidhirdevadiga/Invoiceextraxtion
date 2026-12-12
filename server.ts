import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import {
  deleteHistoryRecord,
  getHistoryRecordById,
  listHistoryRecords,
  upsertHistoryRecord,
} from './server/db.ts';
import {
  detectVerifiedMimeType,
  extractInvoiceFromBuffer,
} from './server/extractor.ts';
import { validateInvoice } from './src/shared/validation.ts';
import type { InvoiceData, ProcessedDocumentRecord } from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'document');
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_').trim();
  return cleaned.slice(0, 180) || 'document';
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
    );
    res.json({
      ok: true,
      service: 'papertrail',
      geminiConfigured: hasGeminiKey,
    });
  });

  app.post('/api/extract', (req, res) => {
    upload.single('file')(req, res, async (multerErr) => {
      if (multerErr) {
        if (multerErr instanceof multer.MulterError && multerErr.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            error: 'File exceeds the 10 MB maximum upload limit.',
          });
        }
        return res.status(400).json({
          error: 'Could not read uploaded file payload.',
        });
      }

      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        return res.status(400).json({
          error: 'No document was uploaded. Please choose a PDF, PNG, or JPEG file.',
        });
      }

      const verifiedMime = detectVerifiedMimeType(file.buffer);
      if (!verifiedMime) {
        return res.status(415).json({
          error:
            'Unsupported or corrupted file signature. Only authentic PDF, PNG, and JPEG documents are accepted.',
        });
      }

      try {
        const { data, method } = await extractInvoiceFromBuffer(
          file.buffer,
          verifiedMime,
        );
        const validation = validateInvoice(data);

        // Save compact preview data URL for small image uploads so history can display thumbnails
        let previewDataUrl: string | null = null;
        if (
          (verifiedMime === 'image/png' || verifiedMime === 'image/jpeg') &&
          file.buffer.length <= 280 * 1024
        ) {
          previewDataUrl = `data:${verifiedMime};base64,${file.buffer.toString('base64')}`;
        }

        const record: ProcessedDocumentRecord = {
          id: crypto.randomUUID(),
          fileName: sanitizeFileName(file.originalname),
          fileSize: file.size,
          mimeType: verifiedMime,
          processedAt: new Date().toISOString(),
          extractionMethod: method,
          isSample: false,
          previewDataUrl,
          data,
          validation,
        };

        await upsertHistoryRecord(record);
        return res.status(200).json({ record });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while reading this document.';
        console.error('[papertrail/extract] Error:', message);
        return res.status(502).json({ error: message });
      }
    });
  });

  app.get('/api/history', async (_req, res) => {
    try {
      const records = await listHistoryRecords();
      res.json({ records });
    } catch (err) {
      console.error('[papertrail/history] List error:', err);
      res.status(500).json({ error: 'Unable to load processing history.' });
    }
  });

  app.get('/api/history/:id', async (req, res) => {
    const id = req.params.id?.trim();
    if (!id || id.length > 80) {
      return res.status(400).json({ error: 'Invalid record identifier.' });
    }
    try {
      const record = await getHistoryRecordById(id);
      if (!record) {
        return res.status(404).json({ error: 'Record not found.' });
      }
      return res.json({ record });
    } catch (err) {
      console.error('[papertrail/history] Get error:', err);
      return res.status(500).json({ error: 'Unable to retrieve record.' });
    }
  });

  app.patch('/api/history/:id', async (req, res) => {
    const id = req.params.id?.trim();
    if (!id || id.length > 80) {
      return res.status(400).json({ error: 'Invalid record identifier.' });
    }
    try {
      const existing = await getHistoryRecordById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Record not found.' });
      }
      const updatedData = req.body?.data as InvoiceData | undefined;
      if (!updatedData || typeof updatedData !== 'object') {
        return res.status(400).json({ error: 'Missing invoice data payload.' });
      }
      const revalidated = validateInvoice(updatedData);
      const updatedRecord: ProcessedDocumentRecord = {
        ...existing,
        data: updatedData,
        validation: revalidated,
      };
      await upsertHistoryRecord(updatedRecord);
      return res.json({ record: updatedRecord });
    } catch (err) {
      console.error('[papertrail/history] Patch error:', err);
      return res.status(500).json({ error: 'Unable to save edits.' });
    }
  });

  app.delete('/api/history/:id', async (req, res) => {
    const id = req.params.id?.trim();
    if (!id || id.length > 80) {
      return res.status(400).json({ error: 'Invalid record identifier.' });
    }
    try {
      const removed = await deleteHistoryRecord(id);
      if (!removed) {
        return res.status(404).json({ error: 'Record not found.' });
      }
      return res.json({ ok: true });
    } catch (err) {
      console.error('[papertrail/history] Delete error:', err);
      return res.status(500).json({ error: 'Unable to delete record.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PAPERTRAIL] Server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('[PAPERTRAIL] Fatal startup error:', err);
  process.exit(1);
});
