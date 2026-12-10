import React, { useEffect, useMemo, useRef, useState } from 'react';
import { inspectAttrs } from '../lib/adminInspect';
import { type InsideMediaEntry, resolveMemoryTimeline } from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import {
  LawStickerTray,
  PlacedSticker,
  PlacedStickersOverlay,
} from './LawMascotStickers';
import {
  APlusStarStickerSvg,
  CarStickerSvg,
  GradCapStickerSvg,
  LawyerWomanStickerSvg,
  RoseSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

function TimelineEraSticker({ idx }: { idx: number }) {
  const kind = idx % 5;
  if (kind === 0) return <SunflowerSvg className="w-8 h-8" />;
  if (kind === 1) return <GradCapStickerSvg className="w-8 h-8" />;
  if (kind === 2) return <LawyerWomanStickerSvg className="w-9 h-9" />;
  if (kind === 3) return <SchoolOwlMascotSvg className="w-8 h-8" />;
  return <CarStickerSvg className="w-8 h-8" />;
}

export function MemoryTimeline({
  insideMedia = {},
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.06);
  const boardRef = useRef<HTMLElement | null>(null);
  const [visibleIds, setVisibleIds] = useState<Record<string, boolean>>({});
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [placedStickers, setPlacedStickers] = useState<PlacedSticker[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tiltMap, setTiltMap] = useState<Record<string, { rx: number; ry: number }>>({});
  const [pinnedMap, setPinnedMap] = useState<Record<string, boolean>>({});

  const timelineItems = useMemo(
    () => resolveMemoryTimeline(insideMedia),
    [insideMedia]
  );

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = (entry.target as HTMLElement).dataset.timelineId;
          if (entry.isIntersecting && id) {
            setVisibleIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
          }
        });
      },
      { threshold: 0.16 }
    );

    Object.values(cardRefs.current).forEach((el) => {
      if (el) obs.observe(el);
    });

    return () => obs.disconnect();
  }, [timelineItems.length]);

  const jumpToChapter = (id: string) => {
    soundEngine.playPaperTap();
    setActiveId(id);
    const el = cardRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <section
      ref={boardRef}
      className="relative py-24 px-5 overflow-hidden"
      style={{ background: 'var(--desk)' }}
    >
      {/* Placed Draggable 3D Law & School Mascot Stickers */}
      <PlacedStickersOverlay
        boardRef={boardRef}
        placed={placedStickers}
        onChangePlaced={setPlacedStickers}
      />

      <div
        ref={revealRef}
        className={`max-w-4xl mx-auto relative z-10 scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {/* Header with 3D Sticker Bookends */}
        <div className="text-center mb-12 flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-3">
            <Sticker3DBadge baseRotateDeg={-7} className="p-1">
              <APlusStarStickerSvg className="w-9 h-9" />
            </Sticker3DBadge>
            <span className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3 py-0.5 font-type text-xs font-bold uppercase tracking-[0.16em]">
              3D Scrapbook · Through the years
            </span>
            <Sticker3DBadge baseRotateDeg={7} className="p-1">
              <LawyerWomanStickerSvg className="w-9 h-9" />
            </Sticker3DBadge>
          </div>

          <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa] mt-1">
            Memory timeline
          </h2>
          <p className="font-hand font-bold text-2xl text-[#991b1b] dark:text-[#fde047]">
            Hover cards for 3D tilt, tap pins to star milestones &amp; stick law mascots anywhere
          </p>

          {/* Interactive Chapter Jump Index */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            {timelineItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToChapter(item.id)}
                className={`font-type text-[11px] font-bold uppercase tracking-wider px-2.5 py-1.5 border-2 border-[#0a0a0a] cursor-pointer transition-transform ${
                  activeId === item.id
                    ? 'bg-[#facc15] text-[#0a0a0a] -translate-y-0.5 shadow-[2px_3px_0_#facc15]'
                    : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
                }`}
              >
                #{String(idx + 1).padStart(2, '0')} · {item.title}
              </button>
            ))}
          </div>
        </div>

        {/* 3D Scrapbook Timeline Spine */}
        <div className="relative" style={{ perspective: '1400px' }}>
          {/* Dashed stitch line (left on mobile, centered on md+) */}
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-4 md:left-1/2 md:-translate-x-1/2 w-[4px] border-l-[4px] border-dashed border-[#dc2626]"
            style={{
              boxShadow: '0 0 14px rgba(250, 204, 21, 0.25)',
            }}
          />

          <div className="flex flex-col gap-12">
            {timelineItems.map((item, idx) => {
              const isRight = idx % 2 === 1;
              const isShown = !!visibleIds[item.id];
              const tilt = tiltMap[item.id] ?? { rx: 0, ry: 0 };
              const isPinned = !!pinnedMap[item.id];
              const isActive = activeId === item.id;

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    cardRefs.current[item.id] = el;
                  }}
                  data-timeline-id={item.id}
                  className={`relative flex items-center pl-11 md:pl-0 ${
                    isRight ? 'md:justify-end' : 'md:justify-start'
                  }`}
                >
                  {/* Interactive 3D Brass Medallion Pin on Spine */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setPinnedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                      setActiveId(item.id);
                    }}
                    aria-label={`Highlight milestone ${item.title}`}
                    className={`absolute left-1 md:left-1/2 md:-translate-x-1/2 w-8 h-8 border-[3px] border-[#0a0a0a] z-20 flex items-center justify-center font-type text-[10px] font-bold cursor-pointer transition-transform duration-300 ${
                      isPinned
                        ? 'bg-[#dc2626] text-white scale-115 rotate-12 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                        : 'bg-[#facc15] text-[#0a0a0a] hover:scale-110 shadow-[2px_3px_0_#0a0a0a]'
                    }`}
                  >
                    {isPinned ? '★' : String(idx + 1)}
                  </button>

                  {/* 3D Tilting Scrapbook Milestone Card */}
                  <div
                    {...inspectAttrs({
                      tab: 'inside',
                      label: `Timeline · ${item.title}`,
                      insideSlotId: item.id.startsWith('timeline-custom-')
                        ? item.id
                        : `timeline-${item.id}`,
                      insideCategory: 'timeline',
                    })}
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      if (rect.width <= 0 || rect.height <= 0) return;
                      const nx = (e.clientX - rect.left) / rect.width - 0.5;
                      const ny = (e.clientY - rect.top) / rect.height - 0.5;
                      setTiltMap((prev) => ({
                        ...prev,
                        [item.id]: { rx: -ny * 10, ry: nx * 12 },
                      }));
                    }}
                    onPointerLeave={() => {
                      setTiltMap((prev) => ({ ...prev, [item.id]: { rx: 0, ry: 0 } }));
                    }}
                    className={`paper-card-strong w-full md:w-[45%] p-4 sm:p-5 text-left relative ${
                      isActive ? 'ring-4 ring-[#facc15]' : ''
                    } ${isShown ? 'opacity-100' : 'opacity-0'}`}
                    style={{
                      transform: isShown
                        ? `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotate(${item.tiltDeg}deg)`
                        : `perspective(950px) translateY(28px) rotateX(-6deg) rotate(${item.tiltDeg}deg)`,
                      transformStyle: 'preserve-3d',
                      transition:
                        tilt.rx === 0 && tilt.ry === 0
                          ? 'opacity 0.55s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease'
                          : 'transform 0.08s linear',
                      boxShadow:
                        tilt.rx !== 0 || tilt.ry !== 0
                          ? '9px 12px 0 rgba(10,10,10,0.72), 0 18px 34px rgba(0,0,0,0.34)'
                          : undefined,
                    }}
                  >
                    <i className="paper-tape" />

                    {/* 3D Era Sticker Corner Badge */}
                    <div
                      className="absolute -top-4 -right-3 z-20"
                      style={{ transform: 'translateZ(14px)' }}
                    >
                      <Sticker3DBadge
                        baseRotateDeg={isRight ? -8 : 8}
                        className="p-1"
                        floatAnim={false}
                        onClick={() => {
                          setPinnedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                        }}
                        label={`3D Era badge for ${item.title}`}
                      >
                        <TimelineEraSticker idx={idx} />
                      </Sticker3DBadge>
                    </div>

                    {/* Chapter Stamp Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pr-10">
                      <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[11px] uppercase tracking-widest px-2 py-0.5">
                        {item.year}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {item.tag && (
                          <span className="bg-[#fef08a] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 text-[#0a0a0a]">
                            {item.tag}
                          </span>
                        )}
                        <span className="font-type text-[10px] uppercase tracking-widest text-[#dc2626] font-bold">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                    </div>

                    {/* Scrapbook Photo Frame with Corner Mounts */}
                    <div
                      className="relative bg-[#e4e2dd] border-2 border-[#0a0a0a] p-2"
                      style={{ transform: 'translateZ(6px)' }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -left-1 w-4 h-4 border-t-4 border-l-4 border-[#0a0a0a]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 w-4 h-4 border-t-4 border-r-4 border-[#0a0a0a]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 -left-1 w-4 h-4 border-b-4 border-l-4 border-[#0a0a0a]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-1 w-4 h-4 border-b-4 border-r-4 border-[#0a0a0a]"
                      />

                      <div className="aspect-[4/3] bg-[#d6d3cb] flex items-center justify-center overflow-hidden">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center p-4 text-center">
                            <div className="w-14 h-14 mb-2">
                              {idx % 2 === 0 ? (
                                <SunflowerSvg />
                              ) : (
                                <RoseSvg className="w-14 h-14" />
                              )}
                            </div>
                            <span className="font-type text-[11px] uppercase tracking-wider text-[#525252]">
                              Drop {item.year} photo here
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-2 mt-3">
                      <div>
                        <h3 className="font-hand font-bold text-3xl text-[#0a0a0a] leading-tight">
                          {item.title}
                        </h3>
                        <p className="font-hand font-bold text-xl text-[#404040] leading-snug mt-1">
                          {item.caption}
                        </p>
                      </div>
                    </div>

                    {isPinned && (
                      <div className="mt-3 pt-2 border-t border-dashed border-[#0a0a0a]/25 flex items-center justify-between">
                        <span className="anim-stamp-slam bg-[#fef08a] border-2 border-[#dc2626] text-[#dc2626] font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 -rotate-2">
                          FAVOURITE CHAPTER ★
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Draggable 3D Law Mascot Stickers Tray for Memory Timeline */}
        <LawStickerTray
          boardRef={boardRef}
          placed={placedStickers}
          onChangePlaced={setPlacedStickers}
          trayTitle="Drag animated 3D law mascot stickers onto your Memory Timeline pages"
        />
      </div>
    </section>
  );
}
