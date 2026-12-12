import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type { ProcessedDocumentRecord } from '../src/shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'papertrail.sqlite');

let sqlModulePromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;

async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJs({
      locateFile: (file: string) =>
        path.resolve(process.cwd(), 'node_modules/sql.js/dist', file),
    });
  }

  const SQL = await sqlModulePromise;
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run(`
    CREATE TABLE IF NOT EXISTS invoice_history (
      id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      mime_type TEXT NOT NULL,
      processed_at TEXT NOT NULL,
      extraction_method TEXT NOT NULL,
      vendor_name TEXT,
      invoice_number TEXT,
      grand_total REAL,
      currency TEXT,
      validation_status TEXT NOT NULL,
      preview_data_url TEXT,
      payload_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_invoice_history_processed_at
      ON invoice_history (processed_at DESC);
  `);

  persistDb(dbInstance);
  return dbInstance;
}

function persistDb(db: Database): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const exported = db.export();
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(exported));
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('[papertrail/db] Failed to persist SQLite file:', err);
  }
}

export async function listHistoryRecords(): Promise<ProcessedDocumentRecord[]> {
  const db = await getDb();
  const stmt = db.prepare(
    'SELECT payload_json, preview_data_url FROM invoice_history ORDER BY processed_at DESC LIMIT 100',
  );
  const records: ProcessedDocumentRecord[] = [];
  try {
    while (stmt.step()) {
      const row = stmt.getAsObject() as {
        payload_json?: string;
        preview_data_url?: string | null;
      };
      if (row.payload_json) {
        try {
          const parsed = JSON.parse(row.payload_json) as ProcessedDocumentRecord;
          parsed.previewDataUrl = row.preview_data_url ?? parsed.previewDataUrl ?? null;
          records.push(parsed);
        } catch {
          // Skip corrupted JSON row gracefully
        }
      }
    }
  } finally {
    stmt.free();
  }
  return records;
}

export async function getHistoryRecordById(
  id: string,
): Promise<ProcessedDocumentRecord | null> {
  const db = await getDb();
  const stmt = db.prepare(
    'SELECT payload_json, preview_data_url FROM invoice_history WHERE id = ? LIMIT 1',
  );
  try {
    stmt.bind([id]);
    if (stmt.step()) {
      const row = stmt.getAsObject() as {
        payload_json?: string;
        preview_data_url?: string | null;
      };
      if (row.payload_json) {
        const parsed = JSON.parse(row.payload_json) as ProcessedDocumentRecord;
        parsed.previewDataUrl = row.preview_data_url ?? parsed.previewDataUrl ?? null;
        return parsed;
      }
    }
    return null;
  } finally {
    stmt.free();
  }
}

export async function upsertHistoryRecord(
  record: ProcessedDocumentRecord,
): Promise<void> {
  const db = await getDb();
  // Store lightweight preview thumbnails only if under 400KB to keep SQLite compact
  const safePreview =
    record.previewDataUrl && record.previewDataUrl.length <= 420_000
      ? record.previewDataUrl
      : null;

  const recordWithoutHugePreview: ProcessedDocumentRecord = {
    ...record,
    previewDataUrl: safePreview,
  };

  const stmt = db.prepare(`
    INSERT INTO invoice_history (
      id, file_name, file_size, mime_type, processed_at, extraction_method,
      vendor_name, invoice_number, grand_total, currency, validation_status,
      preview_data_url, payload_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      vendor_name = excluded.vendor_name,
      invoice_number = excluded.invoice_number,
      grand_total = excluded.grand_total,
      currency = excluded.currency,
      validation_status = excluded.validation_status,
      preview_data_url = COALESCE(excluded.preview_data_url, invoice_history.preview_data_url),
      payload_json = excluded.payload_json
  `);

  try {
    stmt.run([
      record.id,
      record.fileName,
      record.fileSize,
      record.mimeType,
      record.processedAt,
      record.extractionMethod,
      record.data.vendorName,
      record.data.invoiceNumber,
      record.data.grandTotal,
      record.data.currency,
      record.validation.status,
      safePreview,
      JSON.stringify(recordWithoutHugePreview),
    ]);
  } finally {
    stmt.free();
  }
  persistDb(db);
}

export async function deleteHistoryRecord(id: string): Promise<boolean> {
  const db = await getDb();
  const stmt = db.prepare('DELETE FROM invoice_history WHERE id = ?');
  try {
    stmt.run([id]);
  } finally {
    stmt.free();
  }
  const modified = db.getRowsModified() > 0;
  if (modified) {
    persistDb(db);
  }
  return modified;
}
