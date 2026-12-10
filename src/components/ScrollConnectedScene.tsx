import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import type { FilmSceneId } from '../lib/filmExperience';

export type SceneTransitionStyle = 'stitch' | 'iris';

export function ScrollConnectedScene({
  sceneId,
  anchorId,
  prevBg,
  bridgeBg,
  stitchColor = '#facc15',
  transitionStyle = 'stitch',
  children,
}: {
  sceneId: FilmSceneId;
  anchorId: string;
  prevBg?: string;
  bridgeBg?: string;
  stitchColor?: string;
  transitionStyle?: SceneTransitionStyle;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  // Entry choreography as the top of this chapter glides into the viewport
  const { scrollYProgress: enterProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.98', 'start 0.28'],
  });
  const smoothEnter = useSpring(enterProgress, {
    stiffness: 170,
    damping: 28,
    mass: 0.28,
  });

  // Continuous progress through the scene for the gliding stitch needle & iris ring
  const { scrollYProgress: travelProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const smoothTravel = useSpring(travelProgress, {
    stiffness: 150,
    damping: 30,
    mass: 0.28,
  });

  const sceneY = useTransform(smoothEnter, [0, 1], [20, 0]);
  const sceneScale = useTransform(smoothEnter, [0, 1], [0.985, 1]);
  const sceneOpacity = useTransform(smoothEnter, [0, 0.45, 1], [0.9, 0.97, 1]);

  // Circular hole-punch iris reveal clip-path driven directly by scroll
  const irisClipPath = useTransform(
    smoothEnter,
    [0, 0.25, 0.72, 1],
    [
      'circle(34% at 50% 42px)',
      'circle(62% at 50% 80px)',
      'circle(115% at 50% 150px)',
      'circle(165% at 50% 180px)',
    ]
  );
  const irisRingScale = useTransform(smoothEnter, [0, 0.95], [0.45, 2.2]);
  const irisRingOpacity = useTransform(smoothEnter, [0, 0.5, 0.95], [0.85, 0.45, 0]);

  const needleX = useTransform(smoothTravel, [0, 1], ['-16px', 'calc(100vw + 16px)']);
  const waveShift = useTransform(smoothTravel, [0, 1], [-14, 14]);

  const useIris = !prefersReduced && sceneId !== 'hero' && transitionStyle === 'iris';

  return (
    <div
      id={anchorId}
      data-film-scene={sceneId}
      ref={containerRef}
      style={useIris && prevBg ? { backgroundColor: prevBg } : undefined}
      className="relative overflow-x-clip scroll-mt-4"
    >
      {/* Seamless Organic Hand-Stitched Seam linking previous chapter (stitch mode) */}
      {prevBg && bridgeBg && transitionStyle === 'stitch' && (
        <div
          aria-hidden="true"
          className="relative h-10 sm:h-12 w-full overflow-hidden pointer-events-none select-none"
          style={{ backgroundColor: prevBg }}
        >
          <motion.svg
            viewBox="0 0 1440 60"
            preserveAspectRatio="none"
            className="absolute inset-0 w-[104%] -left-[2%] h-full block"
            style={prefersReduced ? undefined : { x: waveShift }}
          >
            <path
              d="M0,30 C180,6 360,54 540,28 C720,4 900,52 1080,26 C1260,4 1380,38 1440,26 L1440,60 L0,60 Z"
              fill={bridgeBg}
            />
            <path
              d="M0,30 C180,6 360,54 540,28 C720,4 900,52 1080,26 C1260,4 1380,38 1440,26"
              fill="none"
              stroke={stitchColor}
              strokeWidth="2.5"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
          </motion.svg>

          {/* Gliding Golden Stitch Knot travelling smoothly via GPU transform with vertical scroll */}
          {!prefersReduced && (
            <motion.span
              className="absolute left-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#0a0a0a] shadow-[0_0_10px_rgba(250,204,21,0.75)] will-change-transform"
              style={{
                x: needleX,
                backgroundColor: stitchColor,
              }}
            />
          )}
        </div>
      )}

      {/* Hole-Punch Circular Iris Guide Ring expanding as you scroll into iris-mode scenes */}
      {useIris && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 right-0 h-32 flex items-start justify-center overflow-hidden z-20"
        >
          <motion.div
            style={{
              scale: irisRingScale,
              opacity: irisRingOpacity,
              borderColor: stitchColor,
            }}
            className="mt-2 w-28 h-28 rounded-full border-[3px] border-dashed shadow-[0_0_24px_rgba(250,204,21,0.45)]"
          />
        </div>
      )}

      {/* Scroll-Driven Smooth Entrance Staging (circular iris wipe OR smooth elevation) */}
      <motion.div
        style={
          prefersReduced || sceneId === 'hero'
            ? undefined
            : useIris
            ? {
                clipPath: irisClipPath,
                transformOrigin: '50% 8%',
              }
            : {
                y: sceneY,
                scale: sceneScale,
                opacity: sceneOpacity,
                transformOrigin: '50% 10%',
              }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}
