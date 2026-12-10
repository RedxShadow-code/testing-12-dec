import React, { useEffect, useId, useRef, useState } from 'react';
import { spawnWaxShatter } from '../lib/waxShatterCanvas';

export interface MoltenWaxSealProps {
  text?: string;
  subText?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'crimson' | 'gold' | 'charcoal';
  locked?: boolean;
  pouring?: boolean;
  cracking?: boolean;
  interactive?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<MoltenWaxSealProps['size']>, string> = {
  xs: 'w-9 h-9',
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
};

const PALETTE_MAP: Record<
  NonNullable<MoltenWaxSealProps['variant']>,
  {
    outerDark: string;
    outerMid: string;
    moltenGlow: string;
    innerRing: string;
    rimBorder: string;
    textFill: string;
  }
> = {
  crimson: {
    outerDark: '#6b0f13',
    outerMid: '#a51c1c',
    moltenGlow: '#f97316',
    innerRing: '#b91c1c',
    rimBorder: '#7f1d1d',
    textFill: '#fef9c3',
  },
  gold: {
    outerDark: '#78350f',
    outerMid: '#b45309',
    moltenGlow: '#fde047',
    innerRing: '#ca8a04',
    rimBorder: '#713f12',
    textFill: '#fffefa',
  },
  charcoal: {
    outerDark: '#171717',
    outerMid: '#262626',
    moltenGlow: '#dc2626',
    innerRing: '#0a0a0a',
    rimBorder: '#404040',
    textFill: '#facc15',
  },
};

/**
 * Interactive Wax Seal with an animated SVG filter (feTurbulence + feDisplacementMap)
 * depicting molten wax pouring onto the paper and hardening into an embossed seal,
 * plus 3D splitting fracture halves and physical canvas 3D shard shatter on break.
 */
export function MoltenWaxSeal({
  text = '27',
  subText,
  size = 'md',
  variant = 'crimson',
  locked = false,
  pouring = true,
  cracking = false,
  interactive = false,
  onClick,
  ariaLabel,
  title,
  className = '',
}: MoltenWaxSealProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `wax-pour-${uid}`;
  const gradId = `wax-grad-${uid}`;
  const sheenId = `wax-sheen-${uid}`;
  const clipLeftId = `wax-left-${uid}`;
  const clipRightId = `wax-right-${uid}`;
  const [pourKey, setPourKey] = useState(1);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const prevCrackingRef = useRef(false);

  const pal = PALETTE_MAP[variant];
  const dim = SIZE_MAP[size];

  useEffect(() => {
    const wasCracking = prevCrackingRef.current;
    prevCrackingRef.current = cracking;
    if (cracking && !wasCracking) {
      const el = wrapRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          spawnWaxShatter({
            originX: rect.left + rect.width / 2,
            originY: rect.top + rect.height / 2,
            radius: Math.max(20, rect.width * 0.44),
            variant,
          });
        }
      }
    }
  }, [cracking, variant]);

  const handleTrigger = (e?: React.MouseEvent<HTMLButtonElement>) => {
    setPourKey((k) => k + 1);
    if (e && onClick) {
      onClick(e);
    }
  };

  const sealMarkup = (
    <>
      <g filter={`url(#${filterId})`}>
        <path
          d="M48 8 C56 7, 62 12, 69 13 C76 15, 81 21, 84 28 C88 35, 90 43, 87 51 C90 59, 85 67, 79 73 C74 80, 67 86, 58 87 C51 90, 42 90, 35 86 C26 84, 18 78, 14 70 C9 63, 7 54, 10 46 C7 38, 11 29, 17 23 C22 16, 29 10, 38 9 C41 8, 45 8, 48 8 Z"
          fill={`url(#${gradId})`}
          stroke="#0a0a0a"
          strokeWidth="2.4"
        />
        <circle
          cx="82"
          cy="79"
          r="4.2"
          fill={pal.outerMid}
          stroke="#0a0a0a"
          strokeWidth="1.8"
        />
      </g>

      <circle
        cx="48"
        cy="48"
        r="27"
        fill={`url(#${sheenId})`}
        pointerEvents="none"
      />

      <circle
        cx="48"
        cy="48"
        r="24"
        fill={pal.innerRing}
        stroke={pal.rimBorder}
        strokeWidth="2.8"
      />
      <circle
        cx="48"
        cy="48"
        r="19.5"
        fill="none"
        stroke="#fef2f2"
        strokeOpacity="0.48"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />

      {locked ? (
        <g transform="translate(48 48)">
          <path
            d="M-6 -2 V-6 A6 6 0 0 1 6 -6 V-2"
            fill="none"
            stroke={pal.textFill}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="-8.5"
            y="-2"
            width="17"
            height="12"
            rx="1.5"
            fill={pal.textFill}
            stroke="#0a0a0a"
            strokeWidth="1.4"
          />
          <circle cx="0" cy="4" r="1.8" fill={pal.innerRing} />
          {text && (
            <text
              x="0"
              y="18.5"
              textAnchor="middle"
              fill={pal.textFill}
              fontFamily="Courier Prime, monospace"
              fontWeight="bold"
              fontSize="7.5"
              letterSpacing="0.8"
            >
              {text}
            </text>
          )}
        </g>
      ) : (
        <g>
          <text
            x="48"
            y={subText ? '48' : '53'}
            textAnchor="middle"
            fill={pal.textFill}
            fontFamily="Courier Prime, monospace"
            fontWeight="bold"
            fontSize={text.length > 4 ? '10.5' : text.length > 2 ? '13' : '18'}
            letterSpacing="0.8"
          >
            {text}
          </text>
          {subText && (
            <text
              x="48"
              y="60"
              textAnchor="middle"
              fill={pal.textFill}
              fillOpacity="0.88"
              fontFamily="Courier Prime, monospace"
              fontWeight="bold"
              fontSize="6.5"
              letterSpacing="1.2"
            >
              {subText}
            </text>
          )}
        </g>
      )}
    </>
  );

  const svgContent = (
    <div
      ref={wrapRef}
      className={`relative inline-flex items-center justify-center wax-seal-3d-wrap ${
        cracking ? 'anim-wax-crack' : ''
      }`}
    >
      <svg
        viewBox="0 0 96 96"
        className={`overflow-visible select-none ${dim}`}
        aria-hidden={onClick ? undefined : true}
      >
        <defs>
          <filter id={filterId} x="-24%" y="-24%" width="148%" height="148%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency={pouring && !cracking ? '0.095 0.095' : '0.018 0.018'}
              numOctaves="2"
              seed={(pourKey % 17) + 3}
              result="waxNoise"
            >
              {pouring && !cracking && (
                <animate
                  key={`turb-${pourKey}`}
                  attributeName="baseFrequency"
                  values="0.11 0.11;0.055 0.055;0.02 0.02"
                  dur="1.55s"
                  repeatCount="1"
                  fill="freeze"
                />
              )}
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              in2="waxNoise"
              scale={pouring && !cracking ? 15 : 1.2}
              xChannelSelector="R"
              yChannelSelector="G"
              result="meltedWax"
            >
              {pouring && !cracking && (
                <animate
                  key={`disp-${pourKey}`}
                  attributeName="scale"
                  values="18;10;3.5;1.2"
                  dur="1.55s"
                  repeatCount="1"
                  fill="freeze"
                />
              )}
            </feDisplacementMap>
            <feDropShadow
              dx="1.5"
              dy="2.5"
              stdDeviation="1.4"
              floodColor="#0a0a0a"
              floodOpacity="0.45"
            />
          </filter>

          <radialGradient id={gradId} cx="38%" cy="34%" r="68%">
            <stop offset="0%" stopColor={pal.moltenGlow}>
              {pouring && !cracking && (
                <animate
                  key={`stop0-${pourKey}`}
                  attributeName="stop-color"
                  values={`${pal.moltenGlow};${pal.outerMid};${pal.innerRing}`}
                  dur="1.65s"
                  repeatCount="1"
                  fill="freeze"
                />
              )}
            </stop>
            <stop offset="52%" stopColor={pal.outerMid} />
            <stop offset="100%" stopColor={pal.outerDark} />
          </radialGradient>

          <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
          </linearGradient>

          {/* Jagged diagonal fracture clip paths for 3D wax splitting halves */}
          <clipPath id={clipLeftId}>
            <polygon points="-16,-16 52,-16 44,24 58,44 41,66 50,112 -16,112" />
          </clipPath>
          <clipPath id={clipRightId}>
            <polygon points="52,-16 112,-16 112,112 50,112 41,66 58,44 44,24" />
          </clipPath>
        </defs>

        {cracking ? (
          <>
            {/* Left & Right 3D fracturing wax halves splitting apart */}
            <g clipPath={`url(#${clipLeftId})`} className="wax-crack-half-left">
              {sealMarkup}
            </g>
            <g clipPath={`url(#${clipRightId})`} className="wax-crack-half-right">
              {sealMarkup}
            </g>

            {/* Golden/Parchment jagged crack flash seams */}
            <path
              d="M52 2 L44 24 L58 44 L41 66 L50 96 M14 42 L44 46 L76 32 M22 72 L48 52 L84 62"
              fill="none"
              stroke="#fef08a"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="wax-crack-fissure"
            />
            <path
              d="M52 2 L44 24 L58 44 L41 66 L50 96 M14 42 L44 46 L76 32"
              fill="none"
              stroke="#fffefa"
              strokeWidth="1.9"
              strokeLinecap="round"
              className="wax-crack-fissure"
            />
          </>
        ) : (
          sealMarkup
        )}
      </svg>
    </div>
  );

  if (onClick || interactive) {
    return (
      <button
        type="button"
        onClick={handleTrigger}
        title={title || 'Press wax seal'}
        aria-label={ariaLabel || `Wax seal ${text}`}
        className={`wax-seal-3d-btn inline-flex items-center justify-center bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#facc15] ${className}`}
      >
        {svgContent}
      </button>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center select-none pointer-events-none ${className}`}
      title={title}
    >
      {svgContent}
    </span>
  );
}
