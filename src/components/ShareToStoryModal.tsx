import React, { useCallback, useEffect, useState } from 'react';
import { CONFIG } from '../config';
import { soundEngine } from '../lib/sound';
import type { StoryShareInput } from './SecretTelegramToast';

interface ShareToStoryModalProps {
  open: boolean;
  onClose: () => void;
  initialPayload: StoryShareInput | null;
  recipientName?: string;
  ownerName?: string;
}

type StoryStyle = 'birthday' | 'tg-quote' | 'reel-cover';

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 7
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderStoryCardPng(opts: {
  style: StoryStyle;
  title: string;
  quote: string;
  sender: string;
  badge: string;
  stickerEmoji: string;
  signatureDataUrl?: string;
  dateLabel?: string;
  recipientName?: string;
}): Promise<string> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const today = new Date();
  const dateStr =
    opts.dateLabel?.trim() ||
    today
      .toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      .toUpperCase();

  // Outer backdrop per selected Instagram Story / Reel aesthetic
  if (opts.style === 'reel-cover') {
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, W, H);
    // Film sprocket holes along top and bottom
    ctx.fillStyle = '#facc15';
    for (let x = 40; x < W - 40; x += 68) {
      ctx.fillRect(x, 48, 36, 26);
      ctx.fillRect(x, H - 74, 36, 26);
    }
  } else if (opts.style === 'tg-quote') {
    ctx.fillStyle = '#e4e2dd';
    ctx.fillRect(0, 0, W, H);
    // Subtle checkered edge strip top/bottom
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fffefa';
      ctx.fillRect(i * 60, 0, 60, 56);
      ctx.fillRect(i * 60, H - 56, 60, 56);
    }
  } else {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.strokeRect(42, 42, W - 84, H - 84);
  }

  // Masthead text
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.style === 'tg-quote' ? '#dc2626' : '#facc15';
  ctx.font = 'bold 34px "Courier Prime", monospace';
  ctx.fillText(`TABLE FOR YOU · NO. 27 · ${opts.badge.toUpperCase()}`, W / 2, 180);

  ctx.fillStyle = opts.style === 'tg-quote' ? '#0a0a0a' : '#fffefa';
  ctx.font = 'bold 88px "Caveat", cursive, serif';
  ctx.fillText(`Happy Birthday, ${opts.recipientName?.trim() || CONFIG.NAME}`, W / 2, 275);

  // Main Handmade Paper Card Shadow & Surface
  const cardX = 96;
  const cardY = 340;
  const cardW = W - 192;
  const cardH = 1130;

  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(cardX + 18, cardY + 22, cardW, cardH);

  ctx.fillStyle = '#fffefa';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 8;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Yellow masking tape across top of card
  ctx.save();
  ctx.translate(W / 2, cardY - 6);
  ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
  ctx.fillRect(-130, -26, 260, 54);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 3;
  ctx.strokeRect(-130, -26, 260, 54);
  ctx.restore();

  // Ruled paper horizontal lines inside the card
  ctx.strokeStyle = '#d6dbe8';
  ctx.lineWidth = 3;
  for (let y = cardY + 130; y < cardY + cardH - 90; y += 84) {
    ctx.beginPath();
    ctx.moveTo(cardX + 36, y);
    ctx.lineTo(cardX + cardW - 36, y);
    ctx.stroke();
  }
  // Red notebook margin line
  ctx.strokeStyle = '#f2a1a1';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cardX + 108, cardY + 12);
  ctx.lineTo(cardX + 108, cardY + cardH - 12);
  ctx.stroke();

  // Vintage crimson Date Stamp on card top-right
  ctx.save();
  ctx.translate(cardX + cardW - 158, cardY + 115);
  ctx.rotate(-0.12);
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 5;
  ctx.strokeRect(-118, -46, 236, 92);
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 20px "Courier Prime", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BIRTHDAY MEMORY', 0, -14);
  ctx.font = 'bold 26px "Courier Prime", monospace';
  ctx.fillText(dateStr, 0, 24);
  ctx.restore();

  // Card Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 30px "Courier Prime", monospace';
  ctx.fillText(opts.title.toUpperCase().slice(0, 30), cardX + 140, cardY + 110);

  const sigImg = opts.signatureDataUrl
    ? await loadCanvasImage(opts.signatureDataUrl)
    : null;

  // Main Quote / Memory Body (scale cleanly for longer guestbook notes)
  const rawQuote = opts.quote.trim();
  const isLongQuote = rawQuote.length > 130;
  const isVeryLongQuote = rawQuote.length > 205;
  const fontSize = sigImg
    ? isVeryLongQuote
      ? 44
      : isLongQuote
      ? 52
      : 64
    : isVeryLongQuote
    ? 48
    : isLongQuote
    ? 56
    : 64;
  const lineHeight = sigImg
    ? isVeryLongQuote
      ? 58
      : isLongQuote
      ? 68
      : 84
    : isVeryLongQuote
    ? 64
    : isLongQuote
    ? 72
    : 84;
  const maxLines = sigImg
    ? isVeryLongQuote
      ? 6
      : isLongQuote
      ? 5
      : 4
    : isVeryLongQuote
    ? 9
    : isLongQuote
    ? 8
    : 7;

  ctx.fillStyle = '#0a0a0a';
  ctx.font = `bold ${fontSize}px "Caveat", cursive, serif`;
  const lines = wrapCanvasLines(
    ctx,
    `“${rawQuote}”`,
    cardW - 210,
    maxLines
  );
  const quoteStartY =
    sigImg && lines.length >= 5
      ? cardY + 218
      : lines.length >= 7
      ? cardY + 225
      : cardY + 260;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cardX + 140, quoteStartY + idx * lineHeight);
  });

  // Optional Handwritten Guestbook Signature Pad Preview
  if (sigImg) {
    const sigBoxX = cardX + 140;
    const sigBoxY = cardY + 615;
    const sigBoxW = cardW - 210;
    const sigBoxH = 210;
    ctx.save();
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(sigBoxX, sigBoxY, sigBoxW, sigBoxH);
    ctx.strokeStyle = 'rgba(10, 10, 10, 0.25)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(sigBoxX, sigBoxY, sigBoxW, sigBoxH);
    ctx.setLineDash([]);

    const pad = 18;
    const availW = sigBoxW - pad * 2;
    const availH = sigBoxH - pad * 2;
    const imgRatio = (sigImg.width || 560) / (sigImg.height || 176);
    let drawW = availW;
    let drawH = drawW / imgRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgRatio;
    }
    const drawX = sigBoxX + (sigBoxW - drawW) / 2;
    const drawY = sigBoxY + (sigBoxH - drawH) / 2;
    ctx.drawImage(sigImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // TG Seen Indicator OR Reel Soundtrack Bar near card bottom
  if (opts.style === 'tg-quote') {
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 28px "Courier Prime", monospace';
    ctx.fillText(`✓✓ SEEN JUST NOW · VIA SECRET TELEGRAM`, cardX + 140, cardY + 910);
  } else if (opts.style === 'reel-cover') {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(cardX + 140, cardY + 860, cardW - 210, 88);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 28px "Courier Prime", monospace';
    ctx.fillText('♪ TABLE FOR YOU · BIRTHDAY REEL MIX', cardX + 172, cardY + 914);
  }

  // Signature + Sticker Emblem
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 52px "Caveat", cursive, serif';
  ctx.fillText(`— ${opts.sender}`, cardX + 140, cardY + 1045);

  ctx.textAlign = 'right';
  ctx.font = '76px sans-serif';
  ctx.fillText(opts.stickerEmoji, cardX + cardW - 58, cardY + 1052);

  // Bottom Reel / Story Footer Pill (archival stamp badge)
  ctx.textAlign = 'center';
  ctx.fillStyle = opts.style === 'tg-quote' ? '#0a0a0a' : '#fef08a';
  ctx.font = 'bold 32px "Courier Prime", monospace';
  ctx.fillText('SAVE MEMORY · SHARE ON INSTAGRAM STORIES & REELS', W / 2, 1615);

  ctx.fillStyle = opts.style === 'tg-quote' ? '#525252' : '#fffefa';
  ctx.font = '26px "Courier Prime", monospace';
  ctx.fillText('MADE WITH PAPER, PATIENCE & COFFEE · TABLE NO. 27', W / 2, 1680);

  return canvas.toDataURL('image/png');
}

export function ShareToStoryModal({
  open,
  onClose,
  initialPayload,
  recipientName,
  ownerName,
}: ShareToStoryModalProps) {
  const resolvedRecipient = recipientName?.trim() || CONFIG.NAME;
  const resolvedOwner = ownerName?.trim() || CONFIG.OWNER_NAME;
  const [style, setStyle] = useState<StoryStyle>('birthday');
  const [title, setTitle] = useState('');
  const [quote, setQuote] = useState('');
  const [sender, setSender] = useState(resolvedOwner);
  const [stickerEmoji, setStickerEmoji] = useState('🌻');
  const [previewPng, setPreviewPng] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open || !initialPayload) return;
    setTitle(initialPayload.title || 'Birthday Memory');
    setQuote(initialPayload.quote || '');
    setSender(initialPayload.sender || resolvedOwner);
    setStatusMsg('');
  }, [open, initialPayload, resolvedOwner]);

  const regeneratePreview = useCallback(async () => {
    if (!open) return;
    setBusy(true);
    try {
      const png = await renderStoryCardPng({
        style,
        title: title.trim() || 'Birthday Memory',
        quote:
          quote.trim() ||
          `Happy birthday, ${resolvedRecipient}! Keeping this moment from Table No. 27.`,
        sender: sender.trim() || resolvedOwner,
        badge: initialPayload?.badge || 'STORY EDITION',
        stickerEmoji,
        signatureDataUrl: initialPayload?.signatureDataUrl,
        dateLabel: initialPayload?.dateLabel,
        recipientName: resolvedRecipient,
      });
      setPreviewPng(png);
    } catch {
      setStatusMsg('Could not render Story image preview.');
    } finally {
      setBusy(false);
    }
  }, [
    open,
    style,
    title,
    quote,
    sender,
    stickerEmoji,
    initialPayload?.badge,
    initialPayload?.signatureDataUrl,
    initialPayload?.dateLabel,
    resolvedRecipient,
    resolvedOwner,
  ]);

  useEffect(() => {
    if (open) {
      regeneratePreview();
    }
  }, [open, regeneratePreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadPng = () => {
    if (!previewPng) return;
    soundEngine.playUnlockChime();
    const link = document.createElement('a');
    link.href = previewPng;
    link.download = `table-for-you-story-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusMsg('Saved 1080×1920 PNG — ready to post to Instagram Story / Reel!');
  };

  const handleNativeShare = async () => {
    if (!previewPng) return;
    soundEngine.playPaperTap();
    try {
      const res = await fetch(previewPng);
      const blob = await res.blob();
      const file = new File([blob], 'table-for-you-birthday-story.png', {
        type: 'image/png',
      });

      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: `Table for You · ${title}`,
          text: `${quote} — ${resolvedRecipient}'s Birthday Keepsake`,
        });
        setStatusMsg('Opened device Share Sheet!');
        return;
      }
    } catch {
      // Fall back to direct download + caption copy
    }

    handleDownloadPng();
    try {
      await navigator.clipboard?.writeText(`${title}: “${quote}” — Table for You`);
      setStatusMsg('Story PNG downloaded & caption copied for Instagram!');
    } catch {
      setStatusMsg('Story PNG downloaded — ready for your Instagram Story!');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Birthday Memory to Instagram Story or Reel"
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
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
              9:16 Story &amp; Reel Memory Studio
            </span>
            <h2 className="font-hand font-bold text-3xl sm:text-4xl leading-none mt-0.5">
              Share to Instagram Story
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onClose();
            }}
            aria-label="Close Share to Story modal"
            className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
          >
            ✕ Close
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Controls */}
          <div className="md:col-span-7 space-y-3.5">
            <div>
              <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252] block mb-1.5">
                Card Format
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'birthday' as const, label: 'Birthday Card' },
                  { id: 'tg-quote' as const, label: 'TG Chat Quote' },
                  { id: 'reel-cover' as const, label: 'Reel Cover' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setStyle(opt.id);
                    }}
                    className={`border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase py-2 px-2 cursor-pointer ${
                      style === opt.id
                        ? 'bg-[#facc15] text-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                        : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block font-type text-xs font-bold">
                Header Stamp
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={36}
                  className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
              <label className="block font-type text-xs font-bold">
                Signed By
                <input
                  type="text"
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  maxLength={28}
                  className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
            </div>

            <label className="block font-type text-xs font-bold">
              Memory Quote on Card
              <textarea
                rows={3}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                maxLength={280}
                className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-hand font-bold text-2xl leading-snug"
              />
            </label>

            <div>
              <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252] block mb-1.5">
                Corner Keepsake Stamp
              </span>
              <div className="flex flex-wrap gap-2">
                {['🌻', '🎂', '⚖️', '☕', '🚘', '❤️'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setStickerEmoji(em);
                    }}
                    className={`w-10 h-10 text-xl border-2 border-[#0a0a0a] cursor-pointer ${
                      stickerEmoji === em ? 'bg-[#facc15]' : 'bg-white'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy || !previewPng}
                onClick={handleDownloadPng}
                className="flex-1 bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-3 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
              >
                ⬇ Save Story PNG (1080×1920)
              </button>
              <button
                type="button"
                disabled={busy || !previewPng}
                onClick={handleNativeShare}
                className="flex-1 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-3 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
              >
                ↗ Share to Instagram / Apps
              </button>
            </div>

            {statusMsg && (
              <p className="font-type text-xs font-bold text-[#047857] bg-[#ecfdf5] border border-[#047857] px-3 py-2">
                ✓ {statusMsg}
              </p>
            )}
          </div>

          {/* Right: 9:16 Live Story Card Preview */}
          <div className="md:col-span-5 flex flex-col items-center">
            <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] mb-2">
              9:16 Instagram Story / Reel Preview
            </span>
            <div className="w-full max-w-[230px] aspect-[9/16] bg-[#0a0a0a] border-[3px] border-[#0a0a0a] shadow-[4px_5px_0_rgba(0,0,0,0.3)] overflow-hidden flex items-center justify-center">
              {previewPng ? (
                <img
                  src={previewPng}
                  alt="Shareable Instagram Story Birthday Card preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-type text-xs text-white/70">
                  Rendering card...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
