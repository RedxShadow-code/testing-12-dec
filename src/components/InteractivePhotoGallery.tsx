import React, { useEffect, useMemo, useState } from 'react';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveCarouselFeedPhotos,
  resolveHostAlbumPhotos,
  resolveMainSectionCopy,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { PhotoCorners, RoseSvg, SunflowerSvg } from './PaperMotifs';

interface AlbumPhoto {
  id: string;
  label: string;
  caption: string;
  tag?: string;
  imageUrl?: string;
  bg: string;
  isUpload?: boolean;
  isHostAlbum?: boolean;
}

const STORAGE_KEY_ALBUM_UPLOADS = 'tfy-user-photo-album-v1';

function loadAlbumUploads(): AlbumPhoto[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ALBUM_UPLOADS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AlbumPhoto[]) : [];
  } catch {
    return [];
  }
}

function saveAlbumUploads(items: AlbumPhoto[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY_ALBUM_UPLOADS, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

function fileToAlbumDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const valid = ['image/png', 'image/jpeg', 'image/webp'];
    if (file.type && !valid.includes(file.type)) {
      reject(new Error('Please choose a PNG, JPG, or WebP photo.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(1, img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas rendering unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function InteractivePhotoGallery({
  insideMedia = {},
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const [uploads, setUploads] = useState<AlbumPhoto[]>(() => loadAlbumUploads());
  const [captionInput, setCaptionInput] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const [slideIdx, setSlideIdx] = useState<number | null>(null);
  const [slideshowPlaying, setSlideshowPlaying] = useState(false);

  const sectionCopy = useMemo(
    () => resolveMainSectionCopy(insideMedia),
    [insideMedia]
  );

  const hostAlbumPhotos = useMemo<AlbumPhoto[]>(
    () =>
      resolveHostAlbumPhotos(insideMedia).map((p) => ({
        id: p.id,
        label: p.label,
        caption: p.caption,
        tag: p.tag,
        imageUrl: p.imageUrl,
        bg: p.bg,
        isHostAlbum: true,
      })),
    [insideMedia]
  );

  const starterPhotos = useMemo<AlbumPhoto[]>(
    () =>
      resolveCarouselFeedPhotos(insideMedia)
        .slice(0, 4)
        .map((p) => ({
          id: p.id,
          label: p.label.replace(/^Frame \d+\s*·\s*/, ''),
          caption: p.caption,
          tag: p.tag,
          imageUrl: p.imageUrl,
          bg: p.bg,
        })),
    [insideMedia]
  );

  const allPhotos = [...uploads, ...hostAlbumPhotos, ...starterPhotos];

  // Auto-advance smooth slideshow when playing inside lightbox
  useEffect(() => {
    if (slideIdx === null || !slideshowPlaying || allPhotos.length <= 1) return;
    const id = window.setInterval(() => {
      soundEngine.playPaperTap();
      setSlideIdx((cur) =>
        cur === null ? null : (cur + 1) % allPhotos.length
      );
    }, 3200);
    return () => window.clearInterval(id);
  }, [slideIdx, slideshowPlaying, allPhotos.length]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (slideIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSlideshowPlaying(false);
        setSlideIdx(null);
      } else if (e.key === 'ArrowRight') {
        setSlideIdx((cur) =>
          cur === null ? null : (cur + 1) % allPhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setSlideIdx((cur) =>
          cur === null ? null : (cur - 1 + allPhotos.length) % allPhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slideIdx, allPhotos.length]);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setUploading(true);
    setUploadError('');
    try {
      const added: AlbumPhoto[] = [];
      for (const file of files.slice(0, 6)) {
        const dataUrl = await fileToAlbumDataUrl(file);
        const cleanTitle =
          captionInput.trim() ||
          file.name.replace(/\.[^/.]+$/, '').slice(0, 28) ||
          'Uploaded Memory';
        added.push({
          id: `up-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
          label: cleanTitle,
          caption: 'Added to the keepsake slideshow album',
          imageUrl: dataUrl,
          bg: '#fefce8',
          isUpload: true,
        });
      }

      const next = [...added, ...uploads].slice(0, 18);
      if (!saveAlbumUploads(next)) {
        setUploadError('Browser photo storage is full — delete an older upload first.');
      } else {
        soundEngine.playUnlockChime();
        setUploads(next);
        setCaptionInput('');
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not add uploaded photo.'
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveUpload = (id: string) => {
    soundEngine.playPaperTap();
    const next = uploads.filter((u) => u.id !== id);
    saveAlbumUploads(next);
    setUploads(next);
  };

  const activeSlide = slideIdx !== null ? allPhotos[slideIdx] : null;

  return (
    <section
      aria-label="Interactive Photo Album & Slideshow"
      className="py-24 px-5 border-y-4 border-[#0a0a0a]"
      style={{ background: 'var(--desk)' }}
    >
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Interactive Album Heading',
              insideSlotId: 'interactive-album-header',
              insideCategory: 'carousel',
            })}
            className="text-left"
          >
            <span className="font-type text-xs uppercase tracking-[0.18em] text-[#dc2626] font-bold">
              {sectionCopy.albumBadge}
            </span>
            <h2 className="font-hand font-bold text-[clamp(2.6rem,9vw,4.3rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa] mt-1">
              {sectionCopy.albumTitle}
            </h2>
            <p className="font-hand font-bold text-2xl text-[#525252] dark:text-[#d4d4d4] mt-1">
              {sectionCopy.albumSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setSlideIdx(0);
              setSlideshowPlaying(true);
            }}
            className="paper-card bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px]"
          >
            ▶ Start Slideshow ({allPhotos.length})
          </button>
        </div>

        {/* Upload Strip */}
        <div className="paper-card-strong bg-[#fffefa] border-2 border-[#0a0a0a] p-4 sm:p-5 mb-8 text-left">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <label className="md:col-span-5 block">
              <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-1">
                Polaroid Caption (optional)
              </span>
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                placeholder="e.g. Our birthday coffee run"
                maxLength={36}
                className="w-full bg-[#fefce8] border-2 border-[#0a0a0a] px-3 py-2 font-hand font-bold text-xl text-[#0a0a0a]"
              />
            </label>

            <label className="md:col-span-7 block">
              <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-1">
                Upload Photos (PNG, JPG, WebP)
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                disabled={uploading}
                onChange={handleUploadFiles}
                className="block w-full font-type text-xs bg-[#f5f3ed] border-2 border-[#0a0a0a] p-2 cursor-pointer"
              />
            </label>
          </div>
          {uploadError && (
            <p className="font-type text-xs font-bold text-[#dc2626] mt-2">
              {uploadError}
            </p>
          )}
        </div>

        {/* Polaroid Album Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {allPhotos.map((item, idx) => {
            const inspectTarget = item.isHostAlbum
              ? {
                  tab: 'inside' as const,
                  label: `Shared Album · ${item.label}`,
                  insideSlotId: item.id,
                  insideCategory: 'carousel' as const,
                }
              : !item.isUpload
              ? {
                  tab: 'inside' as const,
                  label: `35mm Frame · ${item.label}`,
                  insideSlotId: item.id.startsWith('cf-custom-')
                    ? item.id
                    : `cf-${item.id}`,
                  insideCategory: 'carousel' as const,
                }
              : null;
            return (
              <div
                key={item.id}
                {...inspectAttrs(inspectTarget)}
                style={{
                  transform: `rotate(${((idx % 5) - 2) * 1.1}deg)`,
                }}
                className="polaroid-frame paper-card group relative pt-2.5 px-2.5 pb-4 text-left transition-transform hover:-translate-y-1"
              >
              <i className="paper-tape" style={{ width: 52, marginLeft: -26 }} />

              {item.isUpload && (
                <button
                  type="button"
                  onClick={() => handleRemoveUpload(item.id)}
                  aria-label={`Remove ${item.label}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute -top-2 -right-2 z-30 w-6 h-6 bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-xs font-bold flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSlideshowPlaying(false);
                  setSlideIdx(idx);
                }}
                aria-label={`View ${item.label} in slideshow`}
                className="w-full text-left bg-transparent border-0 p-0 cursor-pointer block"
              >
                <div
                  className="polaroid-window aspect-square overflow-hidden flex items-center justify-center"
                  style={{ backgroundColor: item.bg }}
                >
                  <PhotoCorners size="sm" variant="ink" />
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="p-3 text-center flex flex-col items-center">
                      <div className="w-12 h-12 mb-1">
                        {idx % 2 === 0 ? (
                          <SunflowerSvg />
                        ) : (
                          <RoseSvg className="w-12 h-12" />
                        )}
                      </div>
                      <span className="font-type text-[10px] text-[#525252]">
                        {item.label}
                      </span>
                    </div>
                  )}
                </div>
                <p className="font-hand font-bold text-xl leading-tight text-[#0a0a0a] mt-2 truncate">
                  {item.label}
                </p>
                <div className="flex items-center justify-between gap-1.5 mt-0.5">
                  <span className="font-type text-[9px] uppercase tracking-wider text-[#737373] truncate">
                    {item.isUpload
                      ? 'Uploaded Print'
                      : item.isHostAlbum
                        ? 'Shared Album Print'
                        : 'Archive Slot'}
                  </span>
                  {item.tag && (
                    <span className="bg-[#fef08a] border border-[#0a0a0a] px-1 py-0.5 font-type text-[8px] font-bold uppercase text-[#0a0a0a] shrink-0">
                      {item.tag}
                    </span>
                  )}
                </div>
              </button>
            </div>
            );
          })}
        </div>
      </div>

      {/* Smooth Slideshow & Lightbox Viewer */}
      {activeSlide && slideIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeSlide.label}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSlideshowPlaying(false);
              setSlideIdx(null);
            }
          }}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 anim-modal-bg"
        >
          <div className="polaroid-frame paper-card-strong w-full max-w-xl pt-4 px-4 pb-6 sm:pt-5 sm:px-5 sm:pb-7 text-left">
            <i className="paper-tape" />

            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="font-type text-xs font-bold uppercase tracking-[0.16em] text-[#dc2626] tabular-nums">
                Slide {String(slideIdx + 1).padStart(2, '0')} /{' '}
                {String(allPhotos.length).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setSlideshowPlaying((p) => !p);
                  }}
                  className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer min-h-[36px]"
                >
                  {slideshowPlaying ? '❚❚ Pause Show' : '▶ Auto Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSlideshowPlaying(false);
                    setSlideIdx(null);
                  }}
                  className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
                >
                  Close ✕
                </button>
              </div>
            </div>

            <div
              key={activeSlide.id}
              className="polaroid-window aspect-[4/3] w-full flex items-center justify-center overflow-hidden anim-modal-bg"
              style={{ backgroundColor: activeSlide.bg }}
            >
              <PhotoCorners size="lg" variant="ink" />
              {activeSlide.imageUrl ? (
                <img
                  src={activeSlide.imageUrl}
                  alt={activeSlide.label}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-24 h-24 mb-2">
                    {slideIdx % 2 === 0 ? (
                      <SunflowerSvg />
                    ) : (
                      <RoseSvg className="w-24 h-24" />
                    )}
                  </div>
                  <span className="font-type text-xs uppercase tracking-widest text-[#525252]">
                    {activeSlide.label}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a]">
                  {activeSlide.label}
                </h3>
                {activeSlide.tag && (
                  <span className="bg-[#facc15] border border-[#0a0a0a] px-2 py-0.5 font-type text-[10px] font-bold uppercase text-[#0a0a0a]">
                    {activeSlide.tag}
                  </span>
                )}
              </div>
              <p className="font-type text-xs text-[#525252] mt-1.5">
                {activeSlide.caption}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-dashed border-[#0a0a0a]/25 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSlideIdx(
                    (slideIdx - 1 + allPhotos.length) % allPhotos.length
                  );
                }}
                className="bg-[#f5f5f5] border-2 border-[#0a0a0a] text-[#0a0a0a] font-type font-bold text-xs uppercase px-4 py-2 cursor-pointer min-h-[40px]"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSlideIdx((slideIdx + 1) % allPhotos.length);
                }}
                className="bg-[#facc15] border-2 border-[#0a0a0a] text-[#0a0a0a] font-type font-bold text-xs uppercase px-4 py-2 cursor-pointer min-h-[40px]"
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
