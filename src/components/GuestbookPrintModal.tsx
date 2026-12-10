import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import { CONFIG } from '../config';
import {
  computeGuestbookReadTimeSummary,
  getInkNameByHex,
  type GuestbookNote,
} from '../lib/guestbook';
import type { GuestbookPrintOrder } from '../lib/guestbookPdf';
import { soundEngine } from '../lib/sound';

interface GuestbookPrintModalProps {
  open: boolean;
  onClose: () => void;
  notes: GuestbookNote[];
  onBanner?: (msg: string) => void;
}

export function GuestbookPrintModal({
  open,
  onClose,
  notes,
  onBanner,
}: GuestbookPrintModalProps) {
  const [sortOrder, setSortOrder] = useState<GuestbookPrintOrder>('newest');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { orderedNotes, ledgerNumberMap } = useMemo(() => {
    const newestFirst = [...notes].sort((a, b) => b.createdAt - a.createdAt);
    const numMap = new Map<string, number>();
    newestFirst.forEach((n, idx) => {
      numMap.set(n.id, newestFirst.length - idx);
    });
    return {
      orderedNotes:
        sortOrder === 'oldest' ? [...newestFirst].reverse() : newestFirst,
      ledgerNumberMap: numMap,
    };
  }, [notes, sortOrder]);

  const readSummary = useMemo(
    () => computeGuestbookReadTimeSummary(orderedNotes, false),
    [orderedNotes]
  );

  if (!open || typeof document === 'undefined') return null;

  const printedDate = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    soundEngine.playPaperTap();
    setDownloadingPdf(true);
    try {
      const { downloadGuestbookPdf } = await import('../lib/guestbookPdf');
      await downloadGuestbookPdf(notes, sortOrder);
      soundEngine.playUnlockChime();
      onBanner?.('Downloaded printer-friendly Guestbook PDF archive.');
    } catch {
      onBanner?.('Could not generate PDF file — try Browser Print instead.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleBrowserPrint = () => {
    soundEngine.playPaperTap();
    window.print();
  };

  return createPortal(
    <div
      id="guestbook-print-portal"
      role="dialog"
      aria-modal="true"
      aria-label="Printer-Friendly Guestbook PDF Layout"
      className="fixed inset-0 z-[120] bg-black/85 overflow-y-auto p-3 sm:p-6 flex flex-col items-center"
    >
      {/* Non-printing Toolbar */}
      <div className="print-no-print w-full max-w-[820px] bg-[#0a0a0a] border-2 border-[#facc15] text-[#fffefa] px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3 shadow-[4px_5px_0_rgba(0,0,0,0.8)]">
        <div className="min-w-0">
          <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
            Printer-Friendly Guestbook Layout · A4 Ready
          </span>
          <p className="font-hand font-bold text-2xl leading-none text-white mt-0.5 m-0">
            Table No. 27 Archival Ledger ({orderedNotes.length}{' '}
            {orderedNotes.length === 1 ? 'Note' : 'Notes'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 bg-[#171717] border border-white/25 px-2.5 py-1.5 font-type text-[10px] font-bold uppercase text-[#fef9c3]">
            <span>Order</span>
            <select
              value={sortOrder}
              onChange={(e) => {
                soundEngine.playPaperTap();
                setSortOrder(e.target.value as GuestbookPrintOrder);
              }}
              aria-label="Print order"
              className="bg-transparent text-white font-bold uppercase cursor-pointer focus:outline-none"
            >
              <option value="newest" className="text-[#0a0a0a]">
                Newest First
              </option>
              <option value="oldest" className="text-[#0a0a0a]">
                Chronological
              </option>
            </select>
          </label>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 cursor-pointer disabled:opacity-50 min-h-[40px] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingPdf ? 'Generating PDF…' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleBrowserPrint}
            className="inline-flex items-center gap-1.5 bg-[#fffefa] hover:bg-[#fefce8] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 cursor-pointer min-h-[40px] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Sheet</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="inline-flex items-center gap-1 bg-transparent hover:bg-white/10 text-white border border-white/35 font-type text-[10px] font-bold uppercase px-2.5 py-2 cursor-pointer min-h-[40px]"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Printable Clean White Ink-Blot Ledger Sheet */}
      <article className="guestbook-print-sheet w-full max-w-[820px] bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] shadow-[6px_8px_0_rgba(0,0,0,0.65)] p-6 sm:p-10 mb-8">
        {/* Archival Masthead */}
        <header className="relative pb-4 mb-6 border-b-2 border-[#0a0a0a]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="block font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#991b1b]">
                Table No. 27 · Visitor Ledger Archive
              </span>
              <h1 className="font-hand font-bold text-4xl sm:text-5xl leading-none text-[#0a0a0a] mt-1 mb-0">
                Birthday Guestbook · {CONFIG.NAME}
              </h1>
              <p className="font-type text-[11px] text-[#525252] mt-2 mb-0 tabular-nums">
                {orderedNotes.length} Signed{' '}
                {orderedNotes.length === 1 ? 'Note' : 'Notes'} · Printed{' '}
                {printedDate} · Read Time {readSummary.totalFormatted}
              </p>
            </div>

            {/* Preserved Organic Ink-Blot Emblem */}
            <svg
              viewBox="0 0 44 44"
              aria-hidden="true"
              className="w-12 h-12 shrink-0"
            >
              <path
                d="M22 6 C26 6, 28.8 9.2, 31 10.6 C34 12.5, 37.5 14.2, 36.7 19 C36 22.8, 38.8 25.8, 36.2 29.4 C33.6 33, 30 35.8, 25.5 35.6 C21.2 35.4, 18.4 37.8, 14.4 35.4 C10.4 33, 8 29.8, 8.6 24.8 C9 20.5, 6.6 17, 9.8 13.6 C12.8 10.4, 17 6, 22 6 Z"
                fill="#1e1b4b"
              />
              <circle cx="36.5" cy="10.2" r="3.4" fill="#991b1b" />
              <circle cx="8" cy="34" r="2.2" fill="#1e1b4b" />
              <path
                d="M17 19 Q22 14 27 19"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.7"
              />
            </svg>
          </div>
          <div className="h-[2px] bg-[#991b1b] mt-3 -mb-[19px]" />
        </header>

        {orderedNotes.length === 0 ? (
          <div className="border border-dashed border-[#0a0a0a]/40 p-10 text-center bg-[#fafaf9]">
            <p className="font-hand font-bold text-2xl text-[#525252] m-0">
              No handwritten guestbook cards have been signed yet.
            </p>
            <p className="font-type text-xs text-[#737373] mt-1 mb-0">
              Once visitors sign the ledger on the main website, every card will appear here ready for PDF export or printing.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orderedNotes.map((item) => {
              const ledgerNumber = ledgerNumberMap.get(item.id) ?? 1;
              const inkHex = item.inkColor || '#0a0a0a';
              const inkName = getInkNameByHex(inkHex);
              const createdLabel = new Date(item.createdAt).toLocaleString(
                'en-GB',
                {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }
              );

              return (
                <section
                  key={item.id}
                  className="guestbook-print-card relative border border-[#0a0a0a] bg-white p-4 sm:p-5"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(180deg, transparent 0 27px, rgba(203, 213, 225, 0.45) 27px 28px)',
                  }}
                >
                  {/* Subtle Ink-Blot Corner Stamp matching Guestbook aesthetic */}
                  <svg
                    viewBox="0 0 28 28"
                    aria-hidden="true"
                    className="w-6 h-6 absolute top-3 right-3 pointer-events-none"
                  >
                    <path
                      d="M14 4 C16.5 4, 18.2 5.9, 19.6 6.8 C21.4 8, 23.6 9.1, 23.1 12.1 C22.7 14.5, 24.4 16.4, 22.8 18.7 C21.2 21, 19 22.8, 16.2 22.7 C13.5 22.6, 11.7 24.1, 9.2 22.6 C6.7 21.1, 5.2 19, 5.5 15.8 C5.8 13.1, 4.2 10.8, 6.2 8.7 C8.1 6.7, 10.8 4, 14 4 Z"
                      fill={inkHex}
                    />
                    <circle cx="23.5" cy="6.5" r="2.1" fill="#991b1b" />
                    <circle cx="5.2" cy="21.5" r="1.4" fill={inkHex} />
                  </svg>

                  {/* Entry Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-[#0a0a0a]/20 pr-8">
                    <div className="flex flex-wrap items-center gap-2 font-type text-[10px]">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full border border-[#0a0a0a] inline-block"
                        style={{ backgroundColor: inkHex }}
                      />
                      <span className="font-bold uppercase tracking-[0.14em] text-[#991b1b] tabular-nums">
                        Ledger #{ledgerNumber}
                      </span>
                      <span className="text-[#737373]">· {inkName}</span>
                    </div>
                    <span className="font-type text-[10px] text-[#525252] tabular-nums">
                      {createdLabel}
                    </span>
                  </div>

                  {/* Signature Frame */}
                  {item.signatureDataUrl?.trim() && (
                    <div className="bg-[#fafaf9] border border-[#0a0a0a]/20 p-2.5 mb-3 h-24 flex items-center justify-center">
                      <img
                        src={item.signatureDataUrl.trim()}
                        alt={`Handwritten signature by ${item.author}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )}

                  {/* Full Note Text */}
                  {item.note?.trim() ? (
                    <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a] m-0 whitespace-pre-wrap">
                      “{item.note.trim()}”
                    </p>
                  ) : (
                    <p className="font-type text-[11px] italic text-[#737373] m-0">
                      (Handwritten signature card — no typed message)
                    </p>
                  )}

                  {/* Author & Archive Footer */}
                  <div className="mt-3 pt-2 border-t border-dashed border-[#0a0a0a]/25 flex flex-wrap items-center justify-between gap-2 font-type text-[11px]">
                    <span className="font-bold text-[#0a0a0a]">
                      Signed by {item.author || 'A Friend at Table 27'}
                    </span>
                    <span className="text-[9.5px] uppercase tracking-wider text-[#525252]">
                      {item.seenByHost
                        ? 'Archived · Seen by Host'
                        : 'Archived · Signed Note'}
                    </span>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <footer className="mt-6 pt-3 border-t border-[#0a0a0a]/25 flex flex-wrap items-center justify-between gap-2 font-type text-[9.5px] text-[#737373]">
          <span>
            Table No. 27 · Preserved Birthday Guestbook ({CONFIG.NAME})
          </span>
          <span>Printed from Host Vintage Mailbox</span>
        </footer>
      </article>
    </div>,
    document.body
  );
}
