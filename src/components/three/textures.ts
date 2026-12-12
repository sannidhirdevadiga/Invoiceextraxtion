import * as THREE from 'three';

function drawSubtlePaperNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seedOffset = 0,
): void {
  ctx.fillStyle = 'rgba(32, 32, 30, 0.022)';
  for (let i = 0; i < 900; i += 1) {
    const x = ((i * 7919 + seedOffset * 131) % w);
    const y = ((i * 4253 + seedOffset * 317) % h);
    const size = (i % 3) === 0 ? 2 : 1;
    ctx.fillRect(x, y, size, size);
  }
}

export function createMasterInvoiceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm archival paper base
  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, w, h);
  drawSubtlePaperNoise(ctx, w, h, 1);

  // Subtle top terracotta editorial rule
  ctx.fillStyle = '#C76B48';
  ctx.fillRect(68, 68, 120, 6);

  // Brand header
  ctx.fillStyle = '#20201E';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText('ATELIER VANCE', 68, 134);

  ctx.fillStyle = '#85827C';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('ARCHITECTURE & SPATIAL SYSTEMS · ZURICH / LONDON', 68, 166);

  // Right invoice stamp
  ctx.textAlign = 'right';
  ctx.fillStyle = '#20201E';
  ctx.font = '600 22px monospace';
  ctx.fillText('INVOICE', w - 68, 118);
  ctx.fillStyle = '#C76B48';
  ctx.font = '600 28px monospace';
  ctx.fillText('INV-2026-0842', w - 68, 154);
  ctx.textAlign = 'left';

  // Horizontal divider
  ctx.strokeStyle = '#E3DDD2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(68, 210);
  ctx.lineTo(w - 68, 210);
  ctx.stroke();

  // Metadata grid
  const drawMeta = (label: string, val: string, x: number, y: number) => {
    ctx.fillStyle = '#85827C';
    ctx.font = '500 16px sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#20201E';
    ctx.font = '600 22px monospace';
    ctx.fillText(val, x, y + 32);
  };

  drawMeta('BILLED TO', 'Meridian Studio Holdings', 68, 260);
  drawMeta('ISSUED DATE', '2026-10-14', 520, 260);
  drawMeta('DUE DATE', '2026-11-13', 745, 260);

  ctx.fillStyle = '#85827C';
  ctx.font = '400 17px sans-serif';
  ctx.fillText('42 Claridenstrasse, 8002 Zurich, CH', 68, 326);
  ctx.fillText('VAT ID: CHE-412.884.901', 520, 326);

  // Table header
  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(68, 384, w - 136, 52);

  ctx.fillStyle = '#6E6B65';
  ctx.font = '600 16px monospace';
  ctx.fillText('DESCRIPTION', 88, 416);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', 610, 416);
  ctx.fillText('UNIT PRICE', 770, 416);
  ctx.fillText('TOTAL', w - 88, 416);
  ctx.textAlign = 'left';

  // Line items
  const rows = [
    ['Spatial Concept & Massing Study', '1', '$4,800.00', '$4,800.00'],
    ['Custom Limestone Facade Spec', '2', '$2,150.00', '$4,300.00'],
    ['Acoustic & Daylight Modeling', '1', '$2,650.00', '$2,650.00'],
    ['Site Curatorial Supervision (hrs)', '12', '$160.00', '$1,920.00'],
  ];

  let y = 492;
  rows.forEach(([desc, qty, unit, total]) => {
    ctx.fillStyle = '#20201E';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(desc, 88, y);

    ctx.textAlign = 'right';
    ctx.font = '500 21px monospace';
    ctx.fillStyle = '#5D5A54';
    ctx.fillText(qty, 610, y);
    ctx.fillText(unit, 770, y);
    ctx.fillStyle = '#20201E';
    ctx.font = '600 21px monospace';
    ctx.fillText(total, w - 88, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#ECE6DB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(68, y + 32);
    ctx.lineTo(w - 68, y + 32);
    ctx.stroke();

    y += 96;
  });

  // Totals panel
  const summaryTop = 928;
  const drawSummaryRow = (
    label: string,
    val: string,
    rowY: number,
    highlight = false,
  ) => {
    ctx.fillStyle = highlight ? '#20201E' : '#78756F';
    ctx.font = highlight ? '600 24px sans-serif' : '500 20px sans-serif';
    ctx.fillText(label, 520, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = highlight ? '#20201E' : '#20201E';
    ctx.font = highlight ? '700 32px monospace' : '500 22px monospace';
    ctx.fillText(val, w - 88, rowY);
    ctx.textAlign = 'left';
  };

  drawSummaryRow('Subtotal', '$13,670.00', summaryTop);
  drawSummaryRow('VAT (8.41%)', '$1,150.00', summaryTop + 56);
  drawSummaryRow('Discount', '$0.00', summaryTop + 112);

  ctx.strokeStyle = '#20201E';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(520, summaryTop + 148);
  ctx.lineTo(w - 68, summaryTop + 148);
  ctx.stroke();

  drawSummaryRow('Grand Total (USD)', '$14,820.00', summaryTop + 204, true);

  // Subtle verification stamp on bottom-left
  ctx.strokeStyle = '#C76B48';
  ctx.lineWidth = 2;
  ctx.strokeRect(68, summaryTop + 118, 250, 96);
  ctx.fillStyle = '#C76B48';
  ctx.font = '600 16px monospace';
  ctx.fillText('LEDGER VERIFIED', 94, summaryTop + 158);
  ctx.fillStyle = '#672F29';
  ctx.font = '500 15px monospace';
  ctx.fillText('DIFF: $0.00 · 4 ITEMS', 94, summaryTop + 188);

  // Footer reference bars
  ctx.strokeStyle = '#E3DDD2';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(68, h - 130);
  ctx.lineTo(w - 68, h - 130);
  ctx.stroke();

  ctx.fillStyle = '#85827C';
  ctx.font = '400 16px monospace';
  ctx.fillText('IBAN CH93 0076 2011 6238 5295 7 · SWIFT UBSWCHZH80A', 68, h - 86);
  ctx.textAlign = 'right';
  ctx.fillText('PAGE 01 / 01', w - 68, h - 86);
  ctx.textAlign = 'left';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSecondarySheetTexture(
  variant: 'ledger' | 'manifest',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 768;
  const h = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = variant === 'ledger' ? '#F7F3EA' : '#FBF9F4';
  ctx.fillRect(0, 0, w, h);
  drawSubtlePaperNoise(ctx, w, h, variant === 'ledger' ? 7 : 13);

  ctx.fillStyle = variant === 'ledger' ? '#672F29' : '#20201E';
  ctx.fillRect(54, 56, 86, 4);

  ctx.fillStyle = '#20201E';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(
    variant === 'ledger' ? 'QUARTERLY TAX SCHEDULE' : 'CUSTOMS & FREIGHT MANIFEST',
    54,
    108,
  );

  ctx.fillStyle = '#85827C';
  ctx.font = '500 15px monospace';
  ctx.fillText(
    variant === 'ledger' ? 'REF: SCH-Q4-2026 · AUDIT COPY' : 'WAYBILL: NFC-99412-EU · ZURICH PORT',
    54,
    140,
  );

  ctx.strokeStyle = '#DFD8CA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(54, 174);
  ctx.lineTo(w - 54, 174);
  ctx.stroke();

  // Structured rows
  for (let i = 0; i < 9; i += 1) {
    const ry = 230 + i * 74;
    ctx.fillStyle = i % 2 === 0 ? '#EFEAE0' : 'transparent';
    if (i % 2 === 0) ctx.fillRect(54, ry - 26, w - 108, 44);

    ctx.fillStyle = '#4B4843';
    ctx.font = '500 16px monospace';
    ctx.fillText(`0${i + 1}`, 70, ry);

    ctx.fillStyle = '#20201E';
    ctx.font = '500 17px sans-serif';
    ctx.fillText(
      variant === 'ledger'
        ? `Jurisdiction Reconciliation Entry #${410 + i}`
        : `Crate Pallet Unit · Timber Architectural Spec #${12 + i}`,
      128,
      ry,
    );

    ctx.textAlign = 'right';
    ctx.font = '600 17px monospace';
    ctx.fillText(`$${(640 + i * 215).toLocaleString('en-US')}.00`, w - 70, ry);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = '#20201E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 926);
  ctx.lineTo(w - 54, 926);
  ctx.stroke();

  ctx.fillStyle = '#20201E';
  ctx.font = '600 22px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(variant === 'ledger' ? 'TOTAL  $13,500.00' : 'DECLARED  €4,920.00', w - 54, 972);
  ctx.textAlign = 'left';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createReceiptTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F2';
  ctx.fillRect(0, 0, w, h);
  drawSubtlePaperNoise(ctx, w, h, 29);

  // Subtle perforated dashed header/footer
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = '#CFC7B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 46);
  ctx.lineTo(w - 32, 46);
  ctx.moveTo(32, h - 46);
  ctx.lineTo(w - 32, h - 46);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#20201E';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('KAVERI ROASTERY', w / 2, 120);
  ctx.fillStyle = '#85827C';
  ctx.font = '500 16px monospace';
  ctx.fillText('RECEIPT #KVR-8841', w / 2, 156);
  ctx.fillText('BENGALURU · 14 OCT 2026', w / 2, 184);

  ctx.textAlign = 'left';
  ctx.strokeStyle = '#DDD6C9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 224);
  ctx.lineTo(w - 42, 224);
  ctx.stroke();

  const items = [
    ['Single Origin Pour-Over', '40.00'],
    ['Cardamom Brioche Roll', '15.00'],
  ];

  let y = 290;
  items.forEach(([name, price]) => {
    ctx.fillStyle = '#20201E';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(name, 42, y);
    ctx.textAlign = 'right';
    ctx.font = '600 20px monospace';
    ctx.fillText(`₹${price}`, w - 42, y);
    ctx.textAlign = 'left';
    y += 66;
  });

  ctx.strokeStyle = '#DDD6C9';
  ctx.beginPath();
  ctx.moveTo(42, 456);
  ctx.lineTo(w - 42, 456);
  ctx.stroke();

  const totals = [
    ['Subtotal', '₹55.00', '#706D67'],
    ['GST (10%)', '₹5.50', '#706D67'],
    ['Printed Total', '₹62.00', '#672F29'],
  ];

  let ty = 516;
  totals.forEach(([label, val, color]) => {
    ctx.fillStyle = color;
    ctx.font = label === 'Printed Total' ? '700 22px sans-serif' : '500 19px sans-serif';
    ctx.fillText(label, 42, ty);
    ctx.textAlign = 'right';
    ctx.font = label === 'Printed Total' ? '700 24px monospace' : '500 19px monospace';
    ctx.fillText(val, w - 42, ty);
    ctx.textAlign = 'left';
    ty += 58;
  });

  // Alert box showing audit mismatch
  ctx.fillStyle = '#F4E5DF';
  ctx.fillRect(42, 712, w - 84, 92);
  ctx.strokeStyle = '#C76B48';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 712, w - 84, 92);

  ctx.fillStyle = '#672F29';
  ctx.font = '700 17px monospace';
  ctx.fillText('MISMATCH FLAGGED', 64, 752);
  ctx.font = '500 16px monospace';
  ctx.fillText('CALC ₹60.50 · DIFF +₹1.50', 64, 784);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createDataSlabTexture(
  kicker: string,
  headline: string,
  detail: string,
  theme: 'dark' | 'light' | 'accent',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 640;
  const h = 230;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg =
    theme === 'dark' ? '#20201E' : theme === 'accent' ? '#672F29' : '#FFFFFF';
  const fg = theme === 'light' ? '#20201E' : '#F6F3EC';
  const sub = theme === 'light' ? '#85827C' : '#C8C2B8';
  const accent = theme === 'accent' ? '#F0B69C' : '#C76B48';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Precision hairline inner frame
  ctx.strokeStyle = theme === 'light' ? '#E3DDD2' : 'rgba(246, 243, 236, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Small terracotta top corner indicator bar
  ctx.fillStyle = accent;
  ctx.fillRect(36, 36, 42, 5);

  ctx.fillStyle = sub;
  ctx.font = '600 22px monospace';
  ctx.fillText(kicker, 36, 78);

  ctx.fillStyle = fg;
  ctx.font = '700 48px monospace';
  ctx.fillText(headline, 36, 144);

  ctx.fillStyle = accent;
  ctx.font = '500 22px sans-serif';
  ctx.fillText(detail, 36, 192);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(32, 30, 26, 0.32)');
  grad.addColorStop(0.55, 'rgba(32, 30, 26, 0.12)');
  grad.addColorStop(1, 'rgba(32, 30, 26, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
