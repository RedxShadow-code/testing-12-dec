import React from 'react';
import {
  THREAD_CHARMS,
  type ChapterHighlightMap,
  type FilmSceneId,
} from '../lib/filmExperience';
import { soundEngine } from '../lib/sound';

export function ThreadOfKeepsakesCard({
  keptChapters,
  highlights,
  candlesBlown,
  recipientName,
  onJumpToScene,
}: {
  keptChapters: Record<string, boolean>;
  highlights: ChapterHighlightMap;
  candlesBlown: boolean;
  recipientName: string;
  onJumpToScene: (sceneId: FilmSceneId) => void;
}) {
  const collectedCount = THREAD_CHARMS.filter(
    (c) => keptChapters[c.key] || highlights[c.key]
  ).length;

  return (
    <div className="paper-card-strong bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] w-full max-w-5xl mx-auto p-5 sm:p-6 text-left relative">
      <i className="paper-tape" />

      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b-2 border-dashed border-[#0a0a0a]/25">
        <div>
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
            Thread of Keepsakes · Chapters I–VII
          </span>
          <h3 className="font-hand font-bold text-3xl leading-none mt-0.5">
            {candlesBlown
              ? `${recipientName}’s Sealed Birthday Souvenir Thread`
              : 'Highlights gathered along the thread to your candle'}
          </h3>
        </div>
        <span className="font-type text-xs font-bold uppercase tracking-wider bg-[#facc15] border-2 border-[#0a0a0a] px-2.5 py-1 tabular-nums">
          {collectedCount} / {THREAD_CHARMS.length} charms lit
        </span>
      </div>

      {/* Horizontal stitched charm ribbon */}
      <div className="relative mt-4 pt-2 pb-2">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute left-6 right-6 top-8 h-[2px] border-t-2 border-dashed border-[#dc2626]/50"
        />

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {THREAD_CHARMS.map((charm) => {
            const note = highlights[charm.key];
            const isLit = Boolean(keptChapters[charm.key] || note);
            return (
              <button
                key={charm.key}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onJumpToScene(charm.key);
                }}
                className={`text-left border-2 p-2.5 cursor-pointer transition-all hover:-translate-y-0.5 min-h-[96px] flex flex-col justify-between ${
                  isLit
                    ? 'bg-[#fef9c3] border-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                    : 'bg-[#f5f3ed] border-[#0a0a0a]/30 hover:border-[#0a0a0a]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`w-7 h-7 flex items-center justify-center border border-[#0a0a0a] text-sm ${
                      isLit ? 'bg-[#facc15]' : 'bg-white/70 grayscale opacity-60'
                    }`}
                    aria-hidden="true"
                  >
                    {charm.symbol}
                  </span>
                  <span className="font-type text-[9px] font-bold uppercase tracking-wider text-[#991b1b]">
                    {charm.roman}
                  </span>
                </div>
                <div className="mt-2">
                  <span className="font-type text-[10px] font-bold uppercase tracking-wider block text-[#0a0a0a]">
                    {charm.label}
                  </span>
                  <span className="font-hand font-bold text-base leading-tight text-[#525252] block mt-0.5 line-clamp-2">
                    {note
                      ? note
                      : isLit
                      ? charm.defaultNote
                      : 'Tap to revisit →'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {collectedCount > 0 && (
        <p className="font-type text-[11px] uppercase tracking-[0.12em] text-[#525252] mt-3 pt-2.5 border-t border-dashed border-[#0a0a0a]/20">
          {candlesBlown
            ? `♥ All ${collectedCount} gathered memories are tucked safely beneath tonight’s candle wish.`
            : 'Keep exploring or blow out the candles above to seal these charms with your birthday wish.'}
        </p>
      )}
    </div>
  );
}
