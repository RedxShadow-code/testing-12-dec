import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';
import { getLocalDateKey } from './DailyFortune';

const MORNING_NOTE_STORAGE_KEY = 'tfy_morning_note_v1';

const ENCOURAGING_NOTES = [
  'Good morning — take your coffee slow today; the best chapters rarely hurry.',
  'Small steps down a winding road still carry you straight to the celebration.',
  'Keep a corner of today unscheduled for sunlight, music, and something sweet.',
  'Even an ordinary morning turns into a keepsake when someone writes it down.',
  'You are closer to your birthday than yesterday — breathe easy and enjoy the drive.',
  'Someone saved an extra pastry and the quietest window seat at Table No. 27.',
  'Every great case and every warm story is won with patience and a steady heart.',
  'Leave room today for one small surprise, one laugh, and a second cup of tea.',
  'The road ahead is already lit for you — no need to rush past today’s quiet joy.',
  'May today’s ink dry cleanly, your coffee stay warm, and your worries stay small.',
  'Look up when evening comes — someone hung stars right above your table.',
  'Half the magic of a birthday is the trail of handwritten notes leading up to it.',
];

interface StoredMorningNote {
  dateKey: string;
  text: string;
  editionNo: number;
}

function getTodayMorningNote(): StoredMorningNote {
  const todayKey = getLocalDateKey();
  try {
    const raw = localStorage.getItem(MORNING_NOTE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredMorningNote>;
      if (parsed.dateKey === todayKey && typeof parsed.text === 'string') {
        return {
          dateKey: todayKey,
          text: parsed.text,
          editionNo: typeof parsed.editionNo === 'number' ? parsed.editionNo : 27,
        };
      }
    }
  } catch {
    // ignore storage failures
  }

  const picked =
    ENCOURAGING_NOTES[Math.floor(Math.random() * ENCOURAGING_NOTES.length)] ??
    ENCOURAGING_NOTES[0];
  const entry: StoredMorningNote = {
    dateKey: todayKey,
    text: picked,
    editionNo: 100 + Math.floor(Math.random() * 899),
  };

  try {
    localStorage.setItem(MORNING_NOTE_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage failures
  }
  return entry;
}

/**
 * Vintage typewriter-discovered daily encouraging note pinned at the top of TwelveDayRoad.
 */
export function MorningNotes() {
  const [note] = useState<StoredMorningNote>(() => getTodayMorningNote());
  const [discovered, setDiscovered] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const typingTimerRef = useRef<number | null>(null);
  const cancelBurstRef = useRef<(() => void) | null>(null);

  const startTypewriterDiscovery = () => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    cancelBurstRef.current?.();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setDiscovered(true);

    if (reducedMotion) {
      soundEngine.playPaperTap();
      setTypedCount(note.text.length);
      return;
    }

    setTypedCount(0);
    cancelBurstRef.current = soundEngine.playTypewriterBurst(
      Math.min(20, Math.max(10, Math.round(note.text.length / 4)))
    );

    let idx = 0;
    const stepType = () => {
      idx += 1;
      setTypedCount(idx);
      if (idx < note.text.length) {
        const delay = 20 + Math.random() * 24;
        typingTimerRef.current = window.setTimeout(stepType, delay);
      } else {
        typingTimerRef.current = null;
      }
    };
    typingTimerRef.current = window.setTimeout(stepType, 45);
  };

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      cancelBurstRef.current?.();
    };
  }, []);

  const visibleText = note.text.slice(0, typedCount);
  const isTyping = discovered && typedCount < note.text.length;

  return (
    <div className="max-w-[680px] mx-auto mb-6">
      <div className="paper-card-strong ruled-paper border-2 border-[#0a0a0a] px-5 pt-5 pb-4 text-left text-[#0a0a0a] relative">
        <i
          className="paper-tape"
          style={{ width: 72, height: 20, top: -10, marginLeft: -36 }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2">
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
            Morning Notes · Dispatch #{note.editionNo}
          </span>
          <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#171717]">
            {new Date().toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
          </span>
        </div>

        {!discovered ? (
          <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] m-0">
              A fresh vintage morning note is waiting on the roller…
            </p>
            <button
              type="button"
              onClick={startTypewriterDiscovery}
              className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-4 py-2 cursor-pointer shadow-[2px_3px_0_#0a0a0a] hover:bg-[#fde047] min-h-[40px]"
            >
              ⌨ Read Morning Note
            </button>
          </div>
        ) : (
          <div className="pt-2.5">
            <p className="font-hand font-bold text-[1.55rem] sm:text-[1.75rem] leading-[1.18] text-[#0a0a0a] m-0 min-h-[2.4rem]">
              “{visibleText}
              {isTyping ? (
                <span
                  aria-hidden="true"
                  className="inline-block w-[2px] h-5 bg-[#dc2626] align-middle ml-0.5 animate-pulse"
                />
              ) : (
                '”'
              )}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="font-type text-[10px] font-semibold uppercase tracking-wider text-[#171717]">
                Table No. 27 · Daily Encouragement
              </span>
              {!isTyping && (
                <button
                  type="button"
                  onClick={startTypewriterDiscovery}
                  className="bg-transparent border-0 font-type text-[10px] font-bold uppercase tracking-wider underline text-[#991b1b] cursor-pointer p-0"
                >
                  ⌨ Type again
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
