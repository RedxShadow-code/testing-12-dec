import React from 'react';
import type { FilmSceneId, FilmSceneMeta } from '../lib/filmExperience';
import { soundEngine } from '../lib/sound';

interface TableObjectItem {
  sceneId: FilmSceneId;
  objectName: string;
  chapterRoman: string;
  hint: string;
  rotateDeg: number;
  renderSvg: () => React.ReactNode;
}

const TABLE_OBJECTS: readonly TableObjectItem[] = [
  {
    sceneId: 'ch1',
    objectName: 'Espresso Cup',
    chapterRoman: 'Booth 01',
    hint: 'Café & Kitchen',
    rotateDeg: -2,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <ellipse cx="22" cy="37" rx="15" ry="4" fill="#e5e0d5" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M11 19h22v11a11 11 0 0 1-22 0V19z" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M33 21h4a4 4 0 0 1 0 8h-4" fill="none" stroke="#0a0a0a" strokeWidth="2" />
        <ellipse cx="22" cy="19" rx="11" ry="3" fill="#78350f" stroke="#0a0a0a" strokeWidth="1.5" />
        <path d="M18 12c0-3 3-3 3-6M25 13c0-3 3-3 3-6" fill="none" stroke="#dc2626" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    sceneId: 'ch2',
    objectName: 'Polaroid Stack',
    chapterRoman: 'Tabletop',
    hint: 'Photo Table',
    rotateDeg: 2.2,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <rect x="13" y="8" width="24" height="28" transform="rotate(8 25 22)" fill="#fef08a" stroke="#0a0a0a" strokeWidth="2" />
        <rect x="10" y="11" width="24" height="28" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2" />
        <rect x="13" y="14" width="18" height="15" fill="#dc2626" stroke="#0a0a0a" strokeWidth="1.5" />
        <circle cx="22" cy="21" r="4" fill="#facc15" />
      </svg>
    ),
  },
  {
    sceneId: 'ch3',
    objectName: 'Diary & Key',
    chapterRoman: 'Locker',
    hint: 'Scrapbook & Locker',
    rotateDeg: -1.5,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <rect x="10" y="9" width="22" height="30" fill="#991b1b" stroke="#0a0a0a" strokeWidth="2" />
        <rect x="13" y="9" width="4" height="30" fill="#0a0a0a" />
        <rect x="20" y="15" width="9" height="6" fill="#facc15" stroke="#0a0a0a" strokeWidth="1.5" />
        <circle cx="36" cy="20" r="5" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M36 25v13h4m-4-4h3" fill="none" stroke="#0a0a0a" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    sceneId: 'ch4',
    objectName: 'Cue Card',
    chapterRoman: 'Side B',
    hint: 'Ask Her',
    rotateDeg: 1.5,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <rect x="8" y="12" width="32" height="24" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M14 20h20M14 26h14" stroke="#0a0a0a" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="34" cy="29" r="3" fill="#dc2626" stroke="#0a0a0a" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    sceneId: 'ch5',
    objectName: '35mm Reel',
    chapterRoman: 'Darkroom',
    hint: 'Frame Room',
    rotateDeg: -2.2,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#171717" stroke="#facc15" strokeWidth="2.2" />
        <circle cx="24" cy="15" r="3" fill="#fffefa" />
        <circle cx="24" cy="33" r="3" fill="#fffefa" />
        <circle cx="15" cy="24" r="3" fill="#fffefa" />
        <circle cx="33" cy="24" r="3" fill="#fffefa" />
        <circle cx="24" cy="24" r="3.5" fill="#dc2626" />
      </svg>
    ),
  },
  {
    sceneId: 'ch6',
    objectName: 'Gavel & Books',
    chapterRoman: 'Chambers',
    hint: 'Counsel’s Library',
    rotateDeg: 1.8,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <rect x="8" y="28" width="22" height="8" fill="#7f1d1d" stroke="#0a0a0a" strokeWidth="2" />
        <rect x="11" y="21" width="22" height="7" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M25 12l11 11M22 15l6-6 7 7-6 6z" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    sceneId: 'ch7',
    objectName: 'Car Keys',
    chapterRoman: 'Night Drive',
    hint: 'Foodie & Drive',
    rotateDeg: -1.2,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <path d="M8 29h32v6H8z" fill="#dc2626" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M13 29l4-9h14l4 9" fill="#facc15" stroke="#0a0a0a" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="15" cy="35" r="4" fill="#0a0a0a" stroke="#fffefa" strokeWidth="1.5" />
        <circle cx="33" cy="35" r="4" fill="#0a0a0a" stroke="#fffefa" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    sceneId: 'ch8',
    objectName: 'Wish Candle',
    chapterRoman: 'Midnight',
    hint: 'The Cake & Wish',
    rotateDeg: 2,
    renderSvg: () => (
      <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
        <path d="M24 7c3 4 4 7 0 10-4-3-3-6 0-10z" fill="#facc15" stroke="#dc2626" strokeWidth="1.6" />
        <rect x="19" y="19" width="10" height="19" fill="#fffefa" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M19 25l10-4M19 32l10-4" stroke="#dc2626" strokeWidth="2" />
      </svg>
    ),
  },
];

export function CafeTableMapGuide({
  availableScenes,
  visitedScenes,
  keptChapters,
  onJumpToScene,
}: {
  availableScenes: readonly FilmSceneMeta[];
  visitedScenes: Record<string, boolean>;
  keptChapters: Record<string, boolean>;
  onJumpToScene: (sceneId: FilmSceneId) => void;
}) {
  const visibleIds = new Set(availableScenes.map((s) => s.id));
  const objects = TABLE_OBJECTS.filter((obj) => visibleIds.has(obj.sceneId));

  if (objects.length === 0) return null;

  return (
    <div className="paper-card-strong bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] w-full max-w-4xl mx-auto mt-4 p-4 sm:p-5 text-left relative">
      <i className="paper-tape" />
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-[#0a0a0a]/30 pb-2.5 mb-3.5">
        <div>
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
            Table No. 27 · Illustrated Tabletop Map
          </span>
          <h3 className="font-hand font-bold text-2xl sm:text-3xl leading-none mt-0.5">
            Tap any object on the table to jump straight to its scene
          </h3>
        </div>
        <span className="font-type text-[10px] uppercase tracking-[0.14em] text-[#525252]">
          {objects.length} stops waiting
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {objects.map((obj) => {
          const visited = Boolean(visitedScenes[obj.sceneId]);
          const kept = Boolean(keptChapters[obj.sceneId]);
          return (
            <button
              key={obj.sceneId}
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                onJumpToScene(obj.sceneId);
              }}
              style={{ transform: `rotate(${obj.rotateDeg * 0.45}deg)` }}
              className={`group relative text-left border-2 border-[#0a0a0a] p-2.5 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0_#0a0a0a] min-h-[76px] flex items-center gap-2.5 ${
                kept
                  ? 'bg-[#fef9c3]'
                  : visited
                  ? 'bg-[#f5f3ed]'
                  : 'bg-[#fffefa] hover:bg-[#fefce8]'
              }`}
            >
              <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
                {obj.renderSvg()}
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#991b1b] block">
                  {obj.chapterRoman}
                  {kept ? ' · ♥ Kept' : visited ? ' · Seen' : ''}
                </span>
                <span className="font-hand font-bold text-xl leading-tight text-[#0a0a0a] block truncate">
                  {obj.objectName}
                </span>
                <span className="font-type text-[10px] text-[#525252] block truncate">
                  {obj.hint}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
