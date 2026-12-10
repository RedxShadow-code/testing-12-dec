import React, { useId, useMemo, useRef, useState } from 'react';
import {
  computeGuestbookReadTimeSummary,
  type GuestbookNote,
} from '../lib/guestbook';

interface GuestbookReadTimeBadgeProps {
  notes: GuestbookNote[];
  locked?: boolean;
  variant?: 'dark-bar' | 'ledger-inline';
  align?: 'center' | 'left' | 'right';
}

export function GuestbookReadTimeBadge({
  notes,
  locked = false,
  variant = 'ledger-inline',
  align = 'center',
}: GuestbookReadTimeBadgeProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const summary = useMemo(
    () => computeGuestbookReadTimeSummary(notes, locked),
    [notes, locked]
  );

  const cancelScheduledClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleOpen = () => {
    cancelScheduledClose();
    setOpen(true);
  };

  const handleScheduleClose = () => {
    cancelScheduledClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 110);
  };

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2';

  if (locked) {
    return (
      <span className="inline-flex items-center gap-1.5 bg-[#000000]/92 border border-[#facc15]/55 px-3 py-0.5 font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#fef9c3] shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="w-3 h-3 shrink-0 text-[#facc15]"
        >
          <circle
            cx="8"
            cy="8"
            r="6.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M8 4.4 V8.2 L10.6 9.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{summary.shortLabel}</span>
      </span>
    );
  }

  return (
    <div
      className="relative inline-block"
      onMouseEnter={handleOpen}
      onMouseLeave={handleScheduleClose}
      onFocus={handleOpen}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={
          variant === 'dark-bar'
            ? 'inline-flex items-center gap-1.5 bg-[#000000]/92 hover:bg-[#171717] border border-[#facc15]/55 hover:border-[#facc15] px-3 py-0.5 font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#fef9c3] shadow-[0_2px_10px_rgba(0,0,0,0.85)] cursor-help transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15]'
            : 'inline-flex items-center gap-1.5 bg-transparent border-0 border-b border-dotted border-[#facc15]/75 px-0.5 py-0.5 font-type text-[10px] font-bold uppercase tracking-wider text-[#fef08a] hover:text-[#ffffff] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] cursor-help transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15]'
        }
      >
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="w-3 h-3 shrink-0 text-[#facc15]"
        >
          <circle
            cx="8"
            cy="8"
            r="6.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M8 4.4 V8.2 L10.6 9.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="tabular-nums">{summary.shortLabel}</span>
      </button>

      {open && (
        <div
          id={tooltipId}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full mt-2 ${alignClass} z-50 w-[min(90vw,360px)] bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] shadow-[4px_5px_0_#0a0a0a] p-3.5 text-left select-text`}
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-dashed border-[#0a0a0a]/25">
            <div>
              <span className="block font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                Estimated Reading Time
              </span>
              <p className="font-hand font-bold text-xl leading-none text-[#0a0a0a] mt-0.5 m-0">
                {summary.entryCount === 0
                  ? 'Fresh Guestbook Ledger'
                  : `${summary.entryCount} ${
                      summary.entryCount === 1 ? 'Entry' : 'Entries'
                    } · ${summary.totalFormatted} Total`}
              </p>
            </div>
            <span className="font-type text-[9.5px] font-bold tabular-nums text-[#262626] shrink-0">
              {summary.totalWords} words
            </span>
          </div>

          <p className="font-type text-[9px] text-[#525252] mt-1.5 mb-2 leading-snug">
            Estimated at ~180 words/min plus 4s per handwritten signature card.
          </p>

          {summary.entries.length === 0 ? (
            <p className="font-type text-[10px] text-[#525252] border border-dashed border-[#0a0a0a]/25 bg-[#fefce8] p-2.5 m-0">
              No signed entries yet — once guests leave notes, each entry&apos;s individual reading time will appear here.
            </p>
          ) : (
            <ul className="max-h-56 overflow-y-auto divide-y divide-[#0a0a0a]/12 m-0 p-0 list-none pr-0.5">
              {summary.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="py-1.5 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-type text-[10px] font-bold text-[#0a0a0a]">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full border border-[#0a0a0a]/40 shrink-0"
                        style={{ backgroundColor: entry.inkColor }}
                      />
                      <span className="text-[#737373] shrink-0 tabular-nums">
                        #{entry.ledgerNumber}
                      </span>
                      <span className="truncate">{entry.author}</span>
                    </div>
                    <p className="font-type text-[9px] text-[#525252] truncate mt-0.5 mb-0 pl-3.5">
                      {entry.wordCount} {entry.wordCount === 1 ? 'word' : 'words'} · {entry.previewText}
                    </p>
                  </div>
                  <span className="font-type text-[10px] font-bold tabular-nums text-[#991b1b] shrink-0 pt-0.5">
                    {entry.formattedTime}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
