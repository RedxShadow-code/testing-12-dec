import { jsPDF } from 'jspdf';
import { CONFIG } from '../config';
import {
  computeGuestbookReadTimeSummary,
  getInkNameByHex,
  type GuestbookNote,
} from './guestbook';

export type GuestbookPrintOrder = 'newest' | 'oldest';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawInkBlotMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  inkHex: string
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 28;
  ctx.scale(scale, scale);

  ctx.fillStyle = inkHex || '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.bezierCurveTo(16.5, 4, 18.2, 5.9, 19.6, 6.8);
  ctx.bezierCurveTo(21.4, 8, 23.6, 9.1, 23.1, 12.1);
  ctx.bezierCurveTo(22.7, 14.5, 24.4, 16.4, 22.8, 18.7);
  ctx.bezierCurveTo(21.2, 21, 19, 22.8, 16.2, 22.7);
  ctx.bezierCurveTo(13.5, 22.6, 11.7, 24.1, 9.2, 22.6);
  ctx.bezierCurveTo(6.7, 21.1, 5.2, 19, 5.5, 15.8);
  ctx.bezierCurveTo(5.8, 13.1, 4.2, 10.8, 6.2, 8.7);
  ctx.bezierCurveTo(8.1, 6.7, 10.8, 4, 14, 4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(14, 13.5, 4.2, 0.3, 2.4);
  ctx.stroke();

  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.arc(23.5, 6.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = inkHex || '#1e1b4b';
  ctx.beginPath();
  ctx.arc(5.2, 21.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function loadSignatureImage(src?: string): Promise<HTMLImageElement | null> {
  const clean = src?.trim();
  if (!clean) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!clean.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = clean;
  });
}

function renderMastheadToCanvas(
  noteCount: number,
  printedDate: string,
  readTimeFormatted: string
): { dataUrl: string; width: number; height: number } {
  const W = 1040;
  const H = 186;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: W, height: H };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  drawInkBlotMark(ctx, W - 82, 14, 72, '#1e1b4b');

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 18px "Courier Prime", Courier, monospace';
  ctx.fillText('TABLE NO. 27 · VISITOR LEDGER ARCHIVE', 4, 30);

  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 62px "Caveat", Georgia, serif';
  ctx.fillText(`Birthday Guestbook · ${CONFIG.NAME}`, 4, 98);

  ctx.fillStyle = '#525252';
  ctx.font = '19px "Courier Prime", Courier, monospace';
  ctx.fillText(
    `${noteCount} Signed ${
      noteCount === 1 ? 'Note' : 'Notes'
    }  ·  Printed ${printedDate}  ·  Read Time ${readTimeFormatted}`,
    4,
    134
  );

  // Double archival border rule
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 158);
  ctx.lineTo(W, 158);
  ctx.stroke();

  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 165);
  ctx.lineTo(W, 165);
  ctx.stroke();

  return { dataUrl: canvas.toDataURL('image/png'), width: W, height: H };
}

function renderEntryCardToCanvas(
  entry: GuestbookNote,
  ledgerNumber: number,
  sigImg: HTMLImageElement | null
): { dataUrl: string; width: number; height: number } {
  const W = 1040;
  const padX = 32;
  const innerW = W - padX * 2;
  const inkHex = entry.inkColor || '#0a0a0a';
  const inkName = getInkNameByHex(inkHex);
  const authorLabel = (entry.author || 'A Friend at Table 27').trim();
  const noteText = (entry.note || '').trim();
  const createdStr = new Date(entry.createdAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Measure note text height
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = W;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');
  let lines: string[] = [];
  if (mCtx) {
    mCtx.font = noteText
      ? 'bold 34px "Caveat", Georgia, serif'
      : 'italic 20px "Courier Prime", Courier, monospace';
    lines = noteText
      ? wrapTextLines(mCtx, `“${noteText}”`, innerW)
      : ['(Handwritten signature card — no typed note)'];
  }

  const lineH = noteText ? 42 : 28;
  const headerH = 56;
  const sigBoxH = sigImg ? 148 : 0;
  const sigGap = sigImg ? 20 : 10;
  const noteH = Math.max(36, lines.length * lineH);
  const footerH = 54;
  const H = 22 + headerH + sigBoxH + sigGap + noteH + 22 + footerH + 18;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width: W, height: H };

  // Crisp white card background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle ruled stationery baselines
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 1;
  for (let ry = 46; ry < H - 16; ry += 36) {
    ctx.beginPath();
    ctx.moveTo(8, ry);
    ctx.lineTo(W - 8, ry);
    ctx.stroke();
  }

  // Outer frame border
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  // Corner ink-blot stamp preserving aesthetic
  drawInkBlotMark(ctx, W - 62, 16, 42, inkHex);

  // Header metadata row
  ctx.fillStyle = inkHex;
  ctx.beginPath();
  ctx.arc(padX + 8, 42, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 18px "Courier Prime", Courier, monospace';
  ctx.fillText(`LEDGER #${ledgerNumber}`, padX + 26, 48);

  const ledgerW = ctx.measureText(`LEDGER #${ledgerNumber}`).width;
  ctx.fillStyle = '#737373';
  ctx.font = '18px "Courier Prime", Courier, monospace';
  ctx.fillText(` · ${inkName}`, padX + 26 + ledgerW, 48);

  ctx.fillStyle = '#525252';
  ctx.textAlign = 'right';
  ctx.fillText(createdStr, W - 76, 48);
  ctx.textAlign = 'left';

  // Header divider rule
  ctx.strokeStyle = 'rgba(10, 10, 10, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, 68);
  ctx.lineTo(W - padX, 68);
  ctx.stroke();

  let cursorY = 86;

  // Handwritten Signature Box
  if (sigImg) {
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(padX, cursorY, innerW, sigBoxH);
    ctx.strokeStyle = 'rgba(10, 10, 10, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, cursorY, innerW, sigBoxH);

    const imgW = sigImg.naturalWidth || 560;
    const imgH = sigImg.naturalHeight || 176;
    const maxW = innerW - 36;
    const maxH = sigBoxH - 20;
    const ratio = Math.min(maxW / imgW, maxH / imgH);
    const drawW = imgW * ratio;
    const drawH = imgH * ratio;
    ctx.drawImage(
      sigImg,
      padX + (innerW - drawW) / 2,
      cursorY + (sigBoxH - drawH) / 2,
      drawW,
      drawH
    );
    cursorY += sigBoxH + 28;
  } else {
    cursorY += 18;
  }

  // Note body
  if (noteText) {
    ctx.fillStyle = '#0a0a0a';
    ctx.font = 'bold 34px "Caveat", Georgia, serif';
  } else {
    ctx.fillStyle = '#737373';
    ctx.font = 'italic 20px "Courier Prime", Courier, monospace';
  }
  for (const line of lines) {
    if (line) {
      ctx.fillText(line, padX, cursorY);
    }
    cursorY += lineH;
  }

  // Footer Attribution Bar
  const footerY = H - 56;
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = 'rgba(10, 10, 10, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footerY);
  ctx.lineTo(W - padX, footerY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 20px "Courier Prime", Courier, monospace';
  ctx.fillText(`Signed by ${authorLabel}`, padX, footerY + 34);

  ctx.fillStyle = '#525252';
  ctx.font = 'bold 16px "Courier Prime", Courier, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    entry.seenByHost ? 'ARCHIVED · SEEN BY HOST' : 'ARCHIVED · SIGNED NOTE',
    W - padX,
    footerY + 34
  );
  ctx.textAlign = 'left';

  return { dataUrl: canvas.toDataURL('image/png'), width: W, height: H };
}

export async function downloadGuestbookPdf(
  notes: GuestbookNote[],
  sortOrder: GuestbookPrintOrder = 'newest'
): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  const newestFirst = [...notes].sort((a, b) => b.createdAt - a.createdAt);
  const ledgerNumberMap = new Map<string, number>();
  newestFirst.forEach((n, idx) => {
    ledgerNumberMap.set(n.id, newestFirst.length - idx);
  });

  const orderedNotes =
    sortOrder === 'oldest' ? [...newestFirst].reverse() : newestFirst;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 595.28
  const pageH = doc.internal.pageSize.getHeight(); // 841.89
  const marginX = 38;
  const contentW = pageW - marginX * 2;
  const bottomLimit = pageH - 48;

  const readSummary = computeGuestbookReadTimeSummary(orderedNotes, false);
  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const startFreshPage = (isFirst: boolean) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');
    if (isFirst) {
      const masthead = renderMastheadToCanvas(
        orderedNotes.length,
        printedDate,
        readSummary.totalFormatted
      );
      const mhPt = (masthead.height / masthead.width) * contentW;
      if (masthead.dataUrl) {
        doc.addImage(masthead.dataUrl, 'PNG', marginX, 32, contentW, mhPt);
      }
      return 32 + mhPt + 14;
    }
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(
      `TABLE NO. 27 · BIRTHDAY GUESTBOOK ARCHIVE (${CONFIG.NAME.toUpperCase()})`,
      marginX,
      36
    );
    doc.setDrawColor(214, 211, 209);
    doc.setLineWidth(0.7);
    doc.line(marginX, 44, pageW - marginX, 44);
    return 58;
  };

  let cursorY = startFreshPage(true);

  if (orderedNotes.length === 0) {
    doc.setDrawColor(120, 120, 120);
    doc.setLineWidth(0.9);
    doc.rect(marginX, cursorY, contentW, 92);
    doc.setFont('times', 'italic');
    doc.setFontSize(13);
    doc.setTextColor(82, 82, 82);
    doc.text(
      'No signed guestbook notes have been recorded yet.',
      pageW / 2,
      cursorY + 50,
      { align: 'center' }
    );
  } else {
    const prepped = await Promise.all(
      orderedNotes.map(async (entry) => ({
        entry,
        sigImg: await loadSignatureImage(entry.signatureDataUrl),
      }))
    );

    for (const { entry, sigImg } of prepped) {
      const ledgerNum = ledgerNumberMap.get(entry.id) ?? 1;
      const card = renderEntryCardToCanvas(entry, ledgerNum, sigImg);
      const cardHPt = (card.height / card.width) * contentW;

      if (cursorY + cardHPt > bottomLimit) {
        doc.addPage();
        cursorY = startFreshPage(false);
      }

      if (card.dataUrl) {
        doc.addImage(card.dataUrl, 'PNG', marginX, cursorY, contentW, cardHPt);
      }
      cursorY += cardHPt + 14;
    }
  }

  // Stamp running page footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(214, 211, 209);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageH - 34, pageW - marginX, pageH - 34);
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 115, 115);
    doc.text(
      `Table No. 27 · Preserved Birthday Guestbook (${CONFIG.NAME})`,
      marginX,
      pageH - 20
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 20, {
      align: 'right',
    });
  }

  const slugName = CONFIG.NAME.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`table-no-27-guestbook-${slugName || 'archive'}.pdf`);
}
