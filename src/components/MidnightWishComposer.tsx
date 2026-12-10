import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';

const MIDNIGHT_WISH_SENT_KEY = 'tfy-midnight-wish-sent-v1';

interface MidnightWishRecord {
  sent: boolean;
  sentAt: number;
  resetVersion: number;
}

function loadWishSentForVersion(resetVersion: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(MIDNIGHT_WISH_SENT_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<MidnightWishRecord>;
    return Boolean(
      parsed &&
        parsed.sent === true &&
        parsed.resetVersion === resetVersion
    );
  } catch {
    return false;
  }
}

function markWishSent(resetVersion: number): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: MidnightWishRecord = {
      sent: true,
      sentAt: Date.now(),
      resetVersion,
    };
    window.localStorage.setItem(MIDNIGHT_WISH_SENT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage error
  }
}

interface MidnightWishComposerProps {
  resetVersion?: number;
}

export function MidnightWishComposer({
  resetVersion = 1,
}: MidnightWishComposerProps) {
  const [wishText, setWishText] = useState('');
  const [alreadySent, setAlreadySent] = useState<boolean>(() =>
    loadWishSentForVersion(resetVersion)
  );
  const [driftingWish, setDriftingWish] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setAlreadySent(loadWishSentForVersion(resetVersion));
  }, [resetVersion]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleReleaseWish = (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadySent || driftingWish) return;
    const trimmed = wishText.trim();
    if (!trimmed) return;

    soundEngine.playCelestialChime();
    markWishSent(resetVersion);
    setAlreadySent(true);
    setDriftingWish(trimmed);
    setWishText('');

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setDriftingWish(null);
      timerRef.current = null;
    }, 4500);
  };

  return (
    <>
      <div className="mt-4 bg-[#07080d] text-[#fefce8] border-[3px] border-[#facc15] p-5 sm:p-6 shadow-[4px_6px_0_rgba(0,0,0,0.85)] relative overflow-hidden">
        {/* Decorative midnight starlight corner markers */}
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-3.5 font-type text-xs text-[#facc15]/80 select-none"
        >
          ✧ ✦ ✧
        </span>

        {!alreadySent ? (
          <form onSubmit={handleReleaseWish} className="space-y-3">
            <div>
              <span className="block font-type text-[10px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
                Midnight Wish · Hour 0 Ritual (One Secret Wish Only)
              </span>
              <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-white mt-1 m-0">
                Whisper one secret wish into the midnight sky
              </h3>
              <p className="font-type text-[11px] text-white/80 mt-1.5 mb-0 leading-relaxed">
                This wish is kept strictly between you and the night stars—never stored or shown in any ledger. Once released, it drifts upward out of sight.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="midnight-wish-input"
                  className="sr-only"
                >
                  Write your single secret midnight wish
                </label>
                <input
                  id="midnight-wish-input"
                  type="text"
                  maxLength={140}
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  placeholder="Write your secret birthday wish..."
                  required
                  className="w-full bg-[#11131d] text-[#fef9c3] placeholder:text-white/45 border-2 border-[#facc15]/80 focus:border-[#facc15] px-3.5 py-2.5 font-hand font-bold text-2xl outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!wishText.trim()}
                className="bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-[0.14em] px-5 py-3 cursor-pointer shrink-0 shadow-[2px_3px_0_#991b1b] min-h-[46px]"
              >
                ✦ Release Wish →
              </button>
            </div>

            <div className="flex items-center justify-between font-type text-[10px] text-white/65">
              <span>One-time Hour 0 wish · Drift animation</span>
              <span className="tabular-nums">{wishText.length}/140</span>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div>
              <span className="block font-type text-[10px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
                Midnight Wish Released
              </span>
              <p className="font-hand font-bold text-2xl sm:text-3xl leading-snug text-[#fef9c3] mt-1 mb-0">
                ✦ Your single secret wish has drifted up into the midnight stars.
              </p>
            </div>
            <span className="border border-[#facc15]/60 bg-[#11131d] px-3 py-1.5 font-type text-[10px] font-bold uppercase tracking-widest text-[#facc15]">
              Kept Secret
            </span>
          </div>
        )}
      </div>

      {/* Full-viewport drifting wish paper slip animation */}
      {driftingWish && (
        <div
          aria-live="polite"
          className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
        >
          <div className="anim-midnight-wish-drift absolute left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md bg-[#0a0a0a]/95 text-[#fef9c3] border-2 border-[#facc15] px-6 py-4 shadow-[0_0_28px_rgba(250,204,21,0.55)] text-center">
            <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.24em] text-[#facc15] mb-1">
              ✧ Secret Midnight Wish ✧
            </span>
            <p className="font-hand font-bold text-2xl sm:text-3xl leading-snug text-[#fef9c3] m-0">
              “{driftingWish}”
            </p>
          </div>
        </div>
      )}
    </>
  );
}
