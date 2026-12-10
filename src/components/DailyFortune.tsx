import React, { useEffect, useState } from 'react';

const FORTUNE_STORAGE_KEY = 'tfy_daily_fortunes_v1';

interface StoredFortuneEntry {
  day: number;
  dateKey: string;
  resetVersion: number;
  text: string;
  symbol: string;
  omenCode: string;
}

const CAFE_READINGS: Array<{ text: string; symbol: string }> = [
  {
    text: 'The espresso crema curled north today — someone is saving the window seat for you.',
    symbol: '☕',
  },
  {
    text: 'Two sugar cubes dissolved before the spoon touched bottom: a quiet wish is warming.',
    symbol: '🕯',
  },
  {
    text: 'Tea leaves along the rim spell 27. Leave one candle unlit until midnight.',
    symbol: '☾',
  },
  {
    text: 'A folded napkin beneath the saucer holds an unspoken birthday toast.',
    symbol: '❦',
  },
  {
    text: 'Steam rose twice from the porcelain mug — look behind the yellow tape tonight.',
    symbol: '✧',
  },
  {
    text: 'Cardamom & rain on cobblestones: an old promise is waiting at the corner table.',
    symbol: '☕',
  },
  {
    text: 'Three rings left on the cedar desk mean a sealed envelope travels your way.',
    symbol: '🕰',
  },
  {
    text: 'Your cup cooled slower than yesterday; time is leaning gently toward your day.',
    symbol: '☾',
  },
  {
    text: 'A crescent pastry crumb pointed east — keep today’s secret word close.',
    symbol: '✧',
  },
  {
    text: 'Dark cocoa at the bottom of the glass: the brightest page has not turned yet.',
    symbol: '❦',
  },
  {
    text: 'The café clock ticked past four and paused — somebody remembered the exact song.',
    symbol: '🕰',
  },
  {
    text: 'Warm cinnamon dust settled in a circle; another door along the road is nearly open.',
    symbol: '🕯',
  },
  {
    text: 'Look for ink beneath the dried coffee ring — the afternoon carries a small clue.',
    symbol: '☕',
  },
  {
    text: 'A single chamomile petal stayed afloat: celebrate slowly when the bell rings.',
    symbol: '❦',
  },
];

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function clearDailyFortunes(): void {
  try {
    localStorage.removeItem(FORTUNE_STORAGE_KEY);
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

function loadFortunesMap(): Record<string, StoredFortuneEntry> {
  try {
    const raw = localStorage.getItem(FORTUNE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredFortuneEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveFortunesMap(map: Record<string, StoredFortuneEntry>): void {
  try {
    localStorage.setItem(FORTUNE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function getOrCreateFortune(
  day: number,
  dateKey: string,
  resetVersion: number
): StoredFortuneEntry {
  const map = loadFortunesMap();
  const storageKey = `day_${day}`;
  const existing = map[storageKey];

  // If still within the same calendar day and same resetVersion, keep today's reading
  if (
    existing &&
    existing.dateKey === dateKey &&
    existing.resetVersion === resetVersion
  ) {
    return existing;
  }

  // Purge any entries from an old day or old resetVersion so stale fortunes disappear
  const cleaned: Record<string, StoredFortuneEntry> = {};
  for (const [k, v] of Object.entries(map)) {
    if (v && v.dateKey === dateKey && v.resetVersion === resetVersion) {
      cleaned[k] = v;
    }
  }

  const picked =
    CAFE_READINGS[Math.floor(Math.random() * CAFE_READINGS.length)] ??
    CAFE_READINGS[0];
  const entry: StoredFortuneEntry = {
    day,
    dateKey,
    resetVersion,
    text: picked.text,
    symbol: picked.symbol,
    omenCode: `CUP-${String(day).padStart(2, '0')}/${String(
      Math.floor(10 + Math.random() * 89)
    )}`,
  };
  cleaned[storageKey] = entry;
  saveFortunesMap(cleaned);
  return entry;
}

interface DailyFortuneProps {
  day: number;
  resetVersion?: number;
  compact?: boolean;
}

/**
 * Generates a small cryptic birthday-themed "café reading" fortune at the bottom of
 * TwelveDayRoad daily cards. Once a day arrives, its keepsake reading remains open permanently.
 */
export function DailyFortune({
  day,
  resetVersion = 0,
  compact = false,
}: DailyFortuneProps) {
  const [fortune, setFortune] = useState<StoredFortuneEntry | null>(() =>
    getOrCreateFortune(day, 'keepsake', resetVersion)
  );

  useEffect(() => {
    setFortune(getOrCreateFortune(day, 'keepsake', resetVersion));
  }, [day, resetVersion]);

  if (!fortune) return null;

  if (compact) {
    return (
      <div
        aria-label={`Daily café reading for day ${day}`}
        className="w-full mt-1 pt-1 border-t border-dashed border-[#0a0a0a]/30 text-center px-1 anim-fortune-slip"
      >
        <p className="font-hand font-bold text-[11px] md:text-[13px] leading-[1.1] text-[#171717] line-clamp-2 m-0">
          <span aria-hidden="true" className="mr-1 text-[10px]">
            {fortune.symbol}
          </span>
          {fortune.text}
        </p>
      </div>
    );
  }

  return (
    <aside
      aria-label={`Daily fortune café reading for day ${day}`}
      className="mt-4 pt-3 border-t-2 border-dashed border-[#0a0a0a]/30 text-left bg-[#fefce8] px-3 py-2.5 anim-fortune-slip"
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#991b1b] flex items-center gap-1">
          <span aria-hidden="true">{fortune.symbol}</span>
          <span>Daily Café Reading · {fortune.omenCode}</span>
        </span>
        <span className="font-type text-[8px] font-bold uppercase tracking-wider text-[#171717]">
          Resets at 00:00
        </span>
      </div>
      <p className="font-hand font-bold text-[1.18rem] leading-[1.16] text-[#0a0a0a] m-0">
        “{fortune.text}”
      </p>
    </aside>
  );
}
