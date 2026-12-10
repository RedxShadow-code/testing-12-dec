import React, { useState } from 'react';
import { type QaBubble } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  LawyerWomanStickerSvg,
  ScalesOfJusticeSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

type AskHerItem = QaBubble & { tag?: string };

const STAMP_LABELS = [
  'SUSTAINED ✓',
  'CLASSIC HER ♥',
  'EXHIBIT A ★',
  'ON RECORD ⚖',
];

export function AskHerSection({
  qaItems,
  recipientName,
  onHighlight,
}: {
  qaItems: AskHerItem[];
  recipientName: string;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLElement>(0.12);
  const [stampedMap, setStampedMap] = useState<Record<string, number>>({});
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tiltMap, setTiltMap] = useState<Record<string, { rx: number; ry: number }>>({});
  const [replayKey, setReplayKey] = useState(0);
  const [counselLine, setCounselLine] = useState(
    'Tap any question or reply card to cross-examine & stamp it into the record.'
  );

  const stampCount = Object.keys(stampedMap).length;

  const handleCardStamp = (item: AskHerItem, idx: number) => {
    soundEngine.playPaperTap();
    const nextIdx = ((stampedMap[item.id] ?? -1) + 1) % STAMP_LABELS.length;
    setStampedMap((prev) => ({ ...prev, [item.id]: nextIdx }));
    const badge = STAMP_LABELS[nextIdx];
    setCounselLine(
      item.kind === 'a'
        ? `Witness ${recipientName} testified — stamped "${badge}"!`
        : `Cross-examination #${idx + 1} entered into record (${badge}).`
    );
    const snippet = item.text.trim();
    const shortText = snippet.length > 34 ? `${snippet.slice(0, 34)}…` : snippet;
    onHighlight?.(`${badge}: “${shortText}”`);
  };

  return (
    <section
      ref={revealRef}
      className="relative min-h-[100svh] bg-[#facc15] text-[#0a0a0a] px-5 py-20 flex flex-col items-center justify-center gap-8 overflow-hidden border-y-4 border-[#0a0a0a]"
    >
      {/* Decorative Floating 3D Corner Stickers */}
      <div className="hidden lg:block absolute top-14 left-10 z-10">
        <Sticker3DBadge
          baseRotateDeg={-10}
          badgeText="Counsel"
          onClick={() =>
            setCounselLine('Counsel Note: Every answer from her is 100% admissible.')
          }
          label="3D Lawyer Woman mascot sticker"
        >
          <LawyerWomanStickerSvg className="w-16 h-16" />
        </Sticker3DBadge>
      </div>

      <div className="hidden lg:block absolute bottom-16 right-10 z-10">
        <Sticker3DBadge
          baseRotateDeg={9}
          badgeText="Objection!"
          onClick={() => {
            soundEngine.playGavelThump();
            setCounselLine('Gavel Struck! Overruled — keep asking her questions.');
          }}
          label="3D Judge Gavel sticker"
        >
          <GavelStickerSvg className="w-14 h-14" />
        </Sticker3DBadge>
      </div>

      {/* Heading Stage */}
      <div
        className={`flex flex-col items-center gap-3 text-center max-w-xl scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        <div className="flex items-center justify-center gap-3">
          <Sticker3DBadge baseRotateDeg={-8} className="p-1 lg:hidden">
            <LawyerWomanStickerSvg className="w-10 h-10" />
          </Sticker3DBadge>
          <span className="bg-[#0a0a0a] text-[#facc15] font-type text-xs font-bold uppercase tracking-[0.16em] px-3 py-1">
            Scene 06 · Cross-Examination Desk
          </span>
          <Sticker3DBadge baseRotateDeg={7} className="p-1">
            <ScalesOfJusticeSvg className="w-9 h-9" />
          </Sticker3DBadge>
        </div>

        <h2 className="font-hand font-bold text-[clamp(2.9rem,10vw,4.8rem)] leading-none text-center">
          Ask her
        </h2>

        <p className="font-hand font-bold text-2xl text-[#451a03] leading-snug">
          In her own words — tap any card to tilt &amp; stamp it into the birthday record
        </p>

        {/* Live Counsel Docket Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
          <div className="paper-card bg-[#fffefa] border-2 border-[#0a0a0a] px-3.5 py-1.5 font-hand font-bold text-xl text-[#0a0a0a] max-w-md">
            ⚖ {counselLine}
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setReplayKey((k) => k + 1);
            }}
            className="bg-[#0a0a0a] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer min-h-[40px]"
          >
            ↺ Replay Cards ({stampCount}/{qaItems.length})
          </button>
        </div>
      </div>

      {/* 3D Perspective Q&A Courtroom Desk Container */}
      <div
        key={replayKey}
        style={{ perspective: '1400px' }}
        className="w-full max-w-[600px] bg-[#fefce8]/90 border-[3px] border-[#0a0a0a] p-4 sm:p-6 shadow-[8px_10px_0_rgba(10,10,10,0.88)] relative"
      >
        {/* Top Court Desk Header */}
        <div className="flex items-center justify-between border-b-2 border-dashed border-[#0a0a0a]/35 pb-3 mb-5 font-type text-[10px] uppercase tracking-[0.16em] text-[#525252]">
          <span>COURT TRANSCRIPT · WITNESS: {recipientName}</span>
          <span className="text-[#dc2626] font-bold">
            {stampCount > 0 ? `${stampCount} EXHIBITS STAMPED` : 'TAP CARDS TO STAMP'}
          </span>
        </div>

        <div className="flex flex-col gap-4">
          {qaItems.map((msg, idx) => {
            const isAnswer = msg.kind === 'a';
            const showCustomTag =
              msg.tag &&
              !['question', 'answer'].includes(msg.tag.trim().toLowerCase());
            const qaSlotId = String(msg.id).startsWith('qa-custom-')
              ? String(msg.id)
              : `qa-${msg.id}`;
            const stampIdx = stampedMap[msg.id];
            const hasStamp = typeof stampIdx === 'number';
            const tilt = tiltMap[msg.id] ?? { rx: 0, ry: 0 };
            const baseRot = isAnswer ? 1.1 : -1.1;

            return (
              <div
                key={msg.id}
                {...inspectAttrs({
                  tab: 'inside',
                  label: `Ask Her ${isAnswer ? 'Reply' : 'Question'}`,
                  insideSlotId: qaSlotId,
                  insideCategory: 'qa_notes',
                })}
                onMouseEnter={() => setHoveredId(msg.id)}
                onMouseLeave={() => {
                  setHoveredId(null);
                  setTiltMap((prev) => ({ ...prev, [msg.id]: { rx: 0, ry: 0 } }));
                }}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (rect.width <= 0 || rect.height <= 0) return;
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  setTiltMap((prev) => ({
                    ...prev,
                    [msg.id]: { rx: -ny * 10, ry: nx * 12 },
                  }));
                }}
                onClick={() => handleCardStamp(msg, idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardStamp(msg, idx);
                  }
                }}
                style={{
                  animationDelay: entered ? `${idx * 0.28 + 0.1}s` : '0s',
                  backgroundColor: isAnswer ? '#111111' : '#fffefa',
                  color: isAnswer ? '#ffffff' : '#0a0a0a',
                  transform: `perspective(850px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotate(${baseRot}deg) translateY(${
                    hoveredId === msg.id ? -3 : 0
                  }px)`,
                  transformStyle: 'preserve-3d',
                  transition:
                    hoveredId === msg.id
                      ? 'transform 0.08s linear, box-shadow 0.2s ease'
                      : 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease',
                  boxShadow:
                    hoveredId === msg.id
                      ? '6px 8px 0 rgba(10,10,10,0.8), 0 12px 24px rgba(0,0,0,0.22)'
                      : '3px 4px 0 rgba(10,10,10,0.65)',
                }}
                className={`relative max-w-[88%] px-4 sm:px-5 py-3.5 text-left border-2 border-[#0a0a0a] cursor-pointer select-none ${
                  isAnswer ? 'self-end' : 'self-start'
                } ${entered ? 'anim-chat-pop opacity-0' : 'opacity-0'}`}
              >
                {/* Small Gold Pin / Paper Tape */}
                <span
                  aria-hidden="true"
                  className={`absolute -top-2 ${
                    isAnswer ? 'right-4 bg-[#dc2626]' : 'left-4 bg-[#facc15]'
                  } w-8 h-3 border border-[#0a0a0a] opacity-90`}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <span
                    className={`font-type text-[9.5px] font-bold uppercase tracking-widest ${
                      isAnswer ? 'text-[#facc15]' : 'text-[#dc2626]'
                    }`}
                  >
                    {isAnswer
                      ? `HER ANSWER · #${String(idx + 1).padStart(2, '0')}`
                      : `QUESTION · #${String(idx + 1).padStart(2, '0')}`}
                  </span>

                  {showCustomTag && (
                    <span className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider">
                      {msg.tag}
                    </span>
                  )}
                </div>

                <span className="block font-hand font-bold text-[1.5rem] sm:text-[1.65rem] leading-[1.15]">
                  {msg.text}
                </span>

                <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-dashed border-current/20">
                  <span
                    className={`font-type text-[9px] uppercase tracking-wider ${
                      isAnswer ? 'text-white/60' : 'text-[#737373]'
                    }`}
                  >
                    Tap card to stamp
                  </span>

                  {hasStamp && (
                    <span className="anim-stamp-slam inline-block bg-[#fef08a] text-[#991b1b] border-2 border-[#dc2626] font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 -rotate-3 shadow-[1px_2px_0_rgba(0,0,0,0.25)]">
                      {STAMP_LABELS[stampIdx]}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Witness Bench Footer with 3D Sticker */}
        <div className="mt-6 pt-4 border-t-2 border-dashed border-[#0a0a0a]/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sticker3DBadge baseRotateDeg={-6} className="p-1" floatAnim={false}>
              <APlusStarStickerSvg className="w-8 h-8" />
            </Sticker3DBadge>
            <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252]">
              Official Record · Verified by Table No. 27
            </span>
          </div>
          <Sticker3DBadge
            baseRotateDeg={6}
            onClick={() =>
              setCounselLine('Honourable Counsel says: every answer deserves a coffee refill!')
            }
            label="Tap Lawyer Woman mascot"
            className="p-1 lg:hidden"
          >
            <LawyerWomanStickerSvg className="w-9 h-9" />
          </Sticker3DBadge>
        </div>
      </div>
    </section>
  );
}
