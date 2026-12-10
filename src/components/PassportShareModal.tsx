import React, { useCallback, useEffect, useState } from 'react';
import { CONFIG } from '../config';
import type { MysteryPayload } from '../lib/crypto';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { getMoonPhaseInfo } from './MoonPhaseIcon';

export type PassportStoryTheme = 'crimson' | 'cream' | 'midnight';

interface PassportShareModalProps {
  open: boolean;
  onClose: () => void;
  countdownMode?: CountdownMode;
  unlockedMap: Record<number, MysteryPayload>;
  brokenWaxSeals: Record<number, boolean>;
  solvedQuizDays?: Record<number, boolean>;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = text.trim();
  if (!clean) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let out = clean;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

function drawPassportInkBlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  inkHex: string
): void {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 28;
  ctx.scale(s, s);
  ctx.fillStyle = inkHex;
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

  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.arc(23.5, 6.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  litFraction: number,
  active: boolean
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0a0a';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = active ? '#1e1b4b' : '#262626';
  ctx.fill();

  // Illuminated lunar crescent/gibbus portion
  ctx.beginPath();
  const clamped = Math.max(0.08, Math.min(1, litFraction));
  ctx.arc(cx, cy, r - 1, -Math.PI / 2, Math.PI / 2, false);
  const innerRx = (r - 1) * (1 - clamped * 2);
  ctx.ellipse(
    cx,
    cy,
    Math.abs(innerRx),
    r - 1,
    0,
    Math.PI / 2,
    -Math.PI / 2,
    innerRx < 0
  );
  ctx.closePath();
  ctx.fillStyle = active ? '#facc15' : '#a3a3a3';
  ctx.fill();
  ctx.restore();
}

async function renderPassportStoryPng(opts: {
  theme: PassportStoryTheme;
  countdownMode: CountdownMode;
  unlockedMap: Record<number, MysteryPayload>;
  brokenWaxSeals: Record<number, boolean>;
  solvedQuizDays: Record<number, boolean>;
  footnote: string;
}): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading wait failures
    }
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const isHourly = opts.countdownMode === '12-hour';
  const shortPrefix = formatCheckpointShortPrefix(opts.countdownMode);
  const unitPrefix = formatCheckpointPrefix(opts.countdownMode);

  const days = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  const stampedCount = days.filter((d) => {
    const p = opts.unlockedMap[d];
    return Boolean(
      p && opts.brokenWaxSeals[d] && (p.type !== 'quiz' || opts.solvedQuizDays[d])
    );
  }).length;
  const unlockedCount = days.filter((d) => Boolean(opts.unlockedMap[d])).length;

  // Story backdrop
  if (opts.theme === 'midnight') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    // Subtle gold starlight specks
    ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
    for (let i = 0; i < 28; i++) {
      const sx = 80 + ((i * 193) % (W - 160));
      const sy = 70 + ((i * 317) % 240);
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 3.5 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (opts.theme === 'cream') {
    ctx.fillStyle = '#ede7da';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fffefa';
      ctx.fillRect(i * 60, 0, 60, 48);
      ctx.fillRect(i * 60, H - 48, 60, 48);
    }
  } else {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.strokeRect(42, 42, W - 84, H - 84);
  }

  // Masthead
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.theme === 'cream' ? '#991b1b' : '#facc15';
  ctx.font = 'bold 30px "Courier Prime", monospace';
  ctx.fillText(
    `TABLE NO. 27 · COLLECTOR'S PASSPORT · ${isHourly ? '12-HOUR' : '12-DAY'} ROAD`,
    W / 2,
    132
  );

  ctx.fillStyle = opts.theme === 'cream' ? '#0a0a0a' : '#fffefa';
  ctx.font = 'bold 84px "Caveat", cursive, serif';
  ctx.fillText(`Happy Birthday, ${CONFIG.NAME}`, W / 2, 218);

  // Summary counter pill strip
  const badgeW = 620;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 248;
  ctx.fillStyle = opts.theme === 'cream' ? '#0a0a0a' : '#facc15';
  ctx.fillRect(badgeX, badgeY, badgeW, 56);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4;
  ctx.strokeRect(badgeX, badgeY, badgeW, 56);
  ctx.fillStyle = opts.theme === 'cream' ? '#facc15' : '#0a0a0a';
  ctx.font = 'bold 26px "Courier Prime", monospace';
  ctx.fillText(
    `${stampedCount} OF 12 STAMPS EARNED · ${unlockedCount}/12 UNLOCKED`,
    W / 2,
    badgeY + 37
  );

  // Main Handmade Passport Ledger Card
  const cardX = 64;
  const cardY = 342;
  const cardW = W - 128;
  const cardH = 1365;

  // Hard offset shadow
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(cardX + 16, cardY + 20, cardW, cardH);

  // Paper body
  ctx.fillStyle = '#fffefa';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 7;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Masking tape across top center
  ctx.save();
  ctx.translate(W / 2, cardY - 4);
  ctx.rotate(-0.03);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
  ctx.fillRect(-135, -24, 270, 48);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 3;
  ctx.strokeRect(-135, -24, 270, 48);
  ctx.restore();

  // Subtle ruled stationery baselines
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.52)';
  ctx.lineWidth = 2;
  for (let y = cardY + 95; y < cardY + cardH - 70; y += 64) {
    ctx.beginPath();
    ctx.moveTo(cardX + 24, y);
    ctx.lineTo(cardX + cardW - 24, y);
    ctx.stroke();
  }

  // Passport Corner Ink-Blot Accent
  drawPassportInkBlot(ctx, cardX + cardW - 86, cardY + 34, 48, '#1e1b4b');

  // Card Top Subheader
  ctx.textAlign = 'left';
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 26px "Courier Prime", monospace';
  ctx.fillText('AIR MAIL · KEEPSAKE STAMP RECORD', cardX + 42, cardY + 68);

  ctx.fillStyle = '#525252';
  ctx.font = '22px "Courier Prime", monospace';
  ctx.fillText(
    `${isHourly ? 'HOURS 12 → 1' : 'DAYS 12 → 1'} · ${new Date()
      .toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      .toUpperCase()}`,
    cardX + 42,
    cardY + 102
  );

  // 3 x 4 Stamp Grid (12 Checkpoints)
  const cols = 3;
  const rows = 4;
  const gridPadX = 36;
  const gridTop = cardY + 132;
  const gapX = 20;
  const gapY = 20;
  const cellW = (cardW - gridPadX * 2 - gapX * (cols - 1)) / cols;
  const cellH = 236;

  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = cardX + gridPadX + col * (cellW + gapX);
    const y = gridTop + row * (cellH + gapY);

    const payload = opts.unlockedMap[d];
    const sealBroken = Boolean(opts.brokenWaxSeals[d]);
    const isStamped = Boolean(
      payload &&
        sealBroken &&
        (payload.type !== 'quiz' || opts.solvedQuizDays[d])
    );
    const isOpenedOnly = Boolean(payload && !isStamped);
    const clueOrder = 13 - d;
    const moon = getMoonPhaseInfo(d);

    // Tile card fill & border
    if (isStamped) {
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, cellW, cellH);
    } else if (isOpenedOnly) {
      ctx.fillStyle = '#fffefa';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cellW, cellH);
    } else {
      ctx.save();
      ctx.fillStyle = '#f5f3ec';
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = 'rgba(10, 10, 10, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.restore();
    }

    // Moon phase icon top-left
    drawMiniMoon(
      ctx,
      x + 30,
      y + 32,
      13,
      moon.illumination,
      isStamped || isOpenedOnly
    );

    // Hour / Day label top-left
    ctx.textAlign = 'left';
    ctx.fillStyle = isStamped ? '#991b1b' : '#525252';
    ctx.font = 'bold 20px "Courier Prime", monospace';
    ctx.fillText(
      `${shortPrefix}${String(d).padStart(2, '0')} · #${clueOrder}`,
      x + 54,
      y + 39
    );

    // Title / Label
    const mainLabel = isStamped || isOpenedOnly
      ? payload?.stampLabel?.trim() || payload?.title || `${unitPrefix} ${d}`
      : 'Unstamped';
    ctx.fillStyle = isStamped || isOpenedOnly ? '#0a0a0a' : '#737373';
    ctx.font = 'bold 34px "Caveat", cursive, serif';
    ctx.fillText(truncateText(ctx, mainLabel, cellW - 28), x + 14, y + 102);

    // Clue preview or moon subtitle
    const subCopy =
      isStamped && payload?.clueFragment?.trim()
        ? `“${payload.clueFragment.trim()}”`
        : isStamped
        ? moon.name
        : isOpenedOnly
        ? 'Tap wax seal'
        : `${unitPrefix} ${d} awaiting`;
    ctx.fillStyle = isStamped ? '#991b1b' : '#737373';
    ctx.font = isStamped ? 'bold 17px "Courier Prime", monospace' : '16px "Courier Prime", monospace';
    ctx.fillText(truncateText(ctx, subCopy, cellW - 28), x + 14, y + 136);

    // Stamp emblem near bottom of tile
    if (isStamped) {
      ctx.save();
      ctx.translate(x + cellW / 2, y + cellH - 38);
      ctx.rotate(-0.09);
      ctx.fillStyle = '#fffefa';
      ctx.fillRect(-82, -20, 164, 40);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.strokeRect(-82, -20, 164, 40);
      ctx.fillStyle = '#dc2626';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px "Courier Prime", monospace';
      ctx.fillText('STAMP ✓', 0, 7);
      ctx.restore();
    } else if (isOpenedOnly) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 16, y + cellH - 48, cellW - 32, 32);
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 16, y + cellH - 48, cellW - 32, 32);
      ctx.fillStyle = '#0a0a0a';
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px "Courier Prime", monospace';
      ctx.fillText('UNSEAL WAX', x + cellW / 2, y + cellH - 26);
    } else {
      ctx.fillStyle = '#a3a3a3';
      ctx.textAlign = 'center';
      ctx.font = 'bold 17px "Courier Prime", monospace';
      ctx.fillText('· AWAITING ·', x + cellW / 2, y + cellH - 28);
    }
  }

  // Passport Footnote & Signature Strip at bottom of Paper Card
  const footY = gridTop + rows * (cellH + gapY) + 18;
  ctx.strokeStyle = 'rgba(10, 10, 10, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(cardX + 36, footY);
  ctx.lineTo(cardX + cardW - 36, footY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0a0a0a';
  ctx.font = 'bold 42px "Caveat", cursive, serif';
  ctx.fillText(
    truncateText(
      ctx,
      opts.footnote.trim() ||
        `Postmarked along the ${isHourly ? '12-hour' : '12-day'} birthday road`,
      cardW - 220
    ),
    cardX + 38,
    footY + 62
  );

  // Vintage circular crimson passport seal on bottom-right
  ctx.save();
  ctx.translate(cardX + cardW - 102, footY + 52);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#991b1b';
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Courier Prime", monospace';
  ctx.fillText('TABLE 27', 0, -6);
  ctx.font = 'bold 20px "Courier Prime", monospace';
  ctx.fillText(`${stampedCount}/12`, 0, 18);
  ctx.restore();

  // Instagram Story Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.theme === 'cream' ? '#0a0a0a' : '#fef08a';
  ctx.font = 'bold 30px "Courier Prime", monospace';
  ctx.fillText('SHARE ON INSTAGRAM STORIES · KEEPSAKE PASSPORT', W / 2, 1785);

  ctx.fillStyle = opts.theme === 'cream' ? '#525252' : '#fffefa';
  ctx.font = '24px "Courier Prime", monospace';
  ctx.fillText('MADE WITH PAPER, PATIENCE & COFFEE · TABLE NO. 27', W / 2, 1838);

  return canvas.toDataURL('image/png');
}

export function PassportShareModal({
  open,
  onClose,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  unlockedMap,
  brokenWaxSeals,
  solvedQuizDays = {},
}: PassportShareModalProps) {
  const isHourly = countdownMode === '12-hour';
  const [theme, setTheme] = useState<PassportStoryTheme>('crimson');
  const [footnote, setFootnote] = useState(
    `Every stamp earned on the ${isHourly ? '12-hour' : '12-day'} birthday road`
  );
  const [previewPng, setPreviewPng] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatusMsg('');
  }, [open]);

  const regenerate = useCallback(async () => {
    if (!open) return;
    setBusy(true);
    try {
      const png = await renderPassportStoryPng({
        theme,
        countdownMode,
        unlockedMap,
        brokenWaxSeals,
        solvedQuizDays,
        footnote,
      });
      setPreviewPng(png);
    } catch {
      setStatusMsg('Could not render Passport Story image.');
    } finally {
      setBusy(false);
    }
  }, [open, theme, countdownMode, unlockedMap, brokenWaxSeals, solvedQuizDays, footnote]);

  useEffect(() => {
    if (open) {
      void regenerate();
    }
  }, [open, regenerate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const stampedCount = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].filter((d) => {
    const p = unlockedMap[d];
    return Boolean(p && brokenWaxSeals[d] && (p.type !== 'quiz' || solvedQuizDays[d]));
  }).length;

  const handleDownload = () => {
    if (!previewPng) return;
    soundEngine.playUnlockChime();
    const link = document.createElement('a');
    link.href = previewPng;
    link.download = `table-no-27-passport-${stampedCount}-of-12-story.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusMsg('Saved 1080×1920 Passport PNG — ready for Instagram Stories!');
  };

  const handleNativeShare = async () => {
    if (!previewPng) return;
    soundEngine.playPaperTap();
    try {
      const res = await fetch(previewPng);
      const blob = await res.blob();
      const file = new File([blob], 'table-no-27-passport-story.png', {
        type: 'image/png',
      });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: `Table No. 27 · Collector's Passport (${stampedCount}/12 Stamps)`,
          text: `${stampedCount}/12 stamps collected for ${CONFIG.NAME}'s birthday!`,
        });
        setStatusMsg('Opened device Share Sheet!');
        return;
      }
    } catch {
      // Fallback to direct download
    }
    handleDownload();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Collector's Passport to Instagram Stories"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playPaperTap();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-[#0a0a0a]/85 flex items-center justify-center p-4 overflow-y-auto anim-modal-bg"
    >
      <div className="paper-card-strong w-full max-w-3xl bg-[#fffefa] border-[3px] border-[#0a0a0a] p-5 sm:p-6 text-[#0a0a0a] text-left relative max-h-[92vh] overflow-y-auto">
        <i className="paper-tape" />

        <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-[#0a0a0a]/30 pb-3 mb-4">
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
              9:16 Instagram Story Summary · {stampedCount}/12 Stamps Earned
            </span>
            <h2 className="font-hand font-bold text-3xl sm:text-4xl leading-none mt-0.5 mb-0">
              Share Collector’s Passport
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onClose();
            }}
            aria-label="Close Share Passport modal"
            className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
          >
            ✕ Close
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 space-y-3.5">
            <div>
              <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252] block mb-1.5">
                Story Backdrop Style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'crimson' as const, label: 'Crimson Ink' },
                  { id: 'cream' as const, label: 'Air Mail Paper' },
                  { id: 'midnight' as const, label: 'Midnight Sky' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setTheme(opt.id);
                    }}
                    className={`border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase py-2 px-2 cursor-pointer ${
                      theme === opt.id
                        ? 'bg-[#facc15] text-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                        : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block font-type text-xs font-bold">
              Passport Margin Note
              <input
                type="text"
                value={footnote}
                onChange={(e) => setFootnote(e.target.value)}
                maxLength={68}
                placeholder="Write a short caption for your passport card..."
                className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-hand font-bold text-2xl"
              />
            </label>

            <div className="bg-[#fefce8] border border-[#0a0a0a]/30 p-3 font-type text-[10.5px] text-[#262626] space-y-1">
              <div className="font-bold text-[#991b1b] uppercase tracking-wider">
                Included on This 1080×1920 Card
              </div>
              <p className="m-0">
                All 12 checkpoints ({isHourly ? 'Hour 12 → Hour 1' : 'Day 12 → Day 1'}), earned crimson <strong>STAMP ✓</strong> marks, moon phases, and custom stamp titles.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy || !previewPng}
                onClick={handleDownload}
                className="flex-1 bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-3 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
              >
                ⬇ Save Passport PNG (1080×1920)
              </button>
              <button
                type="button"
                disabled={busy || !previewPng}
                onClick={() => void handleNativeShare()}
                className="flex-1 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-3 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
              >
                ↗ Share to Instagram
              </button>
            </div>

            {statusMsg && (
              <p className="font-type text-xs font-bold text-[#047857] bg-[#ecfdf5] border border-[#047857] px-3 py-2">
                ✓ {statusMsg}
              </p>
            )}
          </div>

          <div className="md:col-span-5 flex flex-col items-center">
            <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] mb-2">
              9:16 Instagram Story Preview
            </span>
            <div className="w-full max-w-[230px] aspect-[9/16] bg-[#0a0a0a] border-[3px] border-[#0a0a0a] shadow-[4px_5px_0_rgba(0,0,0,0.3)] overflow-hidden flex items-center justify-center">
              {previewPng ? (
                <img
                  src={previewPng}
                  alt="Shareable 9:16 Collector's Passport summary card"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-type text-xs text-white/70">
                  Rendering passport...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
