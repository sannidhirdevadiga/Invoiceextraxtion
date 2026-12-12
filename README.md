# PAPERTRAIL

**Every document. Accounted for.**

PAPERTRAIL is an intelligent invoice and receipt extraction platform that converts messy financial documents (PDF, PNG, JPG, JPEG) into structured, mathematically audited, editable records with instant CSV export and persistent SQLite history.

---

## Core Capabilities

- **3D Interactive Hero Sculpture**: Procedural Three.js floating-document composition featuring realistic layered invoices, a narrow thermal receipt, machined optical scanner brackets, a custom GLSL scanning light sweep, floating structured data slabs, cursor parallax, drag-to-inspect controls, and automatic reduced-motion/static fallbacks.
- **Server-Side Document Extraction**: Secure Express API (`/api/extract`) verifying uploaded file magic bytes (`%PDF-`, PNG, JPEG) before extracting invoice metadata, itemized line items, taxes, discounts, and per-field confidence scores via `@google/genai` (`gemini-4-hydrogen`), with a built-in server-side PDF text decompression fallback.
- **Deterministic Validation Engine**: Shared arithmetic and structural auditor (`src/shared/validation.ts`) checking missing required fields, date formatting and ordering, invalid quantities, line-item math (`qty × unitPrice`), subtotal reconciliation, tax sanity, and grand total discrepancies (`expectedTotal` vs printed `grandTotal` with exact variance readout). Never silently alters printed invoice figures.
- **Editable Review Workbench**: Split-screen layout pairing zoomable document preview with inline editing for every header field, line item, and total—revalidating live on every edit.
- **RFC-4180 CSV Export**: One-click CSV download with proper quoting and spreadsheet formula-injection protection.
- **Persistent Processing History**: Server-side SQLite storage (`data/papertrail.sqlite` via `sql.js`) with search, status filtering, reopening, editing, re-exporting, and an automatic `localStorage` fallback mirror.
- **Curated Sample Demonstrations**: Three interactive demonstration cases (`Verified invoice`, `Calculation mismatch`, `Missing information`) clearly labeled as samples so reviewers can inspect every validation state immediately.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Three.js, Lucide Icons
- **Backend**: Node.js, Express, Multer, `@google/genai`, `sql.js` (SQLite)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and supply your Gemini API key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_server_side_gemini_api_key"
PORT=3000
APP_URL="http://localhost:3000"
```

> `GEMINI_API_KEY` is read strictly on the Express backend and is never exposed to browser bundles.

### 3. Run in Development

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Production Build & Start

```bash
npm run build
NODE_ENV=production npm start
```

---

## Verification & Testing Guide

1. **Type Check & Production Bundle**:
   ```bash
   npm run lint
   npm run build
   ```
2. **Sample Audit Verification**:
   - Open **Sample 02 — Calculation mismatch** (`Kaveri Artisan Roasters`). Confirm the workbench displays **Invoice total `₹62.00`**, **Calculated total `₹60.50`**, and **Difference `+₹1.50`**.
   - Edit `Grand total (printed)` to `60.50` and confirm the status updates live to **Verified** with `$0.00 / ₹0.00` difference.
   - Open **Sample 03 — Missing information** and confirm missing fields remain empty (`null`) and flagged rather than fabricated.
3. **Live File Upload & Extraction**:
   - Drag and drop a real PDF, PNG, or JPEG invoice into the Upload Workspace.
   - Verify unsupported file types and files over 10 MB are rejected cleanly.
   - Confirm extracted fields appear in the review workbench, edits persist to SQLite history via **Save changes**, and **Export CSV** downloads a properly escaped `.csv` file.
4. **API Health Check**:
   ```bash
   curl http://localhost:3000/api/health
   ```

---

## Project Structure

```text
├── server.ts                         # Express entry point (API + Vite middleware)
├── server/
│   ├── db.ts                         # Persistent SQLite history layer (sql.js)
│   ├── extractor.ts                  # Magic-byte validation + Gemini extraction
│   └── pdfFallback.ts                # Decompressed PDF text parser fallback
├── src/
│   ├── shared/
│   │   ├── types.ts                  # Shared invoice & validation models
│   │   ├── validation.ts             # Deterministic arithmetic & field auditor
│   │   ├── csv.ts                    # RFC-4180 CSV builder & downloader
│   │   └── format.ts                 # Tabular currency & timestamp formatters
│   ├── data/samples.ts               # 3 curated sample demonstrations + SVG previews
│   ├── hooks/useInvoiceHistory.ts    # SQLite + localStorage history hook
│   └── components/
│       ├── three/                    # Procedural Three.js 3D invoice sculpture
│       ├── Navbar.tsx                # 3-zone sticky editorial navigation
│       ├── HeroSection.tsx           # Editorial hero + 3D sculpture viewport
│       ├── HowItWorksSection.tsx     # 3-stage animated workflow overview
│       ├── UploadWorkspace.tsx       # Drag-and-drop uploader & 5-stage tracker
│       ├── ResultsWorkbench.tsx      # Split-screen review, editor, & audit panel
│       ├── SampleShowcase.tsx        # Sample demonstration selector
│       ├── HistorySection.tsx        # Searchable, filterable processing ledger
│       └── AboutAndFooter.tsx        # Product philosophy & editorial footer
├── .env.example                      # Safe environment variable template
└── package.json
```
