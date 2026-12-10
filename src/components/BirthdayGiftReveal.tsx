import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCountdownUnit,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import type { GiftUnwrapStage } from './BirthdayGiftBox3D';
import type { StoryShareInput } from './SecretTelegramToast';

const BirthdayGiftBox3D = lazy(() =>
  import('./BirthdayGiftBox3D').then((m) => ({
    default: m.BirthdayGiftBox3D,
  }))
);

interface BirthdayGiftRevealProps {
  birthdayArrived: boolean;
  daysLeft: number;
  countdownMode?: CountdownMode;
  confettiIntensity?: number;
  onShareToStory?: (payload: StoryShareInput) => void;
}

const GIFT_OPENED_STORAGE_KEY = 'tfy-birthday-gift-opened-v1';

function loadGiftOpenedState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GIFT_OPENED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function BirthdayGiftReveal({
  birthdayArrived,
  daysLeft,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  confettiIntensity = 24,
  onShareToStory,
}: BirthdayGiftRevealProps) {
  const { ref: sectionRef, entered } = useSceneReveal<HTMLElement>(0.08);
  const [opened, setOpened] = useState<boolean>(() => loadGiftOpenedState());
  const [stage, setStage] = useState<GiftUnwrapStage>(() =>
    loadGiftOpenedState() ? 'lid-open' : 'wrapped'
  );
  const [liftPct, setLiftPct] = useState<number>(() =>
    loadGiftOpenedState() ? 100 : 0
  );
  const [burstKey, setBurstKey] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const personalizedParagraphs = CONFIG.FINAL_MESSAGE.map((line) => {
    if (line.includes('[Placeholder:')) {
      return `Happy Birthday! Thank you for bringing such rare honesty, sharp wit, and warmth to every table you sit at — may this next chapter feel as bright as your best drives.`;
    }
    return line;
  });

  const handleUntieRibbon = () => {
    if (stage !== 'wrapped') return;
    soundEngine.playPaperTap();
    setStage('ribbon-untied');
  };

  const handleCompleteLidOpen = () => {
    if (stage === 'lid-open' && opened) return;
    soundEngine.playUnlockChime();
    soundEngine.playGrandfatherClockChime();
    setStage('lid-open');
    setLiftPct(100);
    setBurstKey((k) => k + 1);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setOpened(true);
      try {
        window.localStorage.setItem(GIFT_OPENED_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }, 680);
  };

  const handleOneClickUnwrap = () => {
    if (stage === 'wrapped') {
      handleUntieRibbon();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        handleCompleteLidOpen();
      }, 420);
      return;
    }
    handleCompleteLidOpen();
  };

  const handleReplayConfetti = () => {
    soundEngine.playUnlockChime();
    setBurstKey((k) => k + 1);
  };

  const handleFoldGift = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    soundEngine.playPaperTap();
    setOpened(false);
    setStage('wrapped');
    setLiftPct(0);
    try {
      window.localStorage.removeItem(GIFT_OPENED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Interactive Birthday Gift Reveal"
      className={`scene-stage ${
        entered ? 'is-entered' : ''
      } relative z-10 max-w-[960px] mx-auto px-5 pb-10`}
    >
      <div className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-5 sm:p-8 relative overflow-hidden">
        <i className="paper-tape" />

        {/* Celebratory Confetti Explosion Layer */}
        {burstKey > 0 && (
          <div
            key={`gift-confetti-${burstKey}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden z-20"
          >
            {Array.from({ length: Math.max(18, confettiIntensity) }, (_, idx) => {
              const palette = ['#dc2626', '#facc15', '#0a0a0a', '#ffffff', '#166534'];
              const angle =
                (idx / Math.max(18, confettiIntensity)) * Math.PI * 2 +
                ((idx % 3) - 1) * 0.14;
              const radius = 90 + ((idx * 43) % 240);
              const ex = Math.round(Math.cos(angle) * radius);
              const ey = Math.round(Math.sin(angle) * radius - 35);
              const er = ((idx * 137) % 720) - 360;
              return (
                <span
                  key={idx}
                  className="anim-confetti-explosion absolute left-1/2 top-1/2 block border border-[#0a0a0a]"
                  style={
                    {
                      width: idx % 3 === 0 ? 11 : 8,
                      height: idx % 2 === 0 ? 14 : 9,
                      backgroundColor: palette[idx % palette.length],
                      '--ex': `${ex}px`,
                      '--ey': `${ey}px`,
                      '--er': `${er}deg`,
                      '--edur': `${1.45 + (idx % 5) * 0.16}s`,
                      '--edel': `${(idx % 6) * 0.03}s`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        )}

        {!opened ? (
          <div className="relative z-10 flex flex-col items-center text-center py-3 sm:py-5">
            {/* Interactive 3D Keepsake Box with Satin Ribbon Untie & Drag-Up Lid Lift */}
            {entered ? (
              <Suspense fallback={<div className="w-[240px] h-[220px]" aria-hidden="true" />}>
                <BirthdayGiftBox3D
                  stage={stage}
                  onUntieRibbon={handleUntieRibbon}
                  onLidOpened={handleCompleteLidOpen}
                  onLiftProgressChange={setLiftPct}
                />
              </Suspense>
            ) : (
              <div className="w-[240px] h-[220px]" aria-hidden="true" />
            )}

            {/* Live Lid-Lift Gauge when untying or lifting */}
            <div className="w-full max-w-[260px] mb-4">
              <div className="flex items-center justify-between font-type text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#525252] mb-1 tabular-nums">
                <span>
                  {stage === 'wrapped'
                    ? 'Step 1 · Satin Ribbon Tied'
                    : stage === 'ribbon-untied'
                    ? 'Step 2 · Pull 3D Lid Upward'
                    : 'Step 3 · Note Emerging'}
                </span>
                <span className="text-[#991b1b]">{liftPct}%</span>
              </div>
              <div className="w-full h-2 bg-[#f5f0e4] border border-[#0a0a0a] overflow-hidden">
                <div
                  className="h-full bg-[#dc2626] transition-[width] duration-150"
                  style={{ width: `${Math.max(stage === 'wrapped' ? 0 : 12, liftPct)}%` }}
                />
              </div>
            </div>

            <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#991b1b]">
              Reserved Keepsake Box · From {CONFIG.OWNER_NAME}
            </span>
            <h3 className="font-hand font-bold text-[clamp(2.2rem,6vw,3.4rem)] leading-tight text-[#0a0a0a] mt-1 m-0">
              A Wrapped Note Waiting on Table 27
            </h3>
            <p className="font-type text-xs sm:text-[13px] text-[#525252] max-w-lg mt-2 mb-5 leading-relaxed">
              {birthdayArrived
                ? 'Your birthday is officially here. Untie the satin bow, drag upward on the 3D lid to lift it open, or click below to unwrap your message.'
                : `Even with ${daysLeft} ${formatCountdownUnit(
                    daysLeft,
                    countdownMode
                  )} still on the countdown, drag upward on the 3D box lid or click below to unwrap your keepsake.`}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {stage === 'wrapped' && (
                <button
                  type="button"
                  onClick={handleUntieRibbon}
                  className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-[2.5px] border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-3.5 cursor-pointer shadow-[3px_4px_0_#0a0a0a] active:translate-y-0.5 transition-transform whitespace-nowrap min-h-[48px]"
                >
                  1. Untie Ribbon Bow
                </button>
              )}
              <button
                type="button"
                onClick={handleOneClickUnwrap}
                disabled={stage === 'lid-open'}
                className="bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-80 text-[#fffefa] border-[2.5px] border-[#0a0a0a] font-ui font-extrabold text-xs sm:text-sm uppercase tracking-wider px-6 py-3.5 cursor-pointer shadow-[3px_4px_0_#0a0a0a] active:translate-y-0.5 transition-transform whitespace-nowrap min-h-[48px]"
              >
                {stage === 'lid-open'
                  ? 'Lifting 3D Lid…'
                  : stage === 'ribbon-untied'
                  ? '2. Lift 3D Lid & Reveal →'
                  : 'Unwrap & Lift Lid →'}
              </button>
            </div>
          </div>
        ) : (
          <div className="relative z-10 anim-treat-pop">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-dashed border-[#0a0a0a]/25">
              <div>
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#166534] block">
                  ✓ 3D Lid Lifted · Personal Keepsake Revealed
                </span>
                <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#0a0a0a] mt-0.5 m-0">
                  For You, With All Warmth
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReplayConfetti}
                  className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer whitespace-nowrap min-h-[38px]"
                >
                  ✦ Replay Confetti
                </button>
                <button
                  type="button"
                  onClick={handleFoldGift}
                  className="bg-[#f5f3ed] hover:bg-[#e7e5e4] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer whitespace-nowrap min-h-[38px]"
                >
                  Wrap Box Back
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#fefce8]/70 border-2 border-dashed border-[#0a0a0a]/25 py-3 px-2">
                {entered ? (
                  <Suspense fallback={<div className="w-[220px] h-[200px]" aria-hidden="true" />}>
                    <BirthdayGiftBox3D
                      stage="lid-open"
                      onUntieRibbon={handleUntieRibbon}
                      onLidOpened={handleCompleteLidOpen}
                    />
                  </Suspense>
                ) : (
                  <div className="w-[220px] h-[200px]" aria-hidden="true" />
                )}
              </div>

              <div className="md:col-span-7 ruled-paper bg-[#fefce8] border-2 border-[#0a0a0a] p-5 sm:p-6 space-y-3 shadow-[3px_4px_0_rgba(0,0,0,0.16)] text-left">
                {personalizedParagraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="font-hand font-bold text-2xl sm:text-[1.7rem] leading-snug text-[#0a0a0a] m-0"
                  >
                    {paragraph}
                  </p>
                ))}

                {CONFIG.INCLUDE_COFFEE_INVITE && (
                  <div className="pt-3 mt-3 border-t border-dashed border-[#0a0a0a]/25 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-type text-xs font-bold text-[#991b1b] m-0">
                        ☕ {CONFIG.COFFEE_INVITE_LINE}
                      </p>
                      <p className="font-type text-[11px] text-[#525252] mt-0.5 mb-0">
                        {CONFIG.NO_PRESSURE_LINE}
                      </p>
                    </div>
                    <span className="font-hand font-bold text-xl text-[#0a0a0a]">
                      — {CONFIG.OWNER_NAME}
                    </span>
                  </div>
                )}

                <p className="font-type text-[11px] text-[#525252] pt-2 m-0">
                  {CONFIG.POST_CREDITS_TEXT}
                </p>
              </div>
            </div>

            {onShareToStory && (
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    onShareToStory({
                      title: 'Table No. 27 · Birthday Gift Note',
                      quote: personalizedParagraphs.join(' '),
                      sender: CONFIG.OWNER_NAME,
                      badge: 'UNWRAPPED GIFT KEEPSAKE',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-4 py-2 cursor-pointer whitespace-nowrap shadow-[2px_3px_0_#0a0a0a]"
                >
                  <span aria-hidden="true">↗</span>
                  <span>Share Keepsake to Story</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
