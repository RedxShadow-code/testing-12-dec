import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  THREAD_CHARMS,
  type ChapterHighlightMap,
} from '../lib/filmExperience';
import { soundEngine } from '../lib/sound';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { ScrambleTextReveal, SplitTextReveal } from './KineticText';

export type ChapterBridgeVariant =
  | 'receipt-pull'
  | 'tablecloth-corner'
  | 'clasp-latch'
  | 'mic-cue'
  | 'cinema-stub'
  | 'wax-seal'
  | 'toll-ticket'
  | 'candle-ribbon';

interface ChapterBridgeProps {
  id?: string;
  chapter: string;
  title: string;
  cue: string;
  tone?: 'parchment' | 'red' | 'charcoal' | 'gold';
  variant?: ChapterBridgeVariant;
  storyLine?: string;
  whisper?: string;
  recipientName?: string;
  ownerName?: string;
  chapterIndex?: number;
  kept?: boolean;
  onToggleKeep?: () => void;
  finaleSummaryLine?: string;
  keptChapters?: Record<string, boolean>;
  highlights?: ChapterHighlightMap;
}

const TONE_MAP = {
  parchment: {
    wrap: 'bg-[#ebe5d8] text-[#171412] border-[#0a0a0a]/20',
    kicker: 'text-[#991b1b]',
    cue: 'text-[#57534e]',
    story: 'text-[#292524]',
    hairline: 'bg-[#0a0a0a]/20',
    glowBg:
      'radial-gradient(ellipse at 25% 50%, rgba(250, 204, 21, 0.22) 0%, transparent 65%)',
    noteCard:
      'bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] shadow-[4px_5px_0_rgba(10,10,10,0.82)]',
    keepOff:
      'bg-[#fffefa] hover:bg-[#fef9c3] text-[#0a0a0a] border-[#0a0a0a]',
    keepOn: 'bg-[#dc2626] text-white border-[#0a0a0a]',
  },
  red: {
    wrap: 'bg-[#7f1d1d] text-white border-[#0a0a0a]',
    kicker: 'text-[#fde047]',
    cue: 'text-[#fef9c3]/85',
    story: 'text-[#fef9c3]',
    hairline: 'bg-[#facc15]/35',
    glowBg:
      'radial-gradient(ellipse at 70% 45%, rgba(250, 204, 21, 0.16) 0%, transparent 68%)',
    noteCard:
      'bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] shadow-[4px_5px_0_rgba(0,0,0,0.65)]',
    keepOff:
      'bg-black/30 hover:bg-black/50 text-[#fef9c3] border-[#facc15]/60',
    keepOn: 'bg-[#facc15] text-[#0a0a0a] border-[#0a0a0a]',
  },
  charcoal: {
    wrap: 'bg-[#171513] text-[#fffefa] border-[#0a0a0a]',
    kicker: 'text-[#facc15]',
    cue: 'text-[#d6d3d1]',
    story: 'text-[#fef9c3]',
    hairline: 'bg-[#facc15]/30',
    glowBg:
      'radial-gradient(ellipse at 50% 40%, rgba(220, 38, 38, 0.18) 0%, transparent 72%)',
    noteCard:
      'bg-[#0a0a0a] border-2 border-[#facc15]/75 text-[#fef9c3] shadow-[4px_5px_0_rgba(250,204,21,0.28)]',
    keepOff:
      'bg-white/10 hover:bg-white/20 text-[#fef9c3] border-[#facc15]/55',
    keepOn: 'bg-[#facc15] text-[#0a0a0a] border-[#0a0a0a]',
  },
  gold: {
    wrap: 'bg-[#facc15] text-[#0a0a0a] border-[#0a0a0a]',
    kicker: 'text-[#991b1b]',
    cue: 'text-[#292524]',
    story: 'text-[#1c1917]',
    hairline: 'bg-[#0a0a0a]/25',
    glowBg:
      'radial-gradient(ellipse at 30% 50%, rgba(255, 255, 255, 0.35) 0%, transparent 65%)',
    noteCard:
      'bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] shadow-[4px_5px_0_rgba(10,10,10,0.88)]',
    keepOff:
      'bg-[#fffefa] hover:bg-[#fefce8] text-[#0a0a0a] border-[#0a0a0a]',
    keepOn: 'bg-[#0a0a0a] text-[#facc15] border-[#0a0a0a]',
  },
};

export function ChapterBridge({
  id,
  chapter,
  title,
  cue,
  tone = 'parchment',
  variant = 'receipt-pull',
  storyLine,
  whisper,
  recipientName,
  ownerName,
  chapterIndex = 0,
  kept = false,
  onToggleKeep,
  finaleSummaryLine,
  keptChapters = {},
  highlights = {},
}: ChapterBridgeProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.94', 'center 0.54'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 165,
    damping: 28,
    mass: 0.28,
  });

  // Smooth scroll-driven choreography
  const cardOpacity = useTransform(smooth, [0.08, 0.78], [0, 1]);
  const cardY = useTransform(smooth, [0.08, 0.82], [26, 0]);
  const cardRotate = useTransform(
    smooth,
    [0.08, 0.85],
    [chapterIndex % 2 === 0 ? -3.2 : 3.2, chapterIndex % 2 === 0 ? -1.1 : 1.1]
  );

  const clothX = useTransform(smooth, [0, 1], [0, 34]);
  const clothY = useTransform(smooth, [0, 1], [0, -18]);
  const claspLeftX = useTransform(smooth, [0.1, 0.9], [0, -20]);
  const claspRightX = useTransform(smooth, [0.1, 0.9], [0, 20]);
  const sprocketGlideX = useTransform(smooth, [0, 1], [-32, 32]);
  const sealRotate = useTransform(smooth, [0, 0.9], [-16, 0]);
  const sealScale = useTransform(smooth, [0, 0.9], [1.08, 0.98]);
  const beamScaleX = useTransform(smooth, [0.05, 0.95], [0.12, 1]);
  const waveScale = useTransform(smooth, [0.1, 0.88], [0.4, 1]);

  const palette = TONE_MAP[tone];

  const renderKeepButton = () =>
    onToggleKeep ? (
      <button
        type="button"
        onClick={() => {
          soundEngine.playBookmarkKeep(chapterIndex);
          onToggleKeep();
        }}
        aria-pressed={kept}
        className={`border-2 font-type text-[10px] font-bold uppercase tracking-wider px-3.5 py-1.5 cursor-pointer transition-colors min-h-[40px] shrink-0 whitespace-nowrap ${
          kept ? palette.keepOn : palette.keepOff
        }`}
      >
        {kept ? '♥ Saved to Thread' : '♡ Save Moment'}
      </button>
    ) : null;

  const renderWhisperNote = (
    badgeLabel: string,
    extraClass = ''
  ) => {
    if (!whisper) return null;
    return (
      <motion.aside
        style={
          prefersReduced
            ? undefined
            : {
                opacity: cardOpacity,
                y: cardY,
                rotate: cardRotate,
              }
        }
        className={`relative p-4 sm:p-5 text-left ${palette.noteCard} ${extraClass}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-dashed border-current/25">
          <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.18em] opacity-75">
            {badgeLabel}
          </span>
          <span className="font-type text-[9px] uppercase tracking-[0.14em] opacity-60">
            Table No. 27
          </span>
        </div>
        <p className="font-hand font-bold text-xl sm:text-[1.35rem] leading-snug m-0">
          {whisper}
        </p>
        {(ownerName || recipientName) && (
          <span className="block font-type text-[9.5px] uppercase tracking-[0.16em] opacity-70 mt-2.5 text-right">
            {ownerName
              ? `— tucked here by ${ownerName}`
              : `Threaded for ${recipientName}`}
          </span>
        )}
      </motion.aside>
    );
  };

  // Layout 1: Asymmetric Editorial Split (Café Check Receipt & Midnight Highway Pass)
  if (variant === 'receipt-pull' || variant === 'toll-ticket') {
    const isReceipt = variant === 'receipt-pull';
    return (
      <div
        id={id}
        ref={ref}
        className={`relative w-full border-b-2 py-12 sm:py-14 px-5 overflow-hidden scroll-mt-6 ${palette.wrap}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: palette.glowBg }}
        />

        {/* Subtle espresso ring watermark on café receipt interlude */}
        {isReceipt && (
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute -left-8 bottom-2 w-40 h-40 opacity-[0.08]"
          >
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke="#78350f"
              strokeWidth="4"
              strokeDasharray="160 18 45 12"
            />
            <circle
              cx="63"
              cy="58"
              r="40"
              fill="none"
              stroke="#991b1b"
              strokeWidth="1.5"
            />
          </svg>
        )}

        <div className="relative z-10 max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-[1.35fr_0.95fr] gap-8 items-center">
          <div className="text-left space-y-3">
            <div className="flex items-center gap-3">
              <span
                className={`font-type text-[10.5px] font-bold uppercase tracking-[0.2em] ${palette.kicker}`}
              >
                <ScrambleTextReveal text={chapter} durationMs={520} interactive />
              </span>
              <span
                aria-hidden="true"
                className={`flex-1 max-w-[90px] h-px ${palette.hairline}`}
              />
              <span
                className={`font-type text-[10px] uppercase tracking-[0.14em] ${palette.cue}`}
              >
                {cue} ↓
              </span>
            </div>

            <SplitTextReveal
              as="h2"
              text={title}
              staggerMs={20}
              className="font-hand font-bold text-4xl sm:text-5xl leading-[0.98] m-0 text-balance"
            />

            {!isReceipt && (
              <motion.div
                aria-hidden="true"
                style={prefersReduced ? undefined : { scaleX: beamScaleX }}
                className="origin-left h-1.5 w-full max-w-sm bg-gradient-to-r from-[#dc2626] via-[#facc15] to-transparent"
              />
            )}

            {storyLine && (
              <p
                className={`font-hand font-bold text-[1.45rem] sm:text-[1.65rem] leading-[1.22] max-w-2xl pt-1 ${palette.story}`}
              >
                “{storyLine}”
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              {renderKeepButton()}
              {finaleSummaryLine && (
                <span
                  className={`font-type text-[10.5px] uppercase tracking-[0.14em] ${palette.kicker}`}
                >
                  ♥ {finaleSummaryLine}
                </span>
              )}
            </div>
          </div>

          {renderWhisperNote(
            isReceipt ? 'Guest Check · Order #0027' : 'Midnight Pass · 11:55 PM',
            isReceipt
              ? 'border-t-[4px] border-t-[#dc2626]'
              : 'border-l-[4px] border-l-[#facc15]'
          )}
        </div>
      </div>
    );
  }

  // Layout 2: Checkered Tablecloth Lift OR Analogue Cue Sheet
  if (variant === 'tablecloth-corner' || variant === 'mic-cue') {
    const isCloth = variant === 'tablecloth-corner';
    return (
      <div
        id={id}
        ref={ref}
        className={`relative w-full border-b-2 py-12 sm:py-14 px-5 overflow-hidden scroll-mt-6 ${palette.wrap}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: palette.glowBg }}
        />

        {/* Peeling checkered cloth corner for Photo Table */}
        {isCloth && (
          <motion.div
            aria-hidden="true"
            style={prefersReduced ? undefined : { x: clothX, y: clothY }}
            className="pointer-events-none absolute -top-6 -right-6 w-36 h-36 rotate-12 border-2 border-[#0a0a0a] shadow-[-4px_6px_0_rgba(0,0,0,0.45)] opacity-90"
            initial={false}
          >
            <div
              className="w-full h-full"
              style={{
                background:
                  'conic-gradient(#dc2626 25%, #fffefa 0 50%, #dc2626 0 75%, #fffefa 0) 0 0 / 24px 24px',
              }}
            />
          </motion.div>
        )}

        <div className="relative z-10 max-w-5xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="flex-1 text-left space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`font-type text-[10.5px] font-bold uppercase tracking-[0.2em] ${palette.kicker}`}
              >
                <ScrambleTextReveal text={chapter} durationMs={520} interactive />
              </span>
              <span className="font-type text-[10px] opacity-50">/</span>
              <span
                className={`font-type text-[10px] uppercase tracking-[0.14em] ${palette.cue}`}
              >
                {cue} ↓
              </span>
            </div>

            <SplitTextReveal
              as="h2"
              text={title}
              staggerMs={20}
              className="font-hand font-bold text-4xl sm:text-5xl leading-[0.98] m-0 text-balance"
            />

            {/* Analogue studio waveform ornament on mic-cue */}
            {!isCloth && (
              <div
                aria-hidden="true"
                className="flex items-end gap-1.5 h-6 pt-1"
              >
                {[0.45, 0.9, 0.65, 1, 0.55, 0.85, 0.4, 0.75, 0.5].map(
                  (h, idx) => (
                    <motion.span
                      key={idx}
                      style={
                        prefersReduced
                          ? { height: `${Math.round(h * 22)}px` }
                          : {
                              height: `${Math.round(h * 22)}px`,
                              scaleY: waveScale,
                            }
                      }
                      className="origin-bottom w-1 bg-[#0a0a0a]/75 block"
                    />
                  )
                )}
                <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b] ml-2">
                  Tape B · Unscripted
                </span>
              </div>
            )}

            {storyLine && (
              <p
                className={`font-hand font-bold text-[1.45rem] sm:text-[1.65rem] leading-[1.22] max-w-2xl ${palette.story}`}
              >
                “{storyLine}”
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              {renderKeepButton()}
              {finaleSummaryLine && (
                <span
                  className={`font-type text-[10.5px] uppercase tracking-[0.14em] ${palette.kicker}`}
                >
                  ♥ {finaleSummaryLine}
                </span>
              )}
            </div>
          </div>

          <div className="md:w-[340px] shrink-0">
            {renderWhisperNote(
              isCloth ? 'Table Margin Note' : 'Witness Cue Card'
            )}
          </div>
        </div>
      </div>
    );
  }

  // Layout 3: 35mm Film Strip & Lightbox Interlude
  if (variant === 'cinema-stub') {
    return (
      <div
        id={id}
        ref={ref}
        className={`relative w-full border-b-2 overflow-hidden scroll-mt-6 ${palette.wrap}`}
      >
        {/* Top scrolling 35mm sprocket perforation track */}
        <div className="w-full overflow-hidden py-2 bg-[#0a0a0a] border-b border-white/10">
          <motion.div
            aria-hidden="true"
            style={prefersReduced ? undefined : { x: sprocketGlideX }}
            className="film-sprocket-bar w-[112%] -ml-[6%] h-2.5 opacity-85"
          />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-5 py-11 sm:py-13 grid grid-cols-1 md:grid-cols-[1.3fr_0.9fr] gap-8 items-center">
          <div className="text-left space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
                <ScrambleTextReveal text={chapter} durationMs={520} interactive />
              </span>
              <span aria-hidden="true" className="w-8 h-px bg-[#facc15]/45" />
              <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#d6d3d1]">
                {cue} ↓
              </span>
            </div>

            <SplitTextReveal
              as="h2"
              text={title}
              staggerMs={20}
              className="font-hand font-bold text-4xl sm:text-5xl leading-[0.98] text-white m-0 text-balance"
            />

            {storyLine && (
              <p className="font-hand font-bold text-[1.45rem] sm:text-[1.65rem] leading-[1.22] text-[#fef9c3] max-w-2xl">
                “{storyLine}”
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              {renderKeepButton()}
              {finaleSummaryLine && (
                <span className="font-type text-[10.5px] uppercase tracking-[0.14em] text-[#facc15]">
                  ♥ {finaleSummaryLine}
                </span>
              )}
            </div>
          </div>

          {renderWhisperNote(
            '35mm Admit One · Contact Print',
            'border-dashed border-[#facc15]'
          )}
        </div>

        {/* Bottom scrolling 35mm sprocket perforation track */}
        <div className="w-full overflow-hidden py-2 bg-[#0a0a0a] border-t border-white/10">
          <motion.div
            aria-hidden="true"
            style={prefersReduced ? undefined : { x: claspLeftX }}
            className="film-sprocket-bar w-[112%] -ml-[6%] h-2.5 opacity-85"
          />
        </div>
      </div>
    );
  }

  // Layout 4: Archival Gatefold (Brass Clasps or Crimson Wax Seal)
  if (variant === 'clasp-latch' || variant === 'wax-seal') {
    const isSeal = variant === 'wax-seal';
    return (
      <div
        id={id}
        ref={ref}
        className={`relative w-full border-b-2 py-12 sm:py-14 px-5 overflow-hidden scroll-mt-6 ${palette.wrap}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: palette.glowBg }}
        />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-5">
          {/* Interactive / Scroll-Driven Seal or Parting Clasps Centerpiece */}
          <div className="flex items-center justify-center gap-4">
            <span
              aria-hidden="true"
              className={`flex-1 max-w-[140px] h-px ${palette.hairline}`}
            />
            {isSeal ? (
              <motion.div
                style={
                  prefersReduced
                    ? undefined
                    : { rotate: sealRotate, scale: sealScale }
                }
                className="shrink-0"
              >
                <MoltenWaxSeal
                  text="FOLIO"
                  subText="OPEN"
                  locked={false}
                  size="sm"
                  variant="crimson"
                  title="Chambers wax seal opening as you scroll"
                />
              </motion.div>
            ) : (
              <div className="flex items-center gap-2">
                <motion.span
                  style={prefersReduced ? undefined : { x: claspLeftX }}
                  className="inline-block w-7 h-3 bg-[#facc15] border-2 border-[#0a0a0a] shadow-[1px_2px_0_#0a0a0a]"
                  aria-hidden="true"
                />
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
                  Unlatched
                </span>
                <motion.span
                  style={prefersReduced ? undefined : { x: claspRightX }}
                  className="inline-block w-7 h-3 bg-[#0a0a0a] border-2 border-[#0a0a0a] shadow-[1px_2px_0_rgba(0,0,0,0.25)]"
                  aria-hidden="true"
                />
              </div>
            )}
            <span
              aria-hidden="true"
              className={`flex-1 max-w-[140px] h-px ${palette.hairline}`}
            />
          </div>

          <div className="space-y-2">
            <span
              className={`block font-type text-[10.5px] font-bold uppercase tracking-[0.22em] ${palette.kicker}`}
            >
              <ScrambleTextReveal text={chapter} durationMs={520} interactive />
              <span className="mx-2 opacity-50">·</span>
              <span>{cue} ↓</span>
            </span>

            <SplitTextReveal
              as="h2"
              text={title}
              staggerMs={20}
              className="font-hand font-bold text-4xl sm:text-5xl leading-[0.98] m-0 text-balance"
            />
          </div>

          {storyLine && (
            <p
              className={`font-hand font-bold text-[1.45rem] sm:text-[1.7rem] leading-[1.22] max-w-2xl mx-auto ${palette.story}`}
            >
              “{storyLine}”
            </p>
          )}

          {whisper && (
            <div className="max-w-xl mx-auto pt-1">
              {renderWhisperNote(
                isSeal ? 'Sealed Chambers Docket' : 'Pressed Between Pages'
              )}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            {renderKeepButton()}
            {finaleSummaryLine && (
              <span
                className={`font-type text-[10.5px] uppercase tracking-[0.14em] ${palette.kicker}`}
              >
                ♥ {finaleSummaryLine}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Layout 5: Candlelit Thread of Keepsakes Pre-Finale (`candle-ribbon`)
  return (
    <div
      id={id}
      ref={ref}
      className={`relative w-full border-b-2 py-12 sm:py-16 px-5 overflow-hidden scroll-mt-6 ${palette.wrap}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: palette.glowBg }}
      />

      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-center gap-3">
            <span className="hidden sm:block w-10 h-px bg-[#facc15]/50" />
            <span
              className={`font-type text-[10.5px] font-bold uppercase tracking-[0.22em] ${palette.kicker}`}
            >
              <ScrambleTextReveal text={chapter} durationMs={520} interactive />
            </span>
            <span className="hidden sm:block w-10 h-px bg-[#facc15]/50" />
          </div>

          <SplitTextReveal
            as="h2"
            text={title}
            staggerMs={22}
            className="font-hand font-bold text-4xl sm:text-5xl leading-[0.98] text-white m-0 text-balance"
          />
          <span
            className={`block font-type text-[10.5px] uppercase tracking-[0.16em] ${palette.cue}`}
          >
            {cue} ↓
          </span>
        </div>

        {/* Curved Keepsake Thread Charm Showcase */}
        <div className="relative py-3">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute left-8 right-8 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-[#facc15]/55 to-transparent"
          />
          <div className="relative flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
            {THREAD_CHARMS.map((charm) => {
              const lit = Boolean(keptChapters[charm.key] || highlights[charm.key]);
              return (
                <div
                  key={charm.key}
                  title={highlights[charm.key] || charm.defaultNote}
                  className={`flex items-center gap-1.5 px-3 py-1.5 border font-type text-[10px] uppercase tracking-wider transition-all ${
                    lit
                      ? 'bg-[#facc15] text-[#0a0a0a] border-[#0a0a0a] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                      : 'bg-black/45 text-white/70 border-white/25'
                  }`}
                >
                  <span aria-hidden="true">{charm.symbol}</span>
                  <span>{charm.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {storyLine && (
          <p
            className={`font-hand font-bold text-[1.45rem] sm:text-[1.7rem] leading-[1.22] max-w-2xl mx-auto ${palette.story}`}
          >
            “{storyLine}”
          </p>
        )}

        {whisper && (
          <div className="max-w-xl mx-auto">
            {renderWhisperNote('Before the Candles Are Lit')}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
          {renderKeepButton()}
          {finaleSummaryLine && (
            <span
              className={`font-type text-[10.5px] uppercase tracking-[0.14em] ${palette.kicker}`}
            >
              ♥ {finaleSummaryLine}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
