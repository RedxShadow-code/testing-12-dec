import React from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import type { FilmSceneId, FilmSceneMeta } from '../lib/filmExperience';
import { soundEngine } from '../lib/sound';

export function ScrollStoryRail({
  scenes,
  activeSceneId,
  keptChapters,
  onJumpToScene,
}: {
  scenes: readonly FilmSceneMeta[];
  activeSceneId: FilmSceneId;
  keptChapters: Record<string, boolean>;
  onJumpToScene: (sceneId: FilmSceneId) => void;
}) {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  if (scenes.length === 0) return null;

  return (
    <>
      {/* Continuous top hairline golden thread connecting Curtain Up to Credits */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] z-30 pointer-events-none bg-black/25"
      >
        <motion.div
          className="h-full origin-left bg-gradient-to-r from-[#dc2626] via-[#facc15] to-[#fef08a] shadow-[0_0_8px_rgba(250,204,21,0.65)]"
          style={
            prefersReduced
              ? { scaleX: 1 }
              : { scaleX: smoothProgress }
          }
        />
      </div>

      {/* Desktop Left Margin Living Ink Thread & Milestone Knots */}
      <nav
        aria-label="Continuous story thread"
        data-inspect-ignore="true"
        className="hidden xl:flex fixed left-4 top-1/2 -translate-y-1/2 z-20 flex-col items-start pointer-events-auto select-none"
      >
        <div className="relative pl-5 py-1 flex flex-col gap-3">
          {/* Base stitched vertical guideline */}
          <span
            aria-hidden="true"
            className="absolute left-[7px] top-3 bottom-3 w-[2px] border-l-2 border-dashed border-white/25"
          />

          {/* Living growing golden-crimson thread */}
          <motion.span
            aria-hidden="true"
            className="absolute left-[7px] top-3 bottom-3 w-[2px] origin-top bg-gradient-to-b from-[#dc2626] via-[#facc15] to-[#fef08a]"
            style={
              prefersReduced
                ? { scaleY: 1 }
                : { scaleY: smoothProgress }
            }
          />

          {scenes.map((scene) => {
            const isActive = scene.id === activeSceneId;
            const isKept = Boolean(keptChapters[scene.id]);
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onJumpToScene(scene.id);
                }}
                aria-current={isActive ? 'step' : undefined}
                title={`${scene.roman} — ${scene.title}`}
                className="group relative flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#facc15]"
              >
                {/* Thread Knot */}
                <span
                  aria-hidden="true"
                  className={`-ml-5 w-3.5 h-3.5 rounded-full border-2 border-[#0a0a0a] transition-all duration-300 ${
                    isActive
                      ? 'bg-[#facc15] scale-125 shadow-[0_0_12px_rgba(250,204,21,0.9)]'
                      : isKept
                      ? 'bg-[#dc2626] scale-105'
                      : 'bg-[#fffefa]/80 group-hover:bg-[#fef08a]'
                  }`}
                />

                {/* Quiet unboxed label — crisp contrast badge only when active or hovered */}
                <span
                  className={`font-type text-[10px] uppercase tracking-[0.14em] transition-all duration-200 whitespace-nowrap px-1.5 py-0.5 ${
                    isActive
                      ? 'bg-[#0a0a0a]/90 text-[#facc15] border border-[#facc15]/60 opacity-100 translate-x-0.5'
                      : 'bg-[#0a0a0a]/75 text-[#fffefa]/85 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                  }`}
                >
                  {scene.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
