import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, RotateCcw, Sparkles } from 'lucide-react';

interface QrInviteCardBoxProps {
  onShowBanner: (msg: string) => void;
}

function getCleanCurrentWebsiteUrl(): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.delete('admin');
  return url.toString();
}

export const QrInviteCardBox: React.FC<QrInviteCardBoxProps> = ({ onShowBanner }) => {
  const [qrUrl, setQrUrl] = useState<string>(() => getCleanCurrentWebsiteUrl());
  const [cardSubtitle, setCardSubtitle] = useState(
    'Scan to Open Your 12-Day Birthday Road'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isDevPreviewUrl = qrUrl.includes('ais-dev-');

  useEffect(() => {
    let active = true;
    const trimmed = qrUrl.trim();
    if (!trimmed) {
      setQrDataUrl('');
      return;
    }
    setGenerating(true);
    QRCode.toDataURL(trimmed, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0a0a0a',
        light: '#fffefa',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      })
      .finally(() => {
        if (active) setGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [qrUrl]);

  const handleResetToCurrentUrl = () => {
    const current = getCleanCurrentWebsiteUrl();
    setQrUrl(current);
    onShowBanner('Reset QR code to current website URL.');
  };

  const handleUsePublicPreUrl = () => {
    const converted = qrUrl.replace('ais-dev-', 'ais-pre-');
    setQrUrl(converted);
    onShowBanner('Switched QR link to the public shared (ais-pre) URL.');
  };

  const handleCopyQrUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl.trim());
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
      onShowBanner('Copied QR link to clipboard.');
    } catch {
      onShowBanner('Copy failed — select and copy the URL manually.');
    }
  };

  const handleDownloadQrOnly = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'table-no-27-qr-code.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowBanner('Downloaded QR code PNG.');
  };

  const handleDownloadInviteCard = async () => {
    const trimmed = qrUrl.trim();
    if (!trimmed) return;
    try {
      const highResQr = await QRCode.toDataURL(trimmed, {
        width: 520,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#0a0a0a',
          light: '#fffefa',
        },
      });

      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 1040;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cream vintage paper background
      ctx.fillStyle = '#fffefa';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Soft warm outer border & inner hairline frame
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

      ctx.strokeStyle = '#d7cab7';
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

      // Subtle crimson corner accents
      ctx.fillStyle = '#dc2626';
      for (const [cx, cy] of [
        [56, 56],
        [canvas.width - 56, 56],
        [56, canvas.height - 56],
        [canvas.width - 56, canvas.height - 56],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Eyebrow label
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('BIRTHDAY INVITATION · DEC 12', canvas.width / 2, 118);

      // Main title
      ctx.fillStyle = '#0a0a0a';
      ctx.font = 'italic bold 58px Georgia, serif';
      ctx.fillText('Table No. 27', canvas.width / 2, 188);

      // Subtitle (wrap cleanly into up to 2 lines)
      const subText = (
        cardSubtitle || 'Scan to Open Your 12-Day Birthday Road'
      ).trim();
      ctx.fillStyle = '#525252';
      ctx.font = '24px Georgia, serif';
      const words = subText.split(/\s+/);
      const lines: string[] = [];
      let currentLine = '';
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (ctx.measureText(testLine).width > 600 && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);
      const visibleLines = lines.slice(0, 2);
      visibleLines.forEach((line, idx) => {
        ctx.fillText(line, canvas.width / 2, 240 + idx * 34);
      });

      // QR image box
      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error('QR load failed'));
        qrImg.src = highResQr;
      });

      const qrSize = 460;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 328;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 3;
      ctx.strokeRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Bottom scan prompt
      ctx.fillStyle = '#262626';
      ctx.font = 'italic 22px Georgia, serif';
      ctx.fillText(
        'Point your phone camera here to enter the surprise',
        canvas.width / 2,
        878
      );

      ctx.fillStyle = '#737373';
      ctx.font = '15px monospace';
      const shortUrl = trimmed.length > 62 ? `${trimmed.slice(0, 59)}...` : trimmed;
      ctx.fillText(shortUrl, canvas.width / 2, 934);

      const cardDataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = cardDataUrl;
      link.download = 'table-no-27-birthday-invite-card.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onShowBanner('Downloaded printable Birthday Invite Card PNG with QR code!');
    } catch {
      onShowBanner('Could not render invite card image. Please try Download QR Only.');
    }
  };

  return (
    <div className="border-2 border-[#0a0a0a] bg-[#fffefa] p-4 space-y-3 shadow-[3px_3px_0_#0a0a0a]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 border-2 border-[#0a0a0a] bg-[#facc15] text-[#0a0a0a] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
              Guest Link Sharing · Instant Scan
            </span>
            <h4 className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] m-0">
              QR Code &amp; Printable Invite Card
            </h4>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetToCurrentUrl}
            className="px-2.5 py-1.5 border border-[#0a0a0a] bg-[#f5f3ed] hover:bg-[#fefce8] text-[#0a0a0a] font-type text-[10px] font-bold uppercase cursor-pointer inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Current URL
          </button>
          {isDevPreviewUrl && (
            <button
              type="button"
              onClick={handleUsePublicPreUrl}
              className="px-2.5 py-1.5 border-2 border-[#0a0a0a] bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] font-type text-[10px] font-bold uppercase cursor-pointer"
            >
              Use Public ais-pre Link
            </button>
          )}
        </div>
      </div>

      {isDevPreviewUrl && (
        <div className="border border-[#0a0a0a] bg-[#fefce8] px-3 py-2 font-type text-[11px] text-[#0a0a0a]">
          You are viewing the private dev link (<code>ais-dev-</code>). Click{' '}
          <strong>Use Public ais-pre Link</strong> or paste your Share App URL so your guest’s phone opens the public site directly.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[190px_1fr] gap-4 items-center">
        <div className="mx-auto w-[190px] border-2 border-[#0a0a0a] bg-white p-3 flex flex-col items-center justify-center shadow-[3px_3px_0_rgba(0,0,0,0.2)]">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR code for current website URL"
              className="w-[156px] h-[156px] object-contain"
            />
          ) : (
            <div className="w-[156px] h-[156px] flex items-center justify-center font-type text-[11px] text-[#525252] text-center">
              {generating ? 'Generating QR...' : 'Enter a valid URL'}
            </div>
          )}
          <span className="mt-2 font-hand font-bold text-lg leading-none text-[#0a0a0a]">
            Table No. 27
          </span>
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="block font-type text-xs font-bold text-[#0a0a0a] mb-1">
              Website URL Encoded in QR Code
            </label>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={qrUrl}
                onChange={(e) => setQrUrl(e.target.value)}
                placeholder="https://ais-pre-..."
                className="flex-1 px-2.5 py-2 border-2 border-[#0a0a0a] bg-white font-type text-xs text-[#0a0a0a] focus:outline-2 focus:outline-[#dc2626]"
              />
              <button
                type="button"
                onClick={handleCopyQrUrl}
                className="px-3 py-2 border-2 border-[#0a0a0a] bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] font-type text-xs font-bold uppercase cursor-pointer inline-flex items-center gap-1"
              >
                {copiedUrl ? (
                  <Check className="w-3.5 h-3.5 text-[#166534]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedUrl ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div>
            <label className="block font-type text-xs font-bold text-[#0a0a0a] mb-1">
              Invite Card Subtitle
            </label>
            <input
              type="text"
              value={cardSubtitle}
              onChange={(e) => setCardSubtitle(e.target.value)}
              maxLength={80}
              className="w-full px-2.5 py-2 border-2 border-[#0a0a0a] bg-white font-type text-xs text-[#0a0a0a] focus:outline-2 focus:outline-[#dc2626]"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownloadInviteCard}
              className="px-3.5 py-2 border-2 border-[#0a0a0a] bg-[#dc2626] hover:bg-[#b91c1c] text-white font-ui font-extrabold text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
              Download Invite Card (PNG)
            </button>
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownloadQrOnly}
              className="px-3.5 py-2 border-2 border-[#0a0a0a] bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download QR Code (PNG)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
