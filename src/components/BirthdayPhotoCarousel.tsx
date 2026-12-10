import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import cafeTableImg from '../assets/images/carousel_cafe_table_1796304914124.jpg';
import sunflowerDriveImg from '../assets/images/carousel_sunflower_drive_1796304914587.jpg';
import studyDeskImg from '../assets/images/carousel_study_desk_1796304914471.jpg';
import birthdayTableImg from '../assets/images/carousel_birthday_table_1796304914572.jpg';
import type { MysteryPayload } from '../lib/crypto';
import { inspectAttrs, type AdminInspectTarget } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveCarouselFeedPhotos,
  resolveHostAlbumPhotos,
  resolveOpeningPolaroid,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';

export interface CarouselSlide {
  id: string;
  title: string;
  subtitle: string;
  caption: string;
  imageUrl: string;
  frameCode: string;
}

interface BirthdayPhotoCarouselProps {
  openingPhotoUrl?: string | null;
  insideMedia?: Record<string, InsideMediaEntry>;
  unlockedMap?: Record<number, MysteryPayload>;
  day12Public?: MysteryPayload | null;
  confettiIntensity?: number;
}

function isDirectVideoMedia(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return (
    lower.startsWith('/api/media/') ||
    /\.(mp4|webm|mov)(\?.*)?$/.test(lower)
  );
}

const ARCHIVAL_BASE_SLIDES: CarouselSlide[] = [
  {
    id: 'slide-cafe-27',
    title: 'Table No. 27 · Golden Hour',
    subtitle: 'SUNLIT WINDOWS & TWO ICED COFFEES',
    caption:
      'Every good story starts with an unhurried table by the window, warm light across oak wood, and a small handwritten card.',
    imageUrl: cafeTableImg,
    frameCode: 'REEL 01 · CAFÉ',
  },
  {
    id: 'slide-sunflower-drive',
    title: 'Own Keys & Yellow Sunflowers',
    subtitle: 'GOLDEN HOUR ON THE OPEN ROAD',
    caption:
      'Music slightly too loud, windows rolled down for the evening breeze, and bright sunflowers riding shotgun.',
    imageUrl: sunflowerDriveImg,
    frameCode: 'REEL 02 · DRIVE',
  },
  {
    id: 'slide-chambers-desk',
    title: 'Case Files, Espresso & Grit',
    subtitle: 'CHAMBERS ARCHIVE · QUIET FOCUS',
    caption:
      'Leather-bound precedents, careful margin notes in brass ink, and a pressed flower tucked between pages.',
    imageUrl: studyDeskImg,
    frameCode: 'REEL 03 · LAW',
  },
  {
    id: 'slide-birthday-candle',
    title: 'One Taper Candle & Sealed Wishes',
    subtitle: 'MIDNIGHT RESERVED FOR YOU',
    caption:
      'Saved at the end of the twelve-hour road: one quiet candlelit slice, wax-sealed envelopes, and a table kept in your name.',
    imageUrl: birthdayTableImg,
    frameCode: 'REEL 04 · TABLE 27',
  },
];

export function BirthdayPhotoCarousel({
  openingPhotoUrl,
  insideMedia = {},
  unlockedMap = {},
  day12Public = null,
}: BirthdayPhotoCarouselProps) {
  const { ref: sectionRef, entered } = useSceneReveal<HTMLElement>(0.08);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [isHovered, setIsHovered] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const pointerStartX = useRef<number | null>(null);

  const slides = useMemo<CarouselSlide[]>(() => {
    const dynamicSlides: CarouselSlide[] = [];
    const seenUrls = new Set<string>();

    const pushPhotoSlide = (slide: CarouselSlide) => {
      const clean = slide.imageUrl.trim();
      if (!clean || isDirectVideoMedia(clean) || seenUrls.has(clean)) return;
      seenUrls.add(clean);
      dynamicSlides.push({ ...slide, imageUrl: clean });
    };

    const resolvedOpening = resolveOpeningPolaroid(insideMedia, openingPhotoUrl);
    if (resolvedOpening.imageUrl.trim()) {
      pushPhotoSlide({
        id: 'slide-opening-polaroid',
        title: resolvedOpening.caption || 'The Opening Keepsake',
        subtitle: 'HOST OPENING POLAROID',
        caption: 'Pinned to the very top of your countdown desk.',
        imageUrl: resolvedOpening.imageUrl,
        frameCode: 'OPENING · 00',
      });
    }

    const combinedPayloads: Array<[number, MysteryPayload]> = Object.entries(unlockedMap)
      .map(([k, v]) => [Number(k), v] as [number, MysteryPayload])
      .filter(([d]) => Number.isInteger(d) && d >= 1 && d <= 12);

    if (day12Public && !unlockedMap[12]) {
      combinedPayloads.push([12, day12Public]);
    }

    combinedPayloads
      .sort((a, b) => b[0] - a[0])
      .forEach(([day, payload]) => {
        if (payload.mediaUrl) {
          pushPhotoSlide({
            id: `slide-cp-${day}`,
            title: payload.title || `Hour ${day} Memory`,
            subtitle: `UNLOCKED CHECKPOINT · HOUR ${day}`,
            caption: payload.caption || `Unlocked photo keepsake for Hour ${day}.`,
            imageUrl: payload.mediaUrl,
            frameCode: `HR ${String(day).padStart(2, '0')}`,
          });
        }
      });

    for (const albumItem of resolveHostAlbumPhotos(insideMedia)) {
      pushPhotoSlide({
        id: `slide-album-${albumItem.id}`,
        title: albumItem.label,
        subtitle: 'SHARED KEEPSAKE ALBUM',
        caption: albumItem.caption,
        imageUrl: albumItem.imageUrl,
        frameCode: 'ALBUM · PRINT',
      });
    }

    resolveCarouselFeedPhotos(insideMedia).forEach((frame, idx) => {
      if (frame.imageUrl) {
        pushPhotoSlide({
          id: `slide-inside-${frame.id}`,
          title: frame.label.replace(/^Frame \d+\s*·\s*/, ''),
          subtitle: 'CONTACT SHEET · INSIDE ARCHIVE',
          caption: frame.caption,
          imageUrl: frame.imageUrl,
          frameCode: `FRAME ${String(idx + 1).padStart(2, '0')}`,
        });
      }
    });

    for (const item of ARCHIVAL_BASE_SLIDES) {
      pushPhotoSlide(item);
    }

    return dynamicSlides;
  }, [openingPhotoUrl, insideMedia, unlockedMap, day12Public]);

  const total = slides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const activeSlide = slides[safeIndex];

  const goToIndex = useCallback(
    (next: number, playTick = true) => {
      if (total <= 1) return;
      if (playTick) soundEngine.playPaperTap();
      const normalized = ((next % total) + total) % total;
      setActiveIndex(normalized);
    },
    [total]
  );

  const handleNext = useCallback(
    (playTick = true) => {
      goToIndex(safeIndex + 1, playTick);
    },
    [goToIndex, safeIndex]
  );

  const handlePrev = useCallback(
    (playTick = true) => {
      goToIndex(safeIndex - 1, playTick);
    },
    [goToIndex, safeIndex]
  );

  // Automatic cycling timer (pauses cleanly on manual pause or hover/focus)
  useEffect(() => {
    if (isPaused || isHovered || total <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((cur) => (cur + 1) % total);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, isHovered, total]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext(true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev(true);
    }
  };

  if (!activeSlide) return null;

  return (
    <section
      ref={sectionRef}
      aria-label="Birthday Memory Photo Carousel"
      className={`scene-stage ${
        entered ? 'is-entered' : ''
      } relative z-10 max-w-[960px] mx-auto px-5 pt-4 pb-10`}
    >
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Curated Birthday Photo Carousel"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-4 sm:p-6 relative focus-visible:outline-2 focus-visible:outline-[#dc2626]"
      >
        <i className="paper-tape" />

        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-dashed border-[#0a0a0a]/25">
          <div>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
              35mm Contact Sheet · Table No. 27
            </span>
            <h3 className="font-hand font-bold text-3xl sm:text-[2.2rem] leading-none text-[#0a0a0a] mt-0.5 m-0">
              Snapshots Along the Road
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252] tabular-nums">
              Frame {String(safeIndex + 1).padStart(2, '0')} /{' '}
              {String(total).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setIsPaused((p) => !p);
              }}
              aria-pressed={isPaused}
              className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap min-h-[36px]"
            >
              {isPaused ? '▶ Resume' : '❚❚ Pause'}
            </button>
          </div>
        </div>

        {/* Viewport Track + Manual Controls */}
        <div
          className="relative bg-[#0a0a0a] border-2 border-[#0a0a0a] overflow-hidden select-none"
          onPointerDown={(e) => {
            pointerStartX.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (pointerStartX.current === null) return;
            const deltaX = e.clientX - pointerStartX.current;
            pointerStartX.current = null;
            if (Math.abs(deltaX) > 42) {
              if (deltaX < 0) handleNext(true);
              else handlePrev(true);
            }
          }}
        >
          {/* Slide Track */}
          <div
            className="flex transition-transform duration-700 ease-out will-change-transform"
            style={{ transform: `translate3d(-${safeIndex * 100}%, 0, 0)` }}
          >
            {slides.map((slide) => {
              const hasErr = Boolean(failedImages[slide.id]);
              let inspectTarget: AdminInspectTarget = {
                tab: 'inside',
                label: `Carousel · ${slide.title}`,
                insideCategory: 'carousel',
              };
              if (slide.id === 'slide-opening-polaroid') {
                inspectTarget = {
                  tab: 'inside',
                  label: 'Opening Desk Polaroid',
                  insideSlotId: 'opening-polaroid',
                  insideCategory: 'hero_clips',
                };
              } else if (slide.id.startsWith('slide-cp-')) {
                const cpDay = Number(slide.id.replace('slide-cp-', ''));
                inspectTarget = {
                  tab: 'checkpoints',
                  label: `Hour ${cpDay} Checkpoint Media`,
                  day: Number.isInteger(cpDay) ? cpDay : undefined,
                };
              } else if (slide.id.startsWith('slide-album-')) {
                inspectTarget = {
                  tab: 'inside',
                  label: `Album Print · ${slide.title}`,
                  insideSlotId: slide.id.replace('slide-album-', ''),
                  insideCategory: 'carousel',
                };
              } else if (slide.id.startsWith('slide-inside-')) {
                const rawFrameId = slide.id.replace('slide-inside-', '');
                inspectTarget = {
                  tab: 'inside',
                  label: `35mm Frame · ${slide.title}`,
                  insideSlotId: rawFrameId.startsWith('cf-custom-')
                    ? rawFrameId
                    : `cf-${rawFrameId}`,
                  insideCategory: 'carousel',
                };
              }
              return (
                <div
                  key={slide.id}
                  {...inspectAttrs(inspectTarget)}
                  className="w-full shrink-0 grid grid-cols-1 md:grid-cols-12 bg-[#0a0a0a]"
                >
                  {/* Image Pane */}
                  <div className="md:col-span-7 relative aspect-[4/3] bg-[#171717] overflow-hidden">
                    {!hasErr ? (
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        referrerPolicy="no-referrer"
                        loading={slide.id === slides[safeIndex]?.id ? 'eager' : 'lazy'}
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [slide.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#1c1917] text-[#fefce8]">
                        <span className="font-type text-[10px] uppercase tracking-widest text-[#facc15]">
                          {slide.frameCode}
                        </span>
                        <p className="font-hand font-bold text-3xl mt-2">
                          {slide.title}
                        </p>
                      </div>
                    )}
                    {/* Subtle film frame code tag */}
                    <span className="absolute top-3 left-3 bg-[#0a0a0a]/85 text-[#facc15] border border-[#facc15]/60 font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5">
                      {slide.frameCode}
                    </span>
                  </div>

                  {/* Editorial Story Caption Pane */}
                  <div className="md:col-span-5 bg-[#fffefa] text-[#0a0a0a] p-5 sm:p-6 flex flex-col justify-between border-t-2 md:border-t-0 md:border-l-2 border-[#0a0a0a]">
                    <div>
                      <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
                        {slide.subtitle}
                      </span>
                      <h4 className="font-hand font-bold text-3xl sm:text-[2.1rem] leading-tight text-[#0a0a0a] mt-1 m-0">
                        {slide.title}
                      </h4>
                      <p className="font-type text-xs sm:text-[13px] leading-relaxed text-[#262626] mt-3 mb-0">
                        {slide.caption}
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-dashed border-[#0a0a0a]/25 flex items-center justify-between gap-2">
                      <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                        {isPaused || isHovered ? 'Manual Browse' : 'Auto-Cycling · 4.5s'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePrev(true)}
                          aria-label="Previous memory photo"
                          className="bg-[#f5f3ed] hover:bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase px-3 py-1.5 cursor-pointer whitespace-nowrap min-h-[38px]"
                        >
                          ← Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNext(true)}
                          aria-label="Next memory photo"
                          className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase px-3 py-1.5 cursor-pointer whitespace-nowrap min-h-[38px] shadow-[2px_2px_0_#0a0a0a]"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Contact-Sheet Thumbnail Strip & Slide Dots */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Select photo slide"
          >
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`View ${slide.title} (${idx + 1} of ${total})`}
                  onClick={() => goToIndex(idx, true)}
                  className={`border-2 border-[#0a0a0a] p-0.5 cursor-pointer transition-transform ${
                    active
                      ? 'bg-[#facc15] -translate-y-0.5 shadow-[2px_2px_0_#0a0a0a]'
                      : 'bg-white opacity-75 hover:opacity-100'
                  }`}
                >
                  {!failedImages[slide.id] ? (
                    <img
                      src={slide.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-12 h-9 object-cover block"
                    />
                  ) : (
                    <span className="w-12 h-9 flex items-center justify-center font-type text-[9px] font-bold">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Minimal Dots Progress */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {slides.map((s, idx) => (
              <span
                key={s.id}
                className={`h-2 transition-all border border-[#0a0a0a] ${
                  idx === safeIndex ? 'w-6 bg-[#dc2626]' : 'w-2 bg-[#e5e5e5]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
