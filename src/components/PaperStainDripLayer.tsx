import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';

export const GUESTBOOK_COFFEE_RING_EVENT = 'tfy:guestbook-coffee-ring';

export function triggerGuestbookCoffeeRing(detail?: { author?: string }): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(GUESTBOOK_COFFEE_RING_EVENT, { detail })
  );
}

type StainCorner = 'br' | 'tl' | 'tr' | 'spot';

interface ActiveDrip {
  id: number;
  anchorEl: HTMLElement;
  relX: number; // 0..1 within element
  relY: number; // 0..1 within element
  corner: StainCorner;
  phrase: string;
}

interface ExpandingCoffeeRing {
  id: number;
  leftPct: number;
  topPct: number;
  rotationDeg: number;
  durationMs: number;
  baseSizePx: number;
  variant: 0 | 1 | 2;
}

const HIDDEN_TEA_PHRASES = [
  'meet me at table 27',
  'still your favourite cup',
  'two sugars, one secret',
  "don't rush the sunrise",
  'kept the folded napkin',
  '27 candles waiting',
  'always an extra pastry',
  'chamomile & quiet mornings',
  'page 12, underlined twice',
  'save the window seat',
  'rain outside the café',
  'written in the margin',
];

/** Matches the 3 tea/coffee stain coordinates in .paper-card::after / .paper-card-strong::after */
function detectStainZone(
  rect: DOMRect,
  clientX: number,
  clientY: number
): { corner: StainCorner; relX: number; relY: number } | null {
  if (rect.width < 90 || rect.height < 64) return null;
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  const zones: Array<{
    corner: StainCorner;
    rx: number;
    ry: number;
    radius: number;
  }> = [
    { corner: 'br', rx: 0.88, ry: 0.84, radius: 42 },
    { corner: 'tl', rx: 0.14, ry: 0.16, radius: 40 },
    { corner: 'tr', rx: 0.74, ry: 0.24, radius: 34 },
  ];

  for (const z of zones) {
    const zx = rect.width * z.rx;
    const zy = rect.height * z.ry;
    if (Math.hypot(x - zx, y - zy) <= z.radius) {
      return { corner: z.corner, relX: z.rx, relY: z.ry };
    }
  }
  return null;
}

function DripOverlayItem({ drip }: { drip: ActiveDrip }) {
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(() => {
    const r = drip.anchorEl.getBoundingClientRect();
    return {
      left: r.left + r.width * drip.relX,
      top: r.top + r.height * drip.relY,
    };
  });

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      if (!drip.anchorEl.isConnected) {
        setCoords(null);
        return;
      }
      const r = drip.anchorEl.getBoundingClientRect();
      setCoords({
        left: r.left + r.width * drip.relX,
        top: r.top + r.height * drip.relY,
      });
    };
    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [drip]);

  if (!coords) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
      }}
      className="fixed z-[80] pointer-events-none -translate-x-1/2 -translate-y-1/2"
    >
      {/* Hidden faint handwritten phrase revealed underneath as the stain drips away */}
      <div className="anim-stain-phrase relative z-10 whitespace-nowrap px-2 py-0.5 select-none">
        <span
          className="font-hand font-bold text-[1.1rem] sm:text-[1.22rem] tracking-wide"
          style={{
            color: 'rgba(92, 52, 22, 0.86)',
            textShadow: '0 0 1px rgba(122, 74, 34, 0.28)',
          }}
        >
          {drip.phrase}
        </span>
      </div>

      {/* Vertical liquid tea drip trail */}
      <div
        className="anim-tea-trail absolute left-1/2 top-2 -translate-x-1/2 w-[5px] h-11 rounded-full"
        style={{
          background:
            'linear-gradient(180deg, rgba(116, 68, 28, 0.45) 0%, rgba(146, 94, 48, 0.22) 70%, transparent 100%)',
        }}
      />

      {/* Animated dripping coffee/tea ring & droplet that settles back into place */}
      <svg
        viewBox="0 0 80 96"
        className="anim-tea-stain-drip absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-20 overflow-visible"
      >
        <defs>
          <radialGradient id={`drip-wash-${drip.id}`} cx="50%" cy="42%" r="50%">
            <stop offset="0%" stopColor="rgba(146, 94, 48, 0.16)" />
            <stop offset="68%" stopColor="rgba(116, 68, 28, 0.28)" />
            <stop offset="88%" stopColor="rgba(96, 52, 18, 0.36)" />
            <stop offset="100%" stopColor="rgba(116, 68, 28, 0)" />
          </radialGradient>
        </defs>
        {/* Main coffee ring / tea wash */}
        <circle
          cx="40"
          cy="36"
          r="24"
          fill={`url(#drip-wash-${drip.id})`}
          stroke="rgba(104, 58, 22, 0.42)"
          strokeWidth="2.4"
          strokeDasharray="18 3 28 2 14 4"
        />
        {/* Heavy downward teardrop lobe forming at bottom rim */}
        <path
          d="M 34 55 C 34 65, 36 74, 40 77 C 44 74, 46 65, 46 55 Q 40 58, 34 55 Z"
          fill="rgba(116, 68, 28, 0.44)"
        />
        <circle cx="40" cy="79" r="3.4" fill="rgba(104, 58, 22, 0.48)" />
      </svg>
    </div>
  );
}

function ExpandingCoffeeRingItem({ ring }: { ring: ExpandingCoffeeRing }) {
  const dashOuter =
    ring.variant === 0
      ? '92 14 48 9 74 16 32 8'
      : ring.variant === 1
        ? '66 12 104 10 42 15 58 7'
        : '80 10 54 14 96 12 38 9';
  const dashInner =
    ring.variant === 0
      ? '52 18 86 14 34 12'
      : ring.variant === 1
        ? '74 16 40 20 64 11'
        : '60 15 90 12 44 16';

  return (
    <div
      aria-hidden="true"
      className="anim-coffee-ring-expand fixed pointer-events-none select-none"
      style={
        {
          left: `${ring.leftPct}%`,
          top: `${ring.topPct}%`,
          width: `${ring.baseSizePx}px`,
          height: `${ring.baseSizePx}px`,
          '--cr-rot': `${ring.rotationDeg}deg`,
          '--cr-dur': `${ring.durationMs}ms`,
        } as React.CSSProperties
      }
    >
      <svg
        viewBox="0 0 320 320"
        className="w-full h-full overflow-visible"
      >
        <defs>
          <radialGradient id={`coffee-bloom-${ring.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(180, 118, 58, 0)" />
            <stop offset="56%" stopColor="rgba(146, 92, 44, 0.05)" />
            <stop offset="76%" stopColor="rgba(124, 72, 30, 0.19)" />
            <stop offset="86%" stopColor="rgba(196, 138, 76, 0.24)" />
            <stop offset="93%" stopColor="rgba(92, 48, 16, 0.16)" />
            <stop offset="100%" stopColor="rgba(92, 48, 16, 0)" />
          </radialGradient>
        </defs>

        {/* Translucent café espresso bloom */}
        <circle
          cx="160"
          cy="160"
          r="138"
          fill={`url(#coffee-bloom-${ring.id})`}
        />

        {/* Primary uneven porcelain cup ring rim */}
        <circle
          cx="160"
          cy="160"
          r="116"
          fill="none"
          stroke="rgba(168, 108, 52, 0.34)"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={dashOuter}
        />

        {/* Subtle off-center double-set cup rim */}
        <ellipse
          cx={ring.variant === 1 ? '164' : '156'}
          cy={ring.variant === 2 ? '164' : '157'}
          rx="111"
          ry="107"
          fill="none"
          stroke="rgba(116, 68, 28, 0.32)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={dashInner}
        />

        {/* Delicate inner golden-crema highlight edge */}
        <circle
          cx="160"
          cy="160"
          r="113"
          fill="none"
          stroke="rgba(226, 174, 108, 0.24)"
          strokeWidth="1.6"
          strokeDasharray="36 28 54 22"
        />

        {/* Organic coffee splash droplets near the outer rim */}
        <circle
          cx={ring.variant === 0 ? '48' : '270'}
          cy={ring.variant === 1 ? '66' : '248'}
          r="4.2"
          fill="rgba(154, 96, 46, 0.36)"
        />
        <circle
          cx={ring.variant === 2 ? '266' : '62'}
          cy={ring.variant === 0 ? '252' : '74'}
          r="2.6"
          fill="rgba(196, 138, 76, 0.38)"
        />
        <circle
          cx={ring.variant === 1 ? '284' : '244'}
          cy={ring.variant === 2 ? '84' : '266'}
          r="1.9"
          fill="rgba(116, 68, 28, 0.34)"
        />
      </svg>
    </div>
  );
}

/**
 * Global interactive layer enabling click-to-drip on tea/coffee stains across all
 * .paper-card / .paper-card-strong surfaces and explicit [data-coffee-stain-spot] rings,
 * plus slow-motion expanding coffee-ring stains when a guestbook entry is submitted.
 */
export function PaperStainDripLayer() {
  const [activeDrips, setActiveDrips] = useState<ActiveDrip[]>([]);
  const [coffeeRings, setCoffeeRings] = useState<ExpandingCoffeeRing[]>([]);
  const seqRef = useRef(0);
  const ringSeqRef = useRef(0);
  const phraseIdxRef = useRef(0);
  const hoveredCardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const clearHover = () => {
      if (hoveredCardRef.current) {
        hoveredCardRef.current.classList.remove('stain-hover');
        hoveredCardRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) {
        clearHover();
        return;
      }
      if (target.closest('[data-coffee-stain-spot]')) {
        clearHover();
        return;
      }
      if (target.closest('button, a, input, textarea, select, label, [role="button"]')) {
        clearHover();
        return;
      }
      const card = target.closest('.paper-card, .paper-card-strong') as HTMLElement | null;
      if (!card) {
        clearHover();
        return;
      }
      const zone = detectStainZone(card.getBoundingClientRect(), e.clientX, e.clientY);
      if (!zone) {
        clearHover();
        return;
      }
      if (hoveredCardRef.current !== card) {
        clearHover();
        card.classList.add('stain-hover');
        hoveredCardRef.current = card;
      }
    };

    const spawnDrip = (
      anchorEl: HTMLElement,
      relX: number,
      relY: number,
      corner: StainCorner
    ) => {
      soundEngine.playTeaDrip();
      const id = ++seqRef.current;
      const phrase =
        HIDDEN_TEA_PHRASES[phraseIdxRef.current % HIDDEN_TEA_PHRASES.length];
      phraseIdxRef.current += 1;

      anchorEl.classList.add('stain-dripping');
      setActiveDrips((prev) => [
        ...prev.slice(-4),
        { id, anchorEl, relX, relY, corner, phrase },
      ]);

      window.setTimeout(() => {
        setActiveDrips((prev) => prev.filter((item) => item.id !== id));
        if (anchorEl.isConnected) {
          anchorEl.classList.remove('stain-dripping');
        }
      }, 3650);
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // 1. Explicit clickable coffee stain ring (e.g. DeskLockScreen desk ring)
      const explicitSpot = target.closest('[data-coffee-stain-spot]') as HTMLElement | null;
      if (explicitSpot) {
        spawnDrip(explicitSpot, 0.5, 0.5, 'spot');
        return;
      }

      // 2. Do not hijack clicks on actual interactive buttons/inputs inside paper cards
      if (target.closest('button, a, input, textarea, select, label, [role="button"]')) {
        return;
      }

      const card = target.closest('.paper-card, .paper-card-strong') as HTMLElement | null;
      if (!card) return;

      const zone = detectStainZone(card.getBoundingClientRect(), e.clientX, e.clientY);
      if (!zone) return;

      spawnDrip(card, zone.relX, zone.relY, zone.corner);
    };

    const onGuestbookCoffeeRing = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      const id = ++ringSeqRef.current;
      const durationMs = Math.round(5600 + Math.random() * 1100);
      const nextRing: ExpandingCoffeeRing = {
        id,
        leftPct: 20 + Math.random() * 60,
        topPct: 20 + Math.random() * 54,
        rotationDeg: Math.round(-36 + Math.random() * 72),
        durationMs,
        baseSizePx: Math.round(460 + Math.random() * 140),
        variant: (id % 3) as 0 | 1 | 2,
      };

      setCoffeeRings((prev) => [...prev.slice(-2), nextRing]);
      window.setTimeout(() => {
        setCoffeeRings((prev) => prev.filter((item) => item.id !== id));
      }, durationMs + 150);
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('click', onClick);
    window.addEventListener(GUESTBOOK_COFFEE_RING_EVENT, onGuestbookCoffeeRing);
    return () => {
      clearHover();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('click', onClick);
      window.removeEventListener(GUESTBOOK_COFFEE_RING_EVENT, onGuestbookCoffeeRing);
    };
  }, []);

  if (activeDrips.length === 0 && coffeeRings.length === 0) return null;

  return (
    <>
      {coffeeRings.length > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[75] overflow-hidden"
        >
          {coffeeRings.map((ring) => (
            <ExpandingCoffeeRingItem key={ring.id} ring={ring} />
          ))}
        </div>
      )}

      {activeDrips.length > 0 && (
        <div aria-live="polite" className="pointer-events-none">
          {activeDrips.map((drip) => (
            <DripOverlayItem key={drip.id} drip={drip} />
          ))}
        </div>
      )}
    </>
  );
}
