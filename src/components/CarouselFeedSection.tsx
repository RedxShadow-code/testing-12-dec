import React, { useEffect, useMemo, useState } from 'react';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveCarouselFeedPhotos,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { FrameCarousel3D } from './FrameCarousel3D';
import { RoseSvg, SunflowerSvg } from './PaperMotifs';

function getCarouselSlotId(id: string): string {
  return id.startsWith('cf-custom-') ? id : `cf-${id}`;
}

export function CarouselFeedSection({
  insideMedia = {},
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const [selectedFrameIdx, setSelectedFrameIdx] = useState(0);
  const [autoSpin3D, setAutoSpin3D] = useState(true);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const photos = useMemo(
    () => resolveCarouselFeedPhotos(insideMedia),
    [insideMedia]
  );

  // Keep selectedFrameIdx safely bounded if host edits photos
  useEffect(() => {
    if (photos.length > 0 && selectedFrameIdx >= photos.length) {
      setSelectedFrameIdx(0);
    }
  }, [photos.length, selectedFrameIdx]);

  // Escape & arrow navigation for Lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((cur) =>
          cur === null ? null : (cur + 1) % photos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((cur) =>
          cur === null ? null : (cur - 1 + photos.length) % photos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, photos.length]);

  const lightboxPhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <section
      aria-label="The Frame Gallery"
      className="relative bg-[#141414] text-[#fffefa] border-y-4 border-[#0a0a0a]"
    >
      <div
        ref={revealRef}
        className={`relative scene-stage ${
          entered ? 'is-entered' : ''
        } w-full max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 flex flex-col gap-5`}
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/15 pb-3.5">
          <div>
            <span className="font-type text-[11px] uppercase tracking-[0.18em] text-[#facc15] block">
              3D Contact Sheet · {photos.length} Frames
            </span>
            <h2 className="font-hand font-bold text-[clamp(2.2rem,7.5vw,3.6rem)] leading-none text-[#fffefa] mt-1">
              Every frame in her corner
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setAutoSpin3D((v) => !v);
              }}
              className="bg-[#262320] text-[#fffefa] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3.5 py-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {autoSpin3D ? 'Pause 3D Ring' : 'Spin 3D Ring'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setLightboxIdx(selectedFrameIdx);
              }}
              className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3.5 py-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] shadow-[2px_3px_0_#0a0a0a]"
            >
              Open Selected ↗
            </button>
          </div>
        </div>

        {/* 3D Interactive Orbiting Photo Carousel Stage */}
        <FrameCarousel3D
          photos={photos}
          selectedIdx={selectedFrameIdx}
          onSelectIdx={setSelectedFrameIdx}
          onOpenLightbox={(idx) => setLightboxIdx(idx)}
          autoSpin={autoSpin3D}
          onToggleAutoSpin={() => setAutoSpin3D((v) => !v)}
        />

        {/* Tight, Flush Zero-Gap Contact Sheet Grid (no lifting, no tilts, no orphan spaces) */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-0 border-2 border-[#0a0a0a] bg-[#0a0a0a]">
          {photos.map((photo, globalIdx) => {
            const shortTitle = photo.label.replace(/^Frame \d+\s*·\s*/, '');
            const isSelected = selectedFrameIdx === globalIdx;
            return (
              <button
                key={photo.id}
                type="button"
                {...inspectAttrs({
                  tab: 'inside',
                  label: `35mm Frame · ${shortTitle}`,
                  insideSlotId: getCarouselSlotId(photo.id),
                  insideCategory: 'carousel',
                })}
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSelectedFrameIdx(globalIdx);
                  setLightboxIdx(globalIdx);
                }}
                aria-label={`Open ${photo.label}`}
                className={`group relative flex flex-col justify-between text-left cursor-pointer border border-[#0a0a0a] bg-[#fffefa] p-0 m-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#facc15] ${
                  isSelected
                    ? 'ring-2 ring-inset ring-[#facc15] bg-[#fefce8]'
                    : 'hover:bg-[#fefce8]'
                }`}
              >
                <div
                  className="relative w-full aspect-[3/4] overflow-hidden flex items-center justify-center border-b border-[#0a0a0a]/80"
                  style={{ backgroundColor: photo.bg }}
                >
                  {photo.imageUrl ? (
                    <img
                      src={photo.imageUrl}
                      alt={photo.label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-2 text-center">
                      <div className="w-9 h-9 mb-1">
                        {globalIdx % 2 === 0 ? (
                          <SunflowerSvg />
                        ) : (
                          <RoseSvg className="w-full h-full" />
                        )}
                      </div>
                      <span className="font-hand font-bold text-sm leading-tight text-[#0a0a0a] line-clamp-2">
                        {shortTitle}
                      </span>
                    </div>
                  )}
                  <span
                    className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 font-type text-[9px] font-bold tabular-nums border border-[#0a0a0a] ${
                      isSelected
                        ? 'bg-[#facc15] text-[#0a0a0a]'
                        : 'bg-[#0a0a0a]/80 text-[#fffefa]'
                    }`}
                  >
                    #{String(globalIdx + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                  <span className="font-hand font-bold text-base leading-none text-[#0a0a0a] truncate">
                    {shortTitle}
                  </span>
                  {photo.tag && (
                    <span className="bg-[#fef08a] border border-[#0a0a0a] px-1 py-0.5 font-type text-[7.5px] font-bold uppercase text-[#0a0a0a] max-w-[62px] truncate shrink-0">
                      {photo.tag}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-type uppercase tracking-[0.14em] text-[#a3a3a3] border-t border-white/10 pt-3">
          <span>Flush Contact Sheet · Zero Margin Gaps</span>
          <span className="tabular-nums">{photos.length} prints pinned</span>
        </div>
      </div>

      {/* Classic 35mm Contact Filmstrip Continuous Left-to-Right Flush Stream */}
      <div className="relative w-full overflow-hidden bg-[#100e0c] border-t-4 border-[#0a0a0a] py-2">
        <div className="film-sprocket-bar w-full mb-2" aria-hidden="true" />
        <div className="flex w-max anim-marquee-lr">
          {[...photos, ...photos].map((photo, idx) => {
            const realIdx = idx % photos.length;
            return (
              <button
                key={`${photo.id}-strip-${idx}`}
                type="button"
                {...inspectAttrs({
                  tab: 'inside',
                  label: `35mm Strip · ${photo.label}`,
                  insideSlotId: getCarouselSlotId(photo.id),
                  insideCategory: 'carousel',
                })}
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSelectedFrameIdx(realIdx);
                  setLightboxIdx(realIdx);
                }}
                aria-label={`Inspect ${photo.label}`}
                className="shrink-0 w-[134px] sm:w-[152px] border-y-2 border-r-2 border-[#0a0a0a] bg-[#fffefa] p-0 cursor-pointer text-left hover:bg-[#fefce8] transition-colors"
              >
                <div
                  className="relative aspect-[3/4] flex flex-col items-center justify-center overflow-hidden border-b border-[#0a0a0a]"
                  style={{ backgroundColor: photo.bg }}
                >
                  {photo.imageUrl ? (
                    <img
                      src={photo.imageUrl}
                      alt={photo.label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10">
                      {realIdx % 2 === 0 ? (
                        <SunflowerSvg />
                      ) : (
                        <RoseSvg className="w-10 h-10" />
                      )}
                    </div>
                  )}
                </div>
                <div className="px-2 py-1.5 flex items-baseline justify-between gap-1">
                  <p className="font-hand font-bold text-base leading-none text-[#0a0a0a] truncate">
                    {photo.label.replace(/^Frame \d+\s*·\s*/, '')}
                  </p>
                  <span className="font-type text-[9px] text-[#737373] tabular-nums shrink-0">
                    #{String(realIdx + 1).padStart(2, '0')}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        <div className="film-sprocket-bar w-full mt-2" aria-hidden="true" />
      </div>

      {/* Classic Editorial Lightbox Modal */}
      {lightboxPhoto && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.label}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.playPaperTap();
              setLightboxIdx(null);
            }
          }}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 anim-modal-bg"
        >
          <div className="paper-card-strong w-full max-w-md pt-4 px-4 pb-5 sm:pt-5 sm:px-5 sm:pb-6 text-left text-[#0a0a0a] max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="font-type text-xs font-bold uppercase tracking-[0.16em] text-[#dc2626] tabular-nums">
                Frame {String(lightboxIdx + 1).padStart(2, '0')} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setLightboxIdx(null);
                }}
                aria-label="Close lightbox"
                className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
              >
                Close ✕
              </button>
            </div>

            <div
              className="w-full flex items-center justify-center overflow-hidden bg-[#181614] max-h-[56vh] border-2 border-[#0a0a0a]"
              style={{
                backgroundColor: lightboxPhoto.imageUrl
                  ? '#181614'
                  : lightboxPhoto.bg,
              }}
            >
              {lightboxPhoto.imageUrl ? (
                <img
                  src={lightboxPhoto.imageUrl}
                  alt={lightboxPhoto.label}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="max-h-[54vh] w-auto max-w-full object-contain mx-auto"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center aspect-[3/4]">
                  <div className="w-24 h-24 mb-2">
                    {lightboxIdx % 2 === 0 ? (
                      <SunflowerSvg />
                    ) : (
                      <RoseSvg className="w-24 h-24" />
                    )}
                  </div>
                  <span className="font-type text-xs uppercase tracking-widest text-[#525252]">
                    {lightboxPhoto.label}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4">
              <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a]">
                {lightboxPhoto.label}
              </h3>
              <p className="font-type text-xs leading-relaxed text-[#404040] mt-2">
                {lightboxPhoto.caption}
              </p>
            </div>

            <div className="mt-5 pt-3 border-t border-dashed border-[#0a0a0a]/25 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  const prev = (lightboxIdx - 1 + photos.length) % photos.length;
                  setSelectedFrameIdx(prev);
                  setLightboxIdx(prev);
                }}
                className="bg-[#f5f5f5] border-2 border-[#0a0a0a] text-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[40px]"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  const next = (lightboxIdx + 1) % photos.length;
                  setSelectedFrameIdx(next);
                  setLightboxIdx(next);
                }}
                className="bg-[#facc15] border-2 border-[#0a0a0a] text-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[40px]"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
