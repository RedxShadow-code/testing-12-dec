import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { ScrambleTextReveal, SplitTextReveal } from './KineticText';
import { PaperButterflySvg, RoseSvg, SunflowerSvg } from './PaperMotifs';

interface PinnedMemoryPrologueProps {
  recipientName: string;
  ownerName: string;
  openingPhotoUrl?: string | null;
}

const STORY_BEATS = [
  {
    roman: 'I',
    kicker: 'Act 0 · Beat 01',
    title: 'Seat Reserved · Table No. 27',
    body: 'A quiet booth swept clean, brass lamp glowing warm, and one white slip of paper waiting with your name across the margin.',
    stamp: 'TONIGHT ONLY',
  },
  {
    roman: 'II',
    kicker: 'Act 0 · Beat 02',
    title: 'Morning Espresso & Vinyl',
    body: 'First pour hits the porcelain, needle drops on side A, and the whole room softens around your favorite melodies.',
    stamp: '33⅓ RPM · WARM',
  },
  {
    roman: 'III',
    kicker: 'Act 0 · Beat 03',
    title: 'Polaroids & Unsealed Exhibits',
    body: 'Snapshots scattered across linen, courtroom inside jokes tucked into folders, and butterflies carrying notes left unsigned until now.',
    stamp: 'EXHIBIT NO. 27',
  },
  {
    roman: 'IV',
    kicker: 'Act 0 · Beat 04',
    title: 'Aperture Open Into Chapter I',
    body: 'Keep scrolling gently — every threshold ahead unfolds, stamps, or glides on its own rhythm from cover to candlelight.',
    stamp: 'ROLL FILM →',
  },
] as const;

export function PinnedMemoryPrologue({
  recipientName,
  ownerName,
  openingPhotoUrl,
}: PinnedMemoryPrologueProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: outerRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 155,
    damping: 28,
    mass: 0.3,
  });

  // Circular iris hole-punch aperture scaling through the pinned sequence
  const irisClip = useTransform(
    smooth,
    [0, 0.28, 0.65, 1],
    [
      'circle(28% at 50% 50%)',
      'circle(54% at 50% 50%)',
      'circle(42% at 50% 50%)',
      'circle(78% at 50% 50%)',
    ]
  );
  const frameTilt = useTransform(smooth, [0, 0.33, 0.66, 1], [-4, 2, -2, 0]);
  const frameScale = useTransform(smooth, [0, 0.5, 1], [0.92, 1.04, 0.98]);
  const barScaleX = useTransform(smooth, [0, 1], [0.04, 1]);

  // Beat opacities + vertical glide (overlapping smoothly as viewport stays pinned)
  const b0Opacity = useTransform(smooth, [0, 0.2, 0.3], [1, 1, 0]);
  const b0Y = useTransform(smooth, [0, 0.22, 0.32], [0, 0, -24]);

  const b1Opacity = useTransform(smooth, [0.22, 0.32, 0.5, 0.6], [0, 1, 1, 0]);
  const b1Y = useTransform(smooth, [0.22, 0.32, 0.5, 0.6], [24, 0, 0, -24]);

  const b2Opacity = useTransform(smooth, [0.5, 0.6, 0.78, 0.86], [0, 1, 1, 0]);
  const b2Y = useTransform(smooth, [0.5, 0.6, 0.78, 0.86], [24, 0, 0, -24]);

  const b3Opacity = useTransform(smooth, [0.76, 0.85, 1], [0, 1, 1]);
  const b3Y = useTransform(smooth, [0.76, 0.85, 1], [24, 0, 0]);

  const beatMotionStyles = [
    { opacity: b0Opacity, y: b0Y },
    { opacity: b1Opacity, y: b1Y },
    { opacity: b2Opacity, y: b2Y },
    { opacity: b3Opacity, y: b3Y },
  ];

  // Reduced-motion friendly static 4-beat storyboard layout
  if (prefersReduced) {
    return (
      <section className="relative bg-[#161311] text-[#fffefa] px-5 py-16 border-y-2 border-[#facc15]/30">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <span className="font-type text-xs uppercase tracking-[0.18em] text-[#facc15]">
              Paper Reel Overture · Table No. 27
            </span>
            <h2 className="font-hand font-bold text-4xl sm:text-5xl text-white mt-1">
              Four Beats Before the Coffee Pour
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STORY_BEATS.map((beat) => (
              <div
                key={beat.roman}
                className="paper-card bg-[#fffefa] text-[#0a0a0a] p-5 border-2 border-[#0a0a0a] flex flex-col justify-between text-left"
              >
                <div>
                  <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                    {beat.kicker}
                  </span>
                  <h3 className="font-hand font-bold text-2xl leading-tight mt-1">
                    {beat.title}
                  </h3>
                  <p className="font-type text-xs text-[#404040] mt-2 leading-relaxed">
                    {beat.body}
                  </p>
                </div>
                <span className="mt-4 inline-block w-fit border-2 border-[#dc2626] text-[#dc2626] font-type text-[10px] font-bold px-2 py-0.5 uppercase tracking-widest">
                  {beat.stamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={outerRef}
      aria-label="Pinned Table No. 27 Overture"
      className="relative h-[250svh] bg-[#161311] text-[#fffefa] border-y-2 border-[#facc15]/30"
    >
      {/* Sticky Pinned Viewport: stays locked while user scrolls cleanly through all 4 story beats */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col justify-between px-5 py-8 sm:py-10">
        {/* Top Stepped 35mm Sprocket Trim */}
        <div
          aria-hidden="true"
          className="film-sprocket-bar anim-stepped-sprocket w-full h-2.5 opacity-80 shrink-0"
        />

        {/* Top Header */}
        <div className="relative z-10 max-w-5xl w-full mx-auto flex flex-wrap items-baseline justify-between gap-2 pt-2">
          <div>
            <span className="font-type text-[11px] uppercase tracking-[0.18em] text-[#facc15]">
              <ScrambleTextReveal
                text={`Overture · Pinned Story Reel for ${recipientName}`}
                durationMs={620}
                interactive
              />
            </span>
            <SplitTextReveal
              as="h2"
              text="Hold Steady — The Story Turns Around You"
              staggerMs={18}
              className="font-hand font-bold text-3xl sm:text-4xl text-white leading-none mt-1"
            />
          </div>
          <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#fef08a]/80">
            Keep scrolling · pinned reel ↓
          </span>
        </div>

        {/* Center Pinned Stage: Left Hole-Punch Iris Cutout + Right Changing Story Beats */}
        <div className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 items-center my-auto py-4">
          {/* Left: Scroll-Scrubbed Hole-Punch Aperture Vignette */}
          <div className="md:col-span-5 flex items-center justify-center">
            <motion.div
              style={{ rotate: frameTilt, scale: frameScale }}
              className="relative w-[min(280px,68vw)] aspect-square bg-[#ebe5d8] border-[3px] border-[#0a0a0a] p-3 shadow-[8px_10px_0_rgba(0,0,0,0.65)] flex items-center justify-center"
            >
              <i className="paper-tape" />
              {/* Perforated Brass Hole-Punch Ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 rounded-full border-2 border-dashed border-[#991b1b]/55 z-20"
              />
              {/* Clipped Circular Iris Window */}
              <motion.div
                style={{ clipPath: irisClip }}
                className="relative w-full h-full bg-[#7f1d1d] overflow-hidden flex flex-col items-center justify-center border border-[#0a0a0a]"
              >
                {openingPhotoUrl ? (
                  <img
                    src={openingPhotoUrl}
                    alt={`Table No. 27 memory for ${recipientName}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-5 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="flex items-center gap-2 anim-stepped-float">
                      <SunflowerSvg className="w-12 h-12" />
                      <PaperButterflySvg className="w-11 h-9" />
                      <RoseSvg className="w-11 h-11" />
                    </div>
                    <span className="font-hand font-bold text-2xl text-[#fef9c3]">
                      Table No. 27
                    </span>
                  </div>
                )}
              </motion.div>

              {/* Stepped Stop-Motion Corner Stamp */}
              <span className="anim-stepped-stamp absolute -bottom-3 -right-3 z-30 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 shadow-[2px_3px_0_#0a0a0a]">
                {ownerName ? `FROM ${ownerName}` : 'SCENE REEL 27'}
              </span>
            </motion.div>
          </div>

          {/* Right: 4 Cross-Fading Storyboard Beat Cards */}
          <div className="md:col-span-7 relative min-h-[235px] sm:min-h-[220px] flex items-center">
            {STORY_BEATS.map((beat, idx) => (
              <motion.div
                key={beat.roman}
                style={beatMotionStyles[idx]}
                className="absolute inset-x-0 paper-card-strong ruled-paper bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] p-5 sm:p-6 pl-8 sm:pl-10 text-left shadow-[6px_8px_0_rgba(0,0,0,0.55)] pointer-events-none"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-5 sm:left-6 w-[2px] bg-[#f2a1a1]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626]">
                    {beat.kicker}
                  </span>
                  <span className="border-2 border-[#dc2626] text-[#dc2626] font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 -rotate-2">
                    {beat.stamp}
                  </span>
                </div>
                <h3 className="font-hand font-bold text-[1.95rem] sm:text-[2.3rem] leading-[1.05] text-[#0a0a0a]">
                  {beat.title}
                </h3>
                <p className="font-type text-xs sm:text-[13px] leading-relaxed text-[#262626] mt-2.5">
                  {beat.body}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Bottom Hairline Scrubbed Progress Rule + Stepped Sprocket Trim */}
        <div className="relative z-10 max-w-5xl w-full mx-auto flex flex-col gap-2.5 pb-1">
          <div className="flex items-center justify-between font-type text-[10px] uppercase tracking-[0.18em] text-[#fef08a]/85">
            <span>Beat I · Seat Reserved</span>
            <span>Beat II · Pour</span>
            <span>Beat III · Exhibits</span>
            <span>Beat IV · Chapter I ↓</span>
          </div>
          <div className="h-[3px] w-full bg-white/15 overflow-hidden">
            <motion.div
              style={{ scaleX: barScaleX }}
              className="origin-left h-full w-full bg-[#facc15]"
            />
          </div>
          <div
            aria-hidden="true"
            className="film-sprocket-bar anim-stepped-sprocket w-full h-2 opacity-60"
          />
        </div>
      </div>
    </section>
  );
}
