import React, { useState } from 'react';
import type {
  FilmSceneId,
  FilmSceneMeta,
} from '../lib/filmExperience';
import { soundEngine } from '../lib/sound';

export function PassbookChapterDrawer({
  scenes,
  activeSceneId,
  visitedScenes,
  keptChapters,
  keptCharmsCount,
  totalCharmsCount,
  resumeSceneId,
  onSelectScene,
  onOpenTableMap,
}: {
  scenes: readonly FilmSceneMeta[];
  activeSceneId: FilmSceneId;
  visitedScenes: Record<string, boolean>;
  keptChapters: Record<string, boolean>;
  keptCharmsCount: number;
  totalCharmsCount: number;
  resumeSceneId: FilmSceneId | null;
  onSelectScene: (sceneId: FilmSceneId) => void;
  onOpenTableMap: () => void;
}) {
  const [open, setOpen] = useState(false);

  const visitedCount = scenes.filter((s) => visitedScenes[s.id]).length;
  const resumeScene =
    resumeSceneId && resumeSceneId !== activeSceneId
      ? scenes.find((s) => s.id === resumeSceneId) ?? null
      : null;

  return (
    <>
      {/* Sleek Side Bookmark Pull-Tab */}
      <button
        type="button"
        data-inspect-ignore="true"
        onClick={() => {
          soundEngine.playPaperTap();
          setOpen(true);
        }}
        aria-expanded={open}
        aria-label="Open Chapter Passbook Drawer"
        className="fixed right-0 top-1/2 -translate-y-1/2 z-30 bg-[#fffefa] text-[#0a0a0a] border-2 border-r-0 border-[#0a0a0a] px-2 py-3 shadow-[-3px_4px_0_rgba(0,0,0,0.55)] cursor-pointer hover:bg-[#fef9c3] transition-colors flex flex-col items-center gap-1.5"
      >
        <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#dc2626] [writing-mode:vertical-rl] rotate-180">
          Film Index
        </span>
        <span className="font-type text-[9px] font-bold bg-[#facc15] border border-[#0a0a0a] px-1 py-0.5 tabular-nums">
          {keptCharmsCount}/{totalCharmsCount}
        </span>
      </button>

      {/* Slide-out Stitched Passbook Booklet */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Table No. 27 Chapter Passbook"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.playPaperTap();
              setOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-black/55 flex justify-end anim-modal-bg"
        >
          <aside className="relative w-full max-w-sm h-full bg-[#fffefa] text-[#0a0a0a] border-l-4 border-[#0a0a0a] ruled-paper flex flex-col justify-between overflow-y-auto shadow-[-8px_0_32px_rgba(0,0,0,0.65)]">
            <div className="p-5 pl-7 relative">
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-4 w-[2px] bg-[#f2a1a1]"
              />

              {/* Header */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b-2 border-dashed border-[#0a0a0a]/30">
                <div>
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
                    Table No. 27 · Keepsake Guide
                  </span>
                  <h2 className="font-hand font-bold text-3xl leading-none mt-0.5">
                    Memory Reel Index
                  </h2>
                  <p className="font-type text-[10px] text-[#525252] mt-1 tabular-nums">
                    {visitedCount} of {scenes.length} stops stamped · {keptCharmsCount}/{totalCharmsCount} charms
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setOpen(false);
                  }}
                  aria-label="Close Passbook Drawer"
                  className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-2.5 py-1.5 border-0 cursor-pointer min-h-[36px]"
                >
                  ✕
                </button>
              </div>

              {/* Quick Resume & Table Map Actions */}
              <div className="mt-4 flex flex-wrap gap-2">
                {resumeScene && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      onSelectScene(resumeScene.id);
                      setOpen(false);
                    }}
                    className="flex-1 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer min-h-[40px] text-left"
                  >
                    ↺ Resume: {resumeScene.roman}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    onOpenTableMap();
                    setOpen(false);
                  }}
                  className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer hover:bg-[#fefce8] min-h-[40px]"
                >
                  ☕ Table Map
                </button>
              </div>

              {/* Chapters I-VIII + Hero/Credits List */}
              <nav aria-label="Film chapters" className="mt-4 space-y-2">
                {scenes.map((scene) => {
                  const isActive = scene.id === activeSceneId;
                  const isVisited = Boolean(visitedScenes[scene.id]);
                  const isKept = Boolean(keptChapters[scene.id]);

                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        onSelectScene(scene.id);
                        setOpen(false);
                      }}
                      className={`w-full text-left border-2 p-2.5 cursor-pointer transition-all flex items-center justify-between gap-2 min-h-[54px] ${
                        isActive
                          ? 'bg-[#facc15] border-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                          : isVisited
                          ? 'bg-[#fffefa] border-[#0a0a0a]/65 hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                          : 'bg-[#f5f3ed] border-[#0a0a0a]/30 hover:border-[#0a0a0a]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#991b1b] block">
                          {scene.roman}
                        </span>
                        <span className="font-hand font-bold text-xl leading-tight text-[#0a0a0a] block truncate">
                          {scene.title}
                        </span>
                      </div>

                      <span
                        className={`shrink-0 font-type text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 border -rotate-3 ${
                          isKept
                            ? 'bg-[#dc2626] text-white border-[#0a0a0a]'
                            : isVisited
                            ? 'bg-[#fffefa] text-[#0a0a0a] border-[#0a0a0a]'
                            : 'bg-transparent text-[#737373] border-dashed border-[#737373]'
                        }`}
                      >
                        {isKept ? '♥ KEPT' : isVisited ? 'STAMPED' : 'OPEN'}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 pl-7 border-t border-dashed border-[#0a0a0a]/25 bg-[#ebe5d8]/75">
              <p className="font-type text-[10px] uppercase tracking-[0.12em] text-[#525252] m-0">
                Scroll smoothly from scene to scene — every keepsake interlude unfolds automatically as you pass.
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
