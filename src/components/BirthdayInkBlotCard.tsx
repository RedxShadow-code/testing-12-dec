import React, { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { soundEngine } from '../lib/sound';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { VintageDateStamp } from './PaperMotifs';
import { type StoryShareInput } from './SecretTelegramToast';

interface BirthdayInkBlotCardProps {
  onEnterFilm: () => void;
  onShareToStory?: (payload: StoryShareInput) => void;
}

export function BirthdayInkBlotCard({
  onEnterFilm,
  onShareToStory,
}: BirthdayInkBlotCardProps) {
  const [sealed, setSealed] = useState(false);
  const [blotOpen, setBlotOpen] = useState(false);
  const [blotCoords, setBlotCoords] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const noteZoneRef = useRef<HTMLDivElement | null>(null);
  const hasPlayedRevealSoundRef = useRef(false);
  const cancelTypewriterRef = useRef<(() => void) | null>(null);

  // Trigger typewriter burst when the birthday announcement card first appears
  useEffect(() => {
    const cancel = soundEngine.playTypewriterBurst(12);
    return () => {
      cancel();
      cancelTypewriterRef.current?.();
    };
  }, []);

  const triggerRevealSound = () => {
    if (hasPlayedRevealSoundRef.current) return;
    hasPlayedRevealSoundRef.current = true;
    soundEngine.playTelegramTicker();
    cancelTypewriterRef.current?.();
    cancelTypewriterRef.current = soundEngine.playTypewriterBurst(16);
  };

  const updatePointerCoords = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = noteZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
    setBlotCoords({ x, y });
  };

  const handleHoverStart = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointerCoords(e);
    setBlotOpen(true);
    triggerRevealSound();
  };

  const handleToggleTap = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointerCoords(e);
    setBlotOpen((prev) => {
      const next = !prev;
      if (next) {
        triggerRevealSound();
      } else {
        soundEngine.playPaperTap();
      }
      return next;
    });
  };

  return (
    <div className="max-w-[900px] mx-auto px-5 pt-10 relative z-20">
      <div className="paper-card relative bg-[#facc15] text-[#0a0a0a] p-4 sm:p-6 border-2 border-[#0a0a0a] overflow-visible">
        {/* Vintage rubber ink Date Stamp pinned to the corner */}
        <div className="absolute -top-4 -right-2 sm:-right-4 z-30 anim-stamp-slam">
          <VintageDateStamp label="TODAY'S EDITION" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 pr-16 sm:pr-24">
            <MoltenWaxSeal
              text={sealed ? '✓' : '27'}
              subText={sealed ? 'SEALED' : undefined}
              size="md"
              variant="crimson"
              pouring
              onClick={() => {
                soundEngine.playUnlockChime();
                setSealed(true);
                cancelTypewriterRef.current?.();
                cancelTypewriterRef.current = soundEngine.playTypewriterBurst(9);
              }}
              title="Press wax seal"
              ariaLabel="Press birthday wax seal"
              className="shrink-0"
            />
            <div>
              <span className="font-type text-[11px] uppercase tracking-[0.16em] text-[#991b1b] font-bold">
                {sealed
                  ? 'Sealed for today · Table No. 27'
                  : 'Today is the day'}
              </span>
              <p className="font-hand font-bold text-3xl sm:text-4xl leading-none mt-0.5">
                Happy birthday, {CONFIG.NAME}! Your table is ready.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEnterFilm}
            className="bg-[#dc2626] text-white font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-3 border-2 border-[#0a0a0a] cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
          >
            Open your birthday surprise →
          </button>
        </div>

        {/* Reveal-on-Hover Virtual Ink Blot Note Pocket */}
        <div
          ref={noteZoneRef}
          role="button"
          tabIndex={0}
          aria-expanded={blotOpen}
          aria-label="Hover or tap to spread the ink blot and uncover the hidden birthday note"
          onPointerEnter={handleHoverStart}
          onPointerMove={(e) => {
            if (blotOpen) updatePointerCoords(e);
          }}
          onPointerLeave={() => setBlotOpen(false)}
          onClick={(e) => {
            // Allow keyboard/touch tap toggle
            if (e.detail === 0) {
              setBlotOpen((v) => !v);
              triggerRevealSound();
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') {
              handleToggleTap(e);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setBlotOpen((v) => {
                const next = !v;
                if (next) triggerRevealSound();
                return next;
              });
            }
          }}
          className="relative mt-4 border-2 border-[#0a0a0a] bg-[#0a0a0a] text-[#fffefa] overflow-hidden cursor-pointer select-none min-h-[118px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#dc2626]"
        >
          {/* Base Resting Layer: Ink-stained dark parchment prompt with Molten Wax Seal */}
          <div className="relative z-10 px-5 py-4 text-center flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <MoltenWaxSeal
              text="NOTE"
              locked={!blotOpen}
              size="sm"
              variant="crimson"
              pouring={!blotOpen}
              className="shrink-0"
            />
            <div className="flex flex-col items-center sm:items-start text-center sm:text-left gap-1">
              <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#fde047] font-bold">
                Sealed Birthday Postscript · Wax &amp; Ink Blot
              </span>
              <p className="font-hand font-bold text-2xl sm:text-[1.65rem] text-[#fffefa] leading-tight">
                Hover across this slip to break the seal &amp; uncover hidden birthday notes
              </p>
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-white">
                (or tap on touch screens)
              </span>
            </div>
          </div>

          {/* Spreading Virtual Ink Blot Layer revealing crisp handwritten notes on ruled parchment */}
          <div
            aria-hidden={!blotOpen}
            className="ruled-paper absolute inset-0 z-20 px-5 py-4 pl-10 flex flex-col justify-center text-left transition-[clip-path] duration-700 ease-out"
            style={{
              clipPath: blotOpen
                ? `circle(145% at ${blotCoords.x}% ${blotCoords.y}%)`
                : `circle(14px at ${blotCoords.x}% ${blotCoords.y}%)`,
              opacity: blotOpen ? 1 : 0,
            }}
          >
            {/* Red notebook margin line */}
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-6 w-[2px] bg-[#f2a1a1]"
            />
            {/* Organic ink splatters along the reveal margin */}
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className="absolute right-2 bottom-1 w-20 h-20 opacity-15 pointer-events-none"
            >
              <path
                d="M58 20 C72 16, 86 28, 84 44 C98 48, 102 68, 88 78 C92 92, 74 104, 60 94 C44 106, 26 92, 32 76 C16 68, 18 44, 34 40 C30 24, 46 16, 58 20 Z"
                fill="#0a0a0a"
              />
              <circle cx="96" cy="24" r="5" fill="#dc2626" />
              <circle cx="18" cy="88" r="4" fill="#0a0a0a" />
            </svg>

            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626]">
              Uncovered Handwritten Note · For {CONFIG.NAME}
            </span>
            <p className="font-hand font-bold text-2xl sm:text-[1.75rem] leading-[1.18] text-[#0a0a0a] mt-1">
              Every midnight drive, shared snack, and stubborn smile led straight to your birthday table. Keep winning every room you walk into — {CONFIG.OWNER_NAME}
            </p>
            {onShareToStory && (
              <div className="mt-2">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playPaperTap();
                    onShareToStory({
                      title: `Today is the day · Table No. 27`,
                      quote: `Every midnight drive, shared snack, and stubborn smile led straight to your birthday table. Happy birthday, ${CONFIG.NAME}!`,
                      sender: CONFIG.OWNER_NAME,
                      badge: 'BIRTHDAY INK BLOT',
                    });
                  }}
                  className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1 cursor-pointer"
                >
                  ↗ Share to Story
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
