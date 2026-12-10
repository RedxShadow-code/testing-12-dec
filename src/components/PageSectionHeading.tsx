import React from 'react';

interface PageSectionHeadingProps {
  id?: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  topMeta?: string;
  topMetaNode?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Hand-drawn editorial section heading used to demarcate major chapters
 * of the Table No. 27 experience across the dark starry desk.
 */
export function PageSectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  topMeta,
  topMetaNode,
  compact = false,
  className = '',
}: PageSectionHeadingProps) {
  return (
    <header
      id={id}
      className={`relative z-20 max-w-[960px] mx-auto px-5 text-center select-none ${
        compact ? 'pt-[5.25rem] sm:pt-14 pb-2' : 'pt-4 pb-3'
      } ${className}`}
    >
      {topMetaNode ? (
        <div className="mb-1.5 flex justify-center relative z-30">
          {topMetaNode}
        </div>
      ) : (
        topMeta && (
          <div className="mb-1.5 flex justify-center">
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
              <span>{topMeta}</span>
            </span>
          </div>
        )
      )}

      <div
        className="relative inline-block px-4 py-3 sm:px-8 sm:py-4"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(6, 5, 10, 0.72) 0%, rgba(6, 5, 10, 0.34) 55%, transparent 78%)',
        }}
      >
        <div className="flex items-center justify-center gap-3">
          <span
            aria-hidden="true"
            className="hidden sm:block w-8 h-px bg-gradient-to-r from-transparent to-[#facc15]/75"
          />
          <span className="font-type text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
            {eyebrow}
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:block w-8 h-px bg-gradient-to-l from-transparent to-[#facc15]/75"
          />
        </div>

        <h2
          className={`font-hand font-bold leading-none text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] mt-1.5 mb-0 text-balance ${
            compact
              ? 'text-[clamp(2.1rem,6.5vw,3.15rem)]'
              : 'text-[clamp(2.45rem,7.5vw,3.8rem)]'
          }`}
        >
          {title}
        </h2>

        {/* Hand-drawn fountain-pen ink underline flourish */}
        <svg
          viewBox="0 0 240 16"
          aria-hidden="true"
          className="w-40 sm:w-52 h-3.5 mx-auto mt-1.5 overflow-visible"
        >
          <path
            d="M 6 9 Q 62 3, 120 8 T 234 7"
            fill="none"
            stroke="#facc15"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 32 13 Q 118 9, 206 12"
            fill="none"
            stroke="#dc2626"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="10 5"
          />
        </svg>

        {subtitle && (
          <p className="font-hand font-bold text-xl sm:text-2xl leading-snug text-white/95 mt-1.5 mb-0 max-w-[36rem] mx-auto drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            {subtitle}
          </p>
        )}
      </div>
    </header>
  );
}
