import React, { useId } from 'react';
import { soundEngine } from '../lib/sound';

export interface MoonPhaseInfo {
  day: number;
  name: string;
  illumination: number; // 0 (Day 12 New Moon) -> 1 (Day 1/0 Full Moon)
  closeness: number; // 0 (Day 12) -> 1 (Day 0 Birthday)
  cycleStage: string;
  myth: string;
}

const MOON_PHASE_DATA: Record<
  number,
  { name: string; cycleStage: string; myth: string }
> = {
  12: {
    name: 'New Moon',
    cycleStage: 'Dark Seed · Cycle Beginning',
    myth: 'In old folk tales, the New Moon hides its lantern so wishes planted in the dark can take root unseen.',
  },
  11: {
    name: 'First Sliver',
    cycleStage: 'Waxing Crescent · Hour 11',
    myth: 'Sailors called the very first silver edge of light a cradle holding the shadowed outline of the old moon.',
  },
  10: {
    name: 'Young Crescent',
    cycleStage: 'Waxing Crescent · Hour 10',
    myth: 'Legend says a waxing crescent is a thin paper boat ferrying secret notes across the midnight sky.',
  },
  9: {
    name: 'Waxing Crescent',
    cycleStage: 'Waxing Crescent · Hour 9',
    myth: 'Café stargazers believed crescent hours sharpened both late-night rhymes and the aroma of fresh espresso.',
  },
  8: {
    name: 'Early Quarter',
    cycleStage: 'Approaching First Quarter',
    myth: 'Poets wrote that a swelling crescent is a doorway left ajar between yesterday and what arrives next.',
  },
  7: {
    name: 'First Quarter',
    cycleStage: 'First Quarter · Half-Lit Balance',
    myth: 'Lunar fact: At First Quarter the terminator slices cleanly in half, casting the sharpest crater shadows.',
  },
  6: {
    name: 'Waxing Gibbous',
    cycleStage: 'Waxing Gibbous · Gathering Light',
    myth: 'Folklore tells that a rising gibbous moon tugs softly at ocean tides, brass compasses, and inkwells.',
  },
  5: {
    name: 'Brightening Gibbous',
    cycleStage: 'Waxing Gibbous · Streetlight Arc',
    myth: 'In midnight lore, wanderers trusted the three-quarter moon to light cobbled streets after café lamps dimmed.',
  },
  4: {
    name: 'Lantern Gibbous',
    cycleStage: 'Late Waxing Gibbous',
    myth: 'Lunar fact: Moonlight is reflected sunlight—taking roughly 1.3 seconds to cross the dark toward Earth.',
  },
  3: {
    name: 'Nearly Full Moon',
    cycleStage: 'Threshold of Fullness',
    myth: 'Storytellers claimed the almost-full moon hums softly when only three sleeps remain before a feast.',
  },
  2: {
    name: 'Golden Eve Moon',
    cycleStage: 'Birthday Eve · Amber Corona',
    myth: 'Myth says on birthday eve, the moon borrows a warm amber rim from tomorrow’s waiting candles.',
  },
  1: {
    name: 'Full Glowing Moon',
    cycleStage: 'Full Moon · Radiant Culmination',
    myth: 'When the moon reaches 100% fullness opposite the sun, folklore says every shadow yields to celebration.',
  },
  0: {
    name: 'Birthday Harvest Moon',
    cycleStage: 'Hour 0 · Shimmering Full Halo',
    myth: 'At the birthday hour itself, the full moon wears a shimmering halo of gold—every mile of the road has arrived.',
  },
};

export function getMoonPhaseInfo(day: number): MoonPhaseInfo {
  const clamped = Math.max(0, Math.min(12, Math.round(day)));
  const illumination = clamped === 0 ? 1 : (12 - clamped) / 11;
  const closeness = (12 - clamped) / 12;
  const entry = MOON_PHASE_DATA[clamped] || {
    name: 'Moonlight',
    cycleStage: 'Lunar Countdown Arc',
    myth: 'Every lunar night carries a quiet promise closer to the birthday table.',
  };
  return {
    day: clamped,
    name: entry.name,
    illumination: Math.max(0, Math.min(1, illumination)),
    closeness,
    cycleStage: entry.cycleStage,
    myth: entry.myth,
  };
}

/**
 * Renders an evolving astronomical Moon Phase SVG for days 12 -> 1 (plus Day 0 Birthday Full Moon):
 * - Progressive additive 'bloom' glow intensifying as closeness to birthday rises
 * - Day 0 Full Moon includes a subtle shimmering halo
 */
export function MoonPhaseIcon({
  day,
  size = 24,
  className = '',
  showLabel = false,
  pulse = false,
  bloomScale = 1,
}: {
  day: number;
  size?: number;
  className?: string;
  showLabel?: boolean;
  pulse?: boolean;
  bloomScale?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bloomGradId = `moon-bloom-${uid}`;
  const { day: clamped, name, illumination, closeness } = getMoonPhaseInfo(day);
  const r = 18;
  const cx = 24;
  const cy = 24;

  const litColor = clamped <= 2 ? '#fef08a' : '#fef9c3';
  const darkFill = '#121212';

  const scale = Math.max(0, Math.min(1.6, bloomScale));
  // Additive bloom glow intensity grows continuously from Day 12 (0.06) to Day 1 (0.58) and Day 0 (0.82)
  const rawBloomOpacity = (0.06 + Math.pow(closeness, 1.55) * 0.74) * scale;
  const bloomOpacity = Number(Math.min(0.98, rawBloomOpacity).toFixed(2));
  const bloomRadius = Number((20 + closeness * 9.5).toFixed(1));
  const dropShadowPx = Number((1.5 + closeness * 8.5 * Math.min(1.25, scale)).toFixed(1));
  const dropShadowAlpha = Number(
    Math.min(0.95, (0.12 + closeness * 0.56) * scale).toFixed(2)
  );

  let litPath = '';
  if (illumination >= 0.99) {
    litPath = '';
  } else if (illumination > 0.01) {
    const k = Math.abs(1 - 2 * illumination);
    const rx = Math.max(0.2, k * r);
    const sweepTerminator = illumination < 0.5 ? 0 : 1;
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${
      cy + r
    } A ${rx.toFixed(2)} ${r} 0 0 ${sweepTerminator} ${cx} ${cy - r} Z`;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 select-none ${className}`}
      title={`Day ${clamped} · ${name}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden="true"
        style={
          {
            filter: `drop-shadow(0 0 ${dropShadowPx}px rgba(254, 240, 138, ${dropShadowAlpha}))`,
            ...(pulse
              ? { '--mdel': `${((12 - clamped) * -0.38).toFixed(2)}s` }
              : {}),
          } as React.CSSProperties
        }
        className={`shrink-0 overflow-visible ${pulse ? 'anim-moon-pulse' : ''}`}
      >
        <defs>
          <radialGradient id={bloomGradId} cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor="#fef9c3"
              stopOpacity={Math.min(0.95, bloomOpacity + 0.14 * Math.min(1.2, scale))}
            />
            <stop
              offset="52%"
              stopColor="#facc15"
              stopOpacity={Math.min(0.9, bloomOpacity * 0.65)}
            />
            <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Additive 'bloom' glow aura intensifying smoothly closer to birthday */}
        <circle
          cx={cx}
          cy={cy}
          r={bloomRadius}
          fill={`url(#${bloomGradId})`}
          style={{ mixBlendMode: 'screen' }}
        />

        {/* Day 0 (Birthday) subtle shimmering halo */}
        {clamped === 0 && scale > 0.02 && (
          <g
            className="anim-moon-halo-shimmer"
            style={{
              mixBlendMode: 'screen',
              opacity: Math.max(0, Math.min(1, scale)),
            }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={24.5}
              fill="none"
              stroke="rgba(254, 249, 195, 0.78)"
              strokeWidth="1.4"
              strokeDasharray="3.5 2.5"
            />
            <circle
              cx={cx}
              cy={cy}
              r={27.5}
              fill="none"
              stroke="rgba(250, 204, 21, 0.42)"
              strokeWidth="0.9"
            />
          </g>
        )}

        {/* Base dark lunar sphere */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={darkFill}
          stroke={illumination < 0.08 ? 'rgba(254, 249, 195, 0.55)' : '#0a0a0a'}
          strokeWidth="1.6"
        />

        {/* Lit lunar portion */}
        {illumination >= 0.99 ? (
          <>
            <circle cx={cx} cy={cy} r={r - 0.6} fill={litColor} />
            <circle cx="18" cy="18" r="2.8" fill="rgba(217, 119, 6, 0.18)" />
            <circle cx="30" cy="22" r="3.6" fill="rgba(217, 119, 6, 0.15)" />
            <circle cx="22" cy="31" r="2.2" fill="rgba(217, 119, 6, 0.18)" />
          </>
        ) : (
          litPath && <path d={litPath} fill={litColor} />
        )}

        {/* Subtle crescent rim accent on New Moon so Day 12 still reads clearly */}
        {illumination <= 0.05 && (
          <path
            d={`M ${cx + 5} ${cy - r + 2} A ${r} ${r} 0 0 1 ${cx + 5} ${
              cy + r - 2
            }`}
            fill="none"
            stroke="rgba(254, 249, 195, 0.45)"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        )}
      </svg>
      {showLabel && (
        <span className="font-type text-[9px] uppercase tracking-wider leading-none">
          {name}
        </span>
      )}
    </span>
  );
}

/**
 * Context-aware moon phase audio + faint Lunar Echo harmonic resonance layer.
 */
export function triggerMoonHoverAudio(
  day: number,
  direction: 'waxing' | 'waning' = 'waxing'
): void {
  const effectiveDir: 'waxing' | 'waning' = day === 12 ? 'waning' : direction;
  soundEngine.playMoonPhaseHover(day, effectiveDir);
  soundEngine.playLunarEcho(day, effectiveDir);
}

/**
 * Flowing and gently rising hand-drawn ink lines behind moon icons during the final 3 days.
 */
export function MoonInkTideBackdrop({
  active,
  intensity = 0.75,
  opacityScale = 1,
  tone = 'ink',
  className = '',
}: {
  active: boolean;
  intensity?: number;
  opacityScale?: number;
  tone?: 'ink' | 'gold';
  className?: string;
}) {
  if (!active || opacityScale <= 0.01) return null;

  const clamped = Math.max(0.3, Math.min(1, intensity));
  const scaledOpacity = Math.max(0, Math.min(1, opacityScale));
  const primaryStroke =
    tone === 'gold' ? 'rgba(254, 240, 138, 0.52)' : 'rgba(10, 10, 10, 0.24)';
  const secondaryStroke =
    tone === 'gold' ? 'rgba(255, 254, 250, 0.34)' : 'rgba(180, 83, 9, 0.28)';
  const crestFill =
    tone === 'gold' ? 'rgba(250, 204, 21, 0.14)' : 'rgba(10, 10, 10, 0.06)';
  const riseLow = `${(4 - clamped * 2).toFixed(1)}px`;
  const riseHigh = `${(-2.5 - clamped * 5).toFixed(1)}px`;

  return (
    <span
      aria-hidden="true"
      style={{ opacity: scaledOpacity }}
      className={`pointer-events-none overflow-hidden block transition-opacity duration-200 ${className}`}
    >
      <span
        className="anim-ink-tide-rise absolute inset-x-0 bottom-0 block"
        style={
          {
            height: `${Math.round(54 + clamped * 30)}%`,
            '--tide-low': riseLow,
            '--tide-high': riseHigh,
          } as React.CSSProperties
        }
      >
        <svg
          viewBox="0 0 240 44"
          preserveAspectRatio="none"
          className="anim-ink-tide-flow w-[200%] h-full block"
        >
          <path
            d="M0 24 Q 15 16, 30 24 T 60 24 T 90 24 T 120 24 T 150 24 T 180 24 T 210 24 T 240 24 L 240 44 L 0 44 Z"
            fill={crestFill}
          />
          <path
            d="M0 15 Q 15 8, 30 15 T 60 15 T 90 15 T 120 15 T 150 15 T 180 15 T 210 15 T 240 15"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M0 23 Q 15 17, 30 23 T 60 23 T 90 23 T 120 23 T 150 23 T 180 23 T 210 23 T 240 23"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray="10 4"
          />
          <path
            d="M0 32 Q 15 26, 30 32 T 60 32 T 90 32 T 120 32 T 150 32 T 180 32 T 210 32 T 240 32"
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>

        <svg
          viewBox="0 0 240 44"
          preserveAspectRatio="none"
          className="anim-ink-tide-flow-slow w-[200%] h-full block -mt-[100%] opacity-85"
        >
          <path
            d="M0 19 Q 20 26, 40 19 T 80 19 T 120 19 T 160 19 T 200 19 T 240 19"
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M0 28 Q 20 34, 40 28 T 80 28 T 120 28 T 160 28 T 200 28 T 240 28"
            fill="none"
            stroke={primaryStroke}
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeDasharray="6 5"
          />
        </svg>
      </span>
    </span>
  );
}

