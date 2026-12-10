import React, { useEffect, useState } from 'react';

export function SunflowerSvg({ className = 'w-full h-full' }: { className?: string }) {
  const petals = Array.from({ length: 12 }, (_, k) => (
    <ellipse
      key={k}
      cx="50"
      cy="22"
      rx="7"
      ry="17"
      fill={k % 2 === 0 ? '#fde047' : '#facc15'}
      stroke="#0a0a0a"
      strokeWidth="1.2"
      transform={`rotate(${k * 30} 50 42)`}
    />
  ));

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect width="100" height="100" fill="#b91c1c" />
      <rect x="47" y="55" width="6" height="45" fill="#0a0a0a" />
      <path d="M50 74 Q32 66 28 76 Q40 82 50 78 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.5" />
      {petals}
      <circle cx="50" cy="42" r="14" fill="#3b1d0e" stroke="#0a0a0a" strokeWidth="1.5" />
      <circle cx="50" cy="42" r="4.5" fill="#dc2626" />
    </svg>
  );
}

export function RoseSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <rect x="38" y="46" width="4" height="30" fill="#0a0a0a" />
      <path d="M40 60 Q24 54 22 63 Q32 68 40 64 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
      <circle cx="40" cy="30" r="18" fill="#991b1b" stroke="#0a0a0a" strokeWidth="2.2" />
      <circle cx="36" cy="28" r="13" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2" />
      <path
        d="M32 28 C32 21, 46 21, 46 29 C46 35, 36 36, 36 30 C36 27, 41 26, 41 29"
        fill="none"
        stroke="#fef2f2"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PaperCarSvg({ className = 'w-16 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 40" className={className} aria-hidden="true">
      <path
        d="M4 28V20l10-3 10-10h26l12 10h14v11z"
        fill="#dc2626"
        stroke="#0a0a0a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M27 10h20l8 9H20z" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
      <circle cx="22" cy="30" r="6.5" fill="#0a0a0a" />
      <circle cx="22" cy="30" r="2.2" fill="#fffefa" />
      <circle cx="62" cy="30" r="6.5" fill="#0a0a0a" />
      <circle cx="62" cy="30" r="2.2" fill="#fffefa" />
    </svg>
  );
}

export function RubberStampSvg({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 84" className={className} aria-hidden="true">
      {/* Wooden/paper handle knob */}
      <circle cx="40" cy="18" r="13" fill="#dc2626" stroke="#0a0a0a" strokeWidth="3" />
      {/* Handle neck */}
      <path
        d="M32 29 L48 29 L52 50 L28 50 Z"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Stamp base */}
      <rect
        x="12"
        y="50"
        width="56"
        height="14"
        fill="#fffefa"
        stroke="#0a0a0a"
        strokeWidth="3"
      />
      {/* Red ink rubber pad */}
      <rect
        x="15"
        y="64"
        width="50"
        height="8"
        fill="#dc2626"
        stroke="#0a0a0a"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export function PaperButterflySvg({
  color = '#facc15',
  accent = '#dc2626',
  className = 'w-12 h-10',
}: {
  color?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
      <g className="anim-wing-flap">
        {/* Left wings */}
        <path
          d="M31 24 C18 6, 4 10, 7 24 C9 31, 20 31, 31 27 Z"
          fill={color}
          stroke="#0a0a0a"
          strokeWidth="2.4"
        />
        <path
          d="M31 28 C21 30, 12 38, 17 45 C22 49, 29 42, 31 32 Z"
          fill={accent}
          stroke="#0a0a0a"
          strokeWidth="2.2"
        />
        {/* Right wings */}
        <path
          d="M33 24 C46 6, 60 10, 57 24 C55 31, 44 31, 33 27 Z"
          fill={color}
          stroke="#0a0a0a"
          strokeWidth="2.4"
        />
        <path
          d="M33 28 C43 30, 52 38, 47 45 C42 49, 35 42, 33 32 Z"
          fill={accent}
          stroke="#0a0a0a"
          strokeWidth="2.2"
        />
      </g>
      {/* Body & antennae */}
      <rect x="30" y="16" width="4" height="22" rx="0" fill="#0a0a0a" />
      <path d="M31 16 Q26 8 22 9" fill="none" stroke="#0a0a0a" strokeWidth="1.8" />
      <path d="M33 16 Q38 8 42 9" fill="none" stroke="#0a0a0a" strokeWidth="1.8" />
    </svg>
  );
}

export function PadlockSvg({
  unlocked,
  rattle,
}: {
  unlocked: boolean;
  rattle: boolean;
}) {
  return (
    <svg
      viewBox="0 0 60 70"
      className={`w-16 h-18 mx-auto overflow-visible ${rattle ? 'anim-lock-rattle' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M16 32V22a14 14 0 0 1 28 0v10"
        fill="none"
        stroke="#0a0a0a"
        strokeWidth="6"
        style={{
          transformOrigin: '44px 32px',
          transition: 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
          transform: unlocked ? 'translateY(-14px) rotate(-30deg)' : 'none',
        }}
      />
      <rect
        x="8"
        y="30"
        width="44"
        height="34"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="4"
      />
      <circle cx="30" cy="44" r="5" fill="#0a0a0a" />
      <rect x="28" y="46" width="4" height="10" fill="#0a0a0a" />
    </svg>
  );
}

export function InhalerSvg({
  shaking,
  className = 'w-48 h-44 sm:w-56 sm:h-52',
}: {
  shaking: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 110"
      className={`${className} mx-auto ${shaking ? 'anim-inhaler' : ''}`}
      aria-hidden="true"
    >
      <rect x="30" y="2" width="46" height="10" fill="#0a0a0a" />
      <rect
        x="36"
        y="8"
        width="34"
        height="62"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="4"
      />
      <rect x="36" y="30" width="34" height="12" fill="#dc2626" />
      <rect
        x="36"
        y="56"
        width="70"
        height="30"
        fill="#ffffff"
        stroke="#0a0a0a"
        strokeWidth="4"
      />
      <rect x="100" y="62" width="16" height="18" fill="#0a0a0a" />
    </svg>
  );
}

export function BirthdayCakeSvg({ candlesLit }: { candlesLit: boolean }) {
  return (
    <svg viewBox="0 0 200 175" className="w-60 max-w-[66vw] mx-auto" aria-hidden="true">
      {/* Base plate */}
      <rect x="10" y="162" width="180" height="8" fill="#0a0a0a" />
      {/* Bottom tier */}
      <rect
        x="20"
        y="112"
        width="160"
        height="50"
        fill="#ffffff"
        stroke="#0a0a0a"
        strokeWidth="3"
      />
      <rect x="20" y="112" width="160" height="14" fill="#dc2626" />
      {/* Top tier */}
      <rect
        x="45"
        y="70"
        width="110"
        height="42"
        fill="#dc2626"
        stroke="#0a0a0a"
        strokeWidth="3"
      />
      {/* Sunflower topper on the cake */}
      <g transform="translate(100, 91)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-10"
            rx="3.4"
            ry="6.5"
            fill="#facc15"
            stroke="#0a0a0a"
            strokeWidth="1"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r="6" fill="#3b1d0e" stroke="#0a0a0a" strokeWidth="1.2" />
      </g>
      {/* Candles */}
      <g fill="#facc15" stroke="#0a0a0a" strokeWidth="2">
        <rect x="68" y="48" width="8" height="22" />
        <rect x="96" y="44" width="8" height="26" />
        <rect x="124" y="48" width="8" height="22" />
      </g>
      {/* Flames */}
      {candlesLit && (
        <g fill="#fde047" stroke="#dc2626" strokeWidth="1">
          <ellipse cx="72" cy="39" rx="5" ry="9" className="anim-flicker" />
          <ellipse cx="100" cy="35" rx="5" ry="9" className="anim-flicker" />
          <ellipse cx="128" cy="39" rx="5" ry="9" className="anim-flicker" />
        </g>
      )}
    </svg>
  );
}

export function StepTrailerPreview() {
  const frames = [
    { era: '01 · childhood', note: '[Placeholder: childhood photo]', bg: '#fef9c3' },
    { era: '02 · school', note: '[Placeholder: school photo]', bg: '#fee2e2' },
    { era: '03 · college', note: '[Placeholder: college photo]', bg: '#f5f5f5' },
    { era: '04 · with her car', note: '[Placeholder: driving era]', bg: '#fef08a' },
    { era: '05 · tomorrow night', note: 'Table for You opens at midnight', bg: '#fffefa' },
  ];
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [frames.length]);

  const current = frames[frameIdx];

  return (
    <div className="my-3 border-2 border-[#0a0a0a] bg-[#0a0a0a] p-2 text-left">
      <div
        className="aspect-square flex flex-col items-center justify-center p-4 text-center border border-[#0a0a0a] relative"
        style={{ backgroundColor: current.bg }}
      >
        <div className="w-16 h-16 mb-2">
          {frameIdx % 2 === 0 ? <SunflowerSvg /> : <RoseSvg className="w-16 h-16" />}
        </div>
        <span className="font-type text-[11px] uppercase tracking-widest text-[#525252]">
          {current.era}
        </span>
        <p className="font-hand text-2xl font-bold text-[#0a0a0a] mt-1 leading-tight">
          {current.note}
        </p>
        <span className="font-type text-[10px] text-[#dc2626] mt-3 tracking-widest">
          FRAME {frameIdx + 1} / {frames.length} · 15S TRAILER
        </span>
      </div>
    </div>
  );
}

/** Handmade die-cut paper sticker: Scales of Justice */
export function ScalesOfJusticeSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <rect x="37" y="14" width="6" height="52" fill="#0a0a0a" />
      <rect x="22" y="62" width="36" height="8" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2.5" />
      <rect x="14" y="20" width="52" height="5" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
      <circle cx="40" cy="14" r="5" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
      {/* Left pan */}
      <path d="M18 25 L10 46 L26 46 Z" fill="none" stroke="#0a0a0a" strokeWidth="2" />
      <path d="M8 46 Q18 56 28 46 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
      {/* Right pan */}
      <path d="M62 25 L54 46 L70 46 Z" fill="none" stroke="#0a0a0a" strokeWidth="2" />
      <path d="M52 46 Q62 56 72 46 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
    </svg>
  );
}

/** Handmade die-cut paper sticker: Judge Gavel */
export function GavelStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <g transform="rotate(-24 40 36)">
        <rect x="22" y="16" width="36" height="18" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2.6" />
        <rect x="18" y="14" width="6" height="22" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
        <rect x="56" y="14" width="6" height="22" fill="#facc15" stroke="#0a0a0a" strokeWidth="2.2" />
        <rect x="37" y="34" width="6" height="32" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.4" />
      </g>
      <rect x="16" y="62" width="48" height="9" fill="#0a0a0a" />
      <rect x="20" y="57" width="40" height="6" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
    </svg>
  );
}

/** Handmade die-cut school mascot sticker: Wise Owl in Glasses */
export function SchoolOwlMascotSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {/* White paper die-cut backing */}
      <rect x="14" y="10" width="52" height="62" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.5" />
      {/* Owl ears */}
      <polygon points="22,22 28,12 34,22" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2" />
      <polygon points="46,22 52,12 58,22" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2" />
      {/* Body */}
      <rect x="22" y="22" width="36" height="42" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2.4" />
      <rect x="28" y="42" width="24" height="20" fill="#fef9c3" stroke="#0a0a0a" strokeWidth="1.8" />
      {/* Glasses */}
      <circle cx="32" cy="33" r="7" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.4" />
      <circle cx="48" cy="33" r="7" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.4" />
      <line x1="39" y1="33" x2="41" y2="33" stroke="#0a0a0a" strokeWidth="2.4" />
      <circle cx="32" cy="33" r="2.5" fill="#0a0a0a" />
      <circle cx="48" cy="33" r="2.5" fill="#0a0a0a" />
      {/* Beak */}
      <polygon points="37,38 43,38 40,44" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
    </svg>
  );
}

/** Handmade die-cut school sticker: Graduation Cap */
export function GradCapStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <polygon points="40,16 72,30 40,44 8,30" fill="#0a0a0a" stroke="#fffefa" strokeWidth="2" />
      <path d="M22 38 V54 Q40 62 58 54 V38 L40 46 Z" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2.2" />
      <line x1="64" y1="34" x2="64" y2="56" stroke="#facc15" strokeWidth="3" />
      <circle cx="64" cy="58" r="4" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
    </svg>
  );
}

/** Handmade die-cut school sticker: A+ Gold Star Badge */
export function APlusStarStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <polygon
        points="40,6 49,26 71,28 54,43 59,65 40,53 21,65 26,43 9,28 31,26"
        fill="#facc15"
        stroke="#0a0a0a"
        strokeWidth="2.8"
      />
      <text
        x="40"
        y="46"
        textAnchor="middle"
        fill="#0a0a0a"
        fontFamily="Courier Prime, monospace"
        fontWeight="bold"
        fontSize="16"
      >
        A+
      </text>
    </svg>
  );
}

/** Handmade die-cut law sticker: Cloth-Bound Law Book */
export function LawBookStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {/* Pages thickness */}
      <rect x="18" y="14" width="46" height="54" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.4" />
      {/* Hardcover front */}
      <rect x="14" y="10" width="46" height="54" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2.6" />
      {/* Spine */}
      <rect x="14" y="10" width="10" height="54" fill="#7f1d1d" stroke="#0a0a0a" strokeWidth="2.4" />
      {/* Gold plate */}
      <rect x="29" y="20" width="24" height="14" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
      <line x1="33" y1="27" x2="49" y2="27" stroke="#0a0a0a" strokeWidth="2.2" />
      {/* Bookmark ribbon */}
      <polygon points="44,64 52,64 52,75 48,70 44,75" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
    </svg>
  );
}

/** Handmade die-cut sticker: Café Coffee Cup */
export function CoffeeCupStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M18 28 H54 L49 62 H23 Z" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2.6" />
      <path d="M54 34 H62 C67 34 67 48 61 48 H52" fill="none" stroke="#0a0a0a" strokeWidth="2.6" />
      <rect x="20" y="38" width="32" height="11" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
      <circle cx="36" cy="43.5" r="3.5" fill="#dc2626" />
      <path d="M29 19 Q27 12 31 9" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40 19 Q38 12 42 9" fill="none" stroke="#0a0a0a" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Handmade die-cut sticker: Advocate Briefcase */
export function LawBriefcaseStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M28 24 V16 H52 V24" fill="none" stroke="#0a0a0a" strokeWidth="3.5" />
      <rect x="12" y="24" width="56" height="40" fill="#0a0a0a" stroke="#0a0a0a" strokeWidth="2" />
      <rect x="15" y="27" width="50" height="16" fill="#7f1d1d" />
      <rect x="35" y="39" width="10" height="9" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.8" />
      <line x1="15" y1="43" x2="65" y2="43" stroke="#facc15" strokeWidth="2.2" />
    </svg>
  );
}

/** Handmade die-cut sticker: Her Red Car */
export function CarStickerSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path
        d="M8 50 V40 L18 36 L28 24 H52 L64 36 H72 V50 Z"
        fill="#dc2626"
        stroke="#0a0a0a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M29 27 H49 L57 36 H22 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
      <circle cx="24" cy="52" r="7" fill="#0a0a0a" />
      <circle cx="24" cy="52" r="2.5" fill="#fffefa" />
      <circle cx="58" cy="52" r="7" fill="#0a0a0a" />
      <circle cx="58" cy="52" r="2.5" fill="#fffefa" />
    </svg>
  );
}

/** Decorative archival paper photo mounting corners for gallery & Polaroid frames */
export function PhotoCorners({
  size = 'md',
  variant = 'ink',
}: {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'ink' | 'crimson' | 'gold';
}) {
  const dimClass =
    size === 'lg'
      ? 'w-6 h-6'
      : size === 'sm'
      ? 'w-3.5 h-3.5'
      : 'w-4.5 h-4.5';

  const fill =
    variant === 'crimson'
      ? '#7f1d1d'
      : variant === 'gold'
      ? '#b45309'
      : '#0a0a0a';

  const trim =
    variant === 'gold' ? '#fef08a' : variant === 'crimson' ? '#facc15' : '#fffefa';

  const cornerSvg = (rotationDeg: number) => (
    <svg
      viewBox="0 0 24 24"
      className={dimClass}
      style={{ transform: `rotate(${rotationDeg}deg)` }}
      aria-hidden="true"
    >
      <polygon points="0,0 24,0 0,24" fill={fill} />
      <line x1="1" y1="21" x2="21" y2="1" stroke={trim} strokeWidth="1.4" opacity="0.85" />
    </svg>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      <span className="absolute top-0 left-0">{cornerSvg(0)}</span>
      <span className="absolute top-0 right-0">{cornerSvg(90)}</span>
      <span className="absolute bottom-0 right-0">{cornerSvg(180)}</span>
      <span className="absolute bottom-0 left-0">{cornerSvg(270)}</span>
    </div>
  );
}

/** Vintage-style distressed rubber ink stamp showing today's current date */
export function VintageDateStamp({
  date = new Date(),
  label = 'BIRTHDAY ISSUE',
  className = '',
}: {
  date?: Date;
  label?: string;
  className?: string;
}) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = date
    .toLocaleDateString('en-US', { month: 'short' })
    .toUpperCase();
  const year = date.getFullYear();

  return (
    <div
      aria-label={`Date stamp ${day} ${month} ${year}`}
      className={`inline-flex flex-col items-center justify-center px-2.5 py-1 border-[2.5px] border-[#991b1b] text-[#991b1b] bg-[#fffefa]/90 select-none pointer-events-none shadow-[1px_1px_0_rgba(153,27,27,0.2)] ${className}`}
      style={{
        transform: 'rotate(-8deg)',
        outline: '1px dashed rgba(153, 27, 27, 0.55)',
        outlineOffset: '-4px',
      }}
    >
      <span className="font-type text-[8px] font-bold uppercase tracking-[0.2em] leading-none opacity-85">
        {label}
      </span>
      <span className="font-type text-[13px] font-bold uppercase tracking-[0.12em] leading-tight mt-0.5 tabular-nums">
        {day} {month} {year}
      </span>
      <span className="font-type text-[7px] uppercase tracking-[0.24em] leading-none opacity-80">
        TABLE NO. 27
      </span>
    </div>
  );
}

/** Classic sculpted crimson wax seal SVG emblem */
export function WaxSealSvg({
  text = '27',
  className = 'w-12 h-12',
}: {
  text?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {/* Scalloped melted wax edge */}
      <path
        d="M40 6 C46 5, 51 9, 57 10 C63 11, 67 16, 70 22 C73 28, 75 34, 73 41 C75 47, 71 54, 67 59 C63 65, 57 71, 50 72 C44 74, 36 74, 30 71 C23 69, 16 65, 13 58 C9 52, 6 46, 8 39 C6 32, 9 25, 14 20 C18 14, 24 9, 31 8 C34 7, 37 6, 40 6 Z"
        fill="#991b1b"
        stroke="#0a0a0a"
        strokeWidth="2.4"
      />
      {/* Embossed inner ring */}
      <circle
        cx="40"
        cy="40"
        r="21"
        fill="#b91c1c"
        stroke="#7f1d1d"
        strokeWidth="2.5"
      />
      <circle
        cx="40"
        cy="40"
        r="17"
        fill="none"
        stroke="#fef2f2"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />
      <text
        x="40"
        y="46"
        textAnchor="middle"
        fill="#fef9c3"
        fontFamily="Courier Prime, monospace"
        fontWeight="bold"
        fontSize="16"
        letterSpacing="1"
      >
        {text}
      </text>
    </svg>
  );
}

/** Subtle hand-drawn torn-paper edge divider for demarcating major sections */
export function PaperTearDivider({
  label,
  flip = false,
  className = '',
}: {
  label?: string;
  flip?: boolean;
  className?: string;
}) {
  return (
    <div
      role="separator"
      aria-label={label || 'Section divider'}
      className={`relative z-10 max-w-[1160px] mx-auto px-5 sm:px-8 my-6 sm:my-10 select-none pointer-events-none ${className}`}
    >
      <div className="relative flex flex-col items-center">
        <svg
          viewBox="0 0 1200 38"
          preserveAspectRatio="none"
          aria-hidden="true"
          className={`w-full h-7 sm:h-9 overflow-visible ${
            flip ? '-scale-x-100' : ''
          }`}
        >
          {/* Soft deckle paper shadow strip */}
          <path
            d="M 4 20 L 42 15 L 78 22 L 122 14 L 164 21 L 210 16 L 256 23 L 304 14 L 348 20 L 395 15 L 442 22 L 492 16 L 542 21 L 588 15 L 636 22 L 684 15 L 732 21 L 780 14 L 828 22 L 876 16 L 926 21 L 974 14 L 1022 22 L 1072 15 L 1120 21 L 1164 16 L 1196 20 L 1196 27 L 1164 23 L 1120 28 L 1072 22 L 1022 28 L 974 21 L 926 28 L 876 23 L 828 29 L 780 21 L 732 28 L 684 22 L 636 29 L 588 22 L 542 28 L 492 23 L 442 29 L 395 22 L 348 27 L 304 21 L 256 29 L 210 23 L 164 28 L 122 21 L 78 28 L 42 22 L 4 27 Z"
            fill="rgba(255, 254, 250, 0.16)"
          />
          {/* Main hand-torn paper fiber contour */}
          <path
            d="M 4 19 L 42 14 L 78 21 L 122 13 L 164 20 L 210 15 L 256 22 L 304 13 L 348 19 L 395 14 L 442 21 L 492 15 L 542 20 L 588 14 L 636 21 L 684 14 L 732 20 L 780 13 L 828 21 L 876 15 L 926 20 L 974 13 L 1022 21 L 1072 14 L 1120 20 L 1164 15 L 1196 19"
            fill="none"
            stroke="rgba(255, 254, 250, 0.56)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Faint golden-ink deckle secondary crease */}
          <path
            d="M 18 25 L 68 20 L 118 26 L 176 21 L 236 27 L 296 19 L 358 26 L 424 21 L 488 26 L 552 20 L 616 26 L 680 19 L 748 25 L 814 21 L 882 26 L 948 19 L 1016 26 L 1084 21 L 1148 25 L 1188 22"
            fill="none"
            stroke="rgba(250, 204, 21, 0.44)"
            strokeWidth="1.1"
            strokeDasharray="16 8 4 8"
            strokeLinecap="round"
          />
        </svg>

        {label && (
          <div className="mt-1.5 flex items-center justify-center gap-3 w-full max-w-md">
            <span
              aria-hidden="true"
              className="flex-1 h-px bg-gradient-to-r from-transparent to-[#facc15]/55"
            />
            <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#fef9c3] drop-shadow-[0_1px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
              {label}
            </span>
            <span
              aria-hidden="true"
              className="flex-1 h-px bg-gradient-to-l from-transparent to-[#facc15]/55"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Shared torn-paper sealed padlock card for locked sections controlled by the Host Admin Panel */
export function PaperTearPadlockCard({
  eyebrow,
  title,
  description,
  sealLabel,
  secondaryMeta,
  onRattle,
}: {
  eyebrow: string;
  title: string;
  description: string;
  sealLabel: string;
  secondaryMeta?: string;
  onRattle?: () => void;
}) {
  const [rattling, setRattling] = useState(false);

  const handleTapLock = () => {
    setRattling(true);
    onRattle?.();
    window.setTimeout(() => setRattling(false), 450);
  };

  return (
    <div className="paper-card-strong ruled-paper border-[3px] border-[#0a0a0a] text-center text-[#0a0a0a] relative max-w-[740px] mx-auto overflow-visible">
      <i className="paper-tape" />

      {/* Top torn-paper edge crest */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden border-b border-dashed border-[#0a0a0a]/25 bg-[#f7f4eb]"
      >
        <svg
          viewBox="0 0 800 28"
          preserveAspectRatio="none"
          className="w-full h-5 block"
        >
          <path
            d="M 0 0 L 800 0 L 800 14 L 774 20 L 748 11 L 720 19 L 692 12 L 664 21 L 636 13 L 608 20 L 580 11 L 550 19 L 522 12 L 494 21 L 466 13 L 436 20 L 408 11 L 380 19 L 352 12 L 324 21 L 296 13 L 268 20 L 240 11 L 210 19 L 182 12 L 154 21 L 126 13 L 98 20 L 70 11 L 40 19 L 16 12 L 0 18 Z"
            fill="#fffefa"
          />
          <path
            d="M 0 18 L 16 12 L 40 19 L 70 11 L 98 20 L 126 13 L 154 21 L 182 12 L 210 19 L 240 11 L 268 20 L 296 13 L 324 21 L 352 12 L 380 19 L 408 11 L 436 20 L 466 13 L 494 21 L 522 12 L 550 19 L 580 11 L 608 20 L 636 13 L 664 21 L 692 12 L 720 19 L 748 11 L 774 20 L 800 14"
            fill="none"
            stroke="#0a0a0a"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="p-6 sm:p-8">
        <button
          type="button"
          onClick={handleTapLock}
          aria-label="Test sealed padlock"
          className="inline-flex items-center justify-center w-20 h-20 bg-[#fef08a] border-2 border-[#0a0a0a] shadow-[3px_4px_0_#0a0a0a] mb-4 p-2 cursor-pointer hover:bg-[#fde047] transition-colors"
        >
          <PadlockSvg unlocked={false} rattle={rattling} />
        </button>

        <span className="block font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#991b1b]">
          {eyebrow}
        </span>
        <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#0a0a0a] mt-1.5 m-0">
          {title}
        </h3>
        <p className="font-hand font-bold text-2xl leading-snug text-[#262626] mt-2 max-w-[34rem] mx-auto m-0">
          {description}
        </p>

        <div className="mt-5 pt-4 border-t border-dashed border-[#0a0a0a]/25 flex flex-wrap items-center justify-center gap-3 font-type text-[11px] font-bold uppercase tracking-wider text-[#0a0a0a]">
          <span className="text-[#991b1b]">{sealLabel}</span>
          {secondaryMeta && (
            <>
              <span aria-hidden="true" className="text-[#525252]">
                ·
              </span>
              <span className="text-[#262626]">{secondaryMeta}</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom jagged paper-tear edge */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden border-t border-dashed border-[#0a0a0a]/25 bg-[#f7f4eb]"
      >
        <svg
          viewBox="0 0 800 24"
          preserveAspectRatio="none"
          className="w-full h-4 block"
        >
          <path
            d="M 0 8 L 28 16 L 58 7 L 88 15 L 118 8 L 148 16 L 178 7 L 208 15 L 238 8 L 268 16 L 298 7 L 328 15 L 358 8 L 388 16 L 418 7 L 448 15 L 478 8 L 508 16 L 538 7 L 568 15 L 598 8 L 628 16 L 658 7 L 688 15 L 718 8 L 748 16 L 776 8 L 800 14"
            fill="none"
            stroke="#991b1b"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="10 6"
          />
        </svg>
      </div>
    </div>
  );
}

/** Handmade die-cut lawyer woman mascot sticker */
export function LawyerWomanStickerSvg({
  className = 'w-14 h-14',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 92 92" className={className} aria-hidden="true">
      {/* Cream die-cut sticker backing */}
      <rect
        x="8"
        y="6"
        width="76"
        height="80"
        fill="#fffefa"
        stroke="#0a0a0a"
        strokeWidth="2.6"
      />
      {/* Warm gold badge halo behind counsel */}
      <circle
        cx="46"
        cy="38"
        r="24"
        fill="#fef08a"
        stroke="#0a0a0a"
        strokeWidth="1.6"
        strokeDasharray="3 2"
      />
      {/* Hair bun & hairpin */}
      <circle cx="46" cy="14" r="8.5" fill="#1c1917" stroke="#0a0a0a" strokeWidth="2" />
      <line x1="34" y1="12" x2="58" y2="16" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="59" cy="16" r="2.2" fill="#facc15" stroke="#0a0a0a" strokeWidth="1" />
      {/* Back hair */}
      <path
        d="M31 28 C31 16, 61 16, 61 28 L63 44 C56 47, 36 47, 29 44 Z"
        fill="#1c1917"
        stroke="#0a0a0a"
        strokeWidth="2"
      />
      {/* Head */}
      <circle cx="46" cy="31" r="12.5" fill="#fde6d2" stroke="#0a0a0a" strokeWidth="2" />
      {/* Bangs */}
      <path
        d="M34 27 Q42 19 49 23 Q55 20 58 27 Q51 23 46 25 Q40 23 34 27 Z"
        fill="#1c1917"
      />
      {/* Stylish gold glasses & eyes */}
      <circle cx="41" cy="31.5" r="4" fill="#fffefa" fillOpacity="0.4" stroke="#b45309" strokeWidth="1.6" />
      <circle cx="51" cy="31.5" r="4" fill="#fffefa" fillOpacity="0.4" stroke="#b45309" strokeWidth="1.6" />
      <line x1="45" y1="31.5" x2="47" y2="31.5" stroke="#b45309" strokeWidth="1.5" />
      <circle cx="41" cy="31.5" r="1.5" fill="#0a0a0a" />
      <circle cx="51" cy="31.5" r="1.5" fill="#0a0a0a" />
      {/* Warm smile & cheeks */}
      <circle cx="37.5" cy="35" r="1.8" fill="#fca5a5" opacity="0.7" />
      <circle cx="54.5" cy="35" r="1.8" fill="#fca5a5" opacity="0.7" />
      <path d="M43 37 Q46 40 49 37" fill="none" stroke="#991b1b" strokeWidth="1.7" strokeLinecap="round" />

      {/* Advocate black robe & crimson lapel */}
      <path
        d="M27 68 L32 46 Q46 42 60 46 L65 68 Z"
        fill="#111111"
        stroke="#0a0a0a"
        strokeWidth="2.2"
      />
      {/* Crimson stole / sash */}
      <path d="M36 45 L42 67 L45 67 L41 45 Z" fill="#dc2626" />
      <path d="M56 45 L50 67 L47 67 L51 45 Z" fill="#dc2626" />
      {/* White advocate collar & bands (jabots) */}
      <polygon points="41,44 51,44 46,49" fill="#fffefa" stroke="#0a0a0a" strokeWidth="1.2" />
      <rect x="42.5" y="47" width="3" height="9" fill="#fffefa" stroke="#0a0a0a" strokeWidth="1.1" />
      <rect x="46.5" y="47" width="3" height="9" fill="#fffefa" stroke="#0a0a0a" strokeWidth="1.1" />

      {/* Left hand holding mini golden scales */}
      <line x1="23" y1="34" x2="23" y2="57" stroke="#b45309" strokeWidth="2.2" />
      <line x1="15" y1="36" x2="31" y2="36" stroke="#b45309" strokeWidth="2.2" />
      <path d="M15 36 L12 45 L18 45 Z" fill="none" stroke="#0a0a0a" strokeWidth="1.2" />
      <path d="M11 45 Q15 49 19 45 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.2" />
      <path d="M31 36 L28 45 L34 45 Z" fill="none" stroke="#0a0a0a" strokeWidth="1.2" />
      <path d="M27 45 Q31 49 35 45 Z" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.2" />
      <circle cx="24" cy="56" r="3" fill="#fde6d2" stroke="#0a0a0a" strokeWidth="1.5" />

      {/* Right hand holding mini gavel */}
      <g transform="rotate(24 68 50)">
        <rect x="66" y="42" width="3.5" height="17" fill="#78350f" stroke="#0a0a0a" strokeWidth="1.4" />
        <rect x="61" y="37" width="13.5" height="7" fill="#dc2626" stroke="#0a0a0a" strokeWidth="1.6" />
        <rect x="61" y="37" width="2.5" height="7" fill="#facc15" />
        <rect x="72" y="37" width="2.5" height="7" fill="#facc15" />
      </g>
      <circle cx="67" cy="56" r="3" fill="#fde6d2" stroke="#0a0a0a" strokeWidth="1.5" />

      {/* Bottom gold banner */}
      <rect x="13" y="69" width="66" height="13" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
      <text
        x="46"
        y="78.5"
        textAnchor="middle"
        fill="#0a0a0a"
        fontFamily="Courier Prime, monospace"
        fontWeight="bold"
        fontSize="8.5"
        letterSpacing="1.2"
      >
        COUNSEL
      </text>
    </svg>
  );
}





