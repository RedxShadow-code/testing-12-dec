import React, { useEffect, useState } from 'react';
import { CONFIG } from '../config';
import { soundEngine } from '../lib/sound';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { RoseSvg, SunflowerSvg } from './PaperMotifs';
import { type StoryShareInput } from './SecretTelegramToast';

import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  type CountdownMode,
} from '../lib/countdown';
import { type ReelFilterPreset } from '../lib/crypto';

export interface ReelCheckpointItem {
  day: number;
  title: string;
  caption: string;
  videoUrl?: string;
  filterPreset?: ReelFilterPreset;
}

interface InstagramReelViewerProps {
  open: boolean;
  onClose: () => void;
  reels: ReelCheckpointItem[];
  initialDay: number | null;
  countdownMode?: CountdownMode;
  onShareToStory?: (payload: StoryShareInput) => void;
}

type FilmFilterKey = ReelFilterPreset;

const FILM_FILTERS: Record<
  FilmFilterKey,
  { label: string; cssFilter: string; tintOverlay: string }
> = {
  kodak: {
    label: 'Kodak 400',
    cssFilter: 'contrast(1.12) saturate(1.22) sepia(0.18)',
    tintOverlay: 'rgba(250, 204, 21, 0.08)',
  },
  super8: {
    label: 'Super 8',
    cssFilter: 'sepia(0.56) contrast(1.18) brightness(0.95)',
    tintOverlay: 'rgba(180, 83, 9, 0.14)',
  },
  noir: {
    label: 'Noir 35mm',
    cssFilter: 'grayscale(1) contrast(1.35) brightness(0.94)',
    tintOverlay: 'rgba(10, 10, 10, 0.12)',
  },
  sunlit: {
    label: 'Sunlit Fade',
    cssFilter: 'contrast(0.95) brightness(1.06) saturate(1.28)',
    tintOverlay: 'rgba(254, 240, 138, 0.1)',
  },
};

const FILTER_ORDER: FilmFilterKey[] = ['kodak', 'super8', 'noir', 'sunlit'];

function isVideoMediaUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    /^\/api\/media\/[a-f0-9-]{36}\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed) ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(trimmed)
  );
}

export function InstagramReelViewer({
  open,
  onClose,
  reels,
  initialDay,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  onShareToStory,
}: InstagramReelViewerProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const shortPrefix = formatCheckpointShortPrefix(countdownMode);
  const [activeIdx, setActiveIdx] = useState(0);
  const [filterKey, setFilterKey] = useState<FilmFilterKey>('kodak');
  const [muted, setMuted] = useState(true);
  const [likedDays, setLikedDays] = useState<Record<number, boolean>>({});
  const [loopTick, setLoopTick] = useState(0);

  useEffect(() => {
    if (!open || reels.length === 0) return;
    const found = reels.findIndex((r) => r.day === initialDay);
    const idx = found >= 0 ? found : 0;
    setActiveIdx(idx);
    const preset = reels[idx]?.filterPreset;
    if (preset) {
      setFilterKey(preset);
    }
  }, [open, initialDay, reels]);

  // Stepped 24fps film timecode + fallback scene loop ticker
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setLoopTick((t) => (t + 1) % 120);
    }, 125);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setActiveIdx((i) => (i + 1) % Math.max(1, reels.length));
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setActiveIdx(
          (i) => (i - 1 + Math.max(1, reels.length)) % Math.max(1, reels.length)
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, reels.length]);

  if (!open || reels.length === 0) return null;

  const current = reels[activeIdx] ?? reels[0];
  const filterDef = FILM_FILTERS[filterKey];
  const fallbackConfigVideo =
    current.day % 3 === 0
      ? CONFIG.COOKING_VIDEO_URL
      : current.day % 3 === 1
      ? CONFIG.DANCING_VIDEO_URL
      : CONFIG.DRIVING_VIDEO_URL;
  const resolvedVideoUrl = isVideoMediaUrl(current.videoUrl)
    ? current.videoUrl
    : isVideoMediaUrl(fallbackConfigVideo)
    ? fallbackConfigVideo
    : '';

  const secs = String(Math.floor(loopTick / 8) % 15).padStart(2, '0');
  const frames = String((loopTick * 3) % 24).padStart(2, '0');
  const progressPct = ((loopTick % 120) / 119) * 100;
  const reelSceneIdx = Math.floor(loopTick / 24) % 4;
  const isLiked = Boolean(likedDays[current.day]);

  const cycleFilter = () => {
    soundEngine.playPaperTap();
    const cur = FILTER_ORDER.indexOf(filterKey);
    setFilterKey(FILTER_ORDER[(cur + 1) % FILTER_ORDER.length]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Checkpoint ${current.day} Instagram Reel Viewer`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playPaperTap();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-[#050505]/92 flex items-center justify-center p-3 sm:p-5 anim-modal-bg"
    >
      {/* 9:16 Film-Reel Vertical Frame */}
      <div className="relative w-full max-w-[390px] aspect-[9/16] max-h-[90vh] bg-[#0a0a0a] border-[3px] border-[#facc15] shadow-[8px_10px_0_#000000] overflow-hidden flex">
        {/* Left Animated 35mm Film Sprocket Strip */}
        <div
          aria-hidden="true"
          className="w-4 sm:w-5 bg-[#0a0a0a] border-r border-white/15 shrink-0 reel-sprocket-vertical"
        />

        {/* Main Filtered Reel Canvas */}
        <div className="relative flex-1 overflow-hidden bg-[#141414]">
          {/* Top Progress & Reel Header Bar */}
          <div className="absolute top-0 inset-x-0 z-30 p-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
            <div className="w-full h-1 bg-white/25 overflow-hidden mb-2.5">
              <div
                className="h-full bg-[#facc15] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <MoltenWaxSeal
                  text={`${shortPrefix}${current.day}`}
                  size="xs"
                  variant="crimson"
                  pouring={false}
                />
                <div className="text-left min-w-0">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15] block truncate">
                    IG Reel · {unitPrefix} {current.day}
                  </span>
                  <span className="font-type text-[10px] text-white/80 block tabular-nums">
                    REC 00:00:{secs}:{frames} · {filterDef.label}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onClose();
                }}
                aria-label="Close Reel viewer"
                className="bg-[#dc2626] text-white border border-white/40 font-type text-[11px] font-bold px-2.5 py-1 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Filtered Looping Video OR Animated CSS Film Reel Sequence */}
          <div
            className="absolute inset-0 reel-shutter-flicker"
            style={{ filter: filterDef.cssFilter }}
          >
            {resolvedVideoUrl ? (
              <video
                key={`${current.day}-${resolvedVideoUrl}`}
                src={resolvedVideoUrl}
                autoPlay
                loop
                muted={muted}
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              /* Looping CSS Film-Reel Frame Sequence when checkpoint uses photo or storyboard */
              <div
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative transition-colors duration-500"
                style={{
                  backgroundColor:
                    reelSceneIdx === 0
                      ? '#2b1212'
                      : reelSceneIdx === 1
                      ? '#1f1a14'
                      : reelSceneIdx === 2
                      ? '#141c24'
                      : '#261d12',
                }}
              >
                {current.videoUrl?.trim() && !isVideoMediaUrl(current.videoUrl.trim()) ? (
                  <img
                    src={current.videoUrl.trim()}
                    alt={current.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-[64%] object-cover border-[3px] border-[#fffefa] shadow-[4px_5px_0_rgba(0,0,0,0.65)] transition-transform duration-700"
                    style={{
                      transform: `scale(${1 + (reelSceneIdx % 2) * 0.05}) rotate(${
                        reelSceneIdx % 2 === 0 ? -1.5 : 1.5
                      }deg)`,
                    }}
                  />
                ) : (
                  <div
                    className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-5 w-[86%] flex flex-col items-center justify-center gap-3 transition-transform duration-500"
                    style={{
                      transform: `rotate(${
                        reelSceneIdx % 2 === 0 ? -2 : 2
                      }deg) scale(${1 + (reelSceneIdx % 2) * 0.03})`,
                    }}
                  >
                    <div className="w-20 h-20">
                      {reelSceneIdx % 2 === 0 ? (
                        <SunflowerSvg />
                      ) : (
                        <RoseSvg className="w-20 h-20" />
                      )}
                    </div>
                    <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626]">
                      SUPER 8 FRAME 0{reelSceneIdx + 1} / 04 · LOOPING
                    </span>
                    <p className="font-hand font-bold text-3xl text-[#0a0a0a] leading-tight">
                      {current.title}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* CSS Color Grade Tint & Animated Film Grain + Vignette */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundColor: filterDef.tintOverlay,
                boxShadow: 'inset 0 0 68px rgba(0, 0, 0, 0.72)',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute -inset-6 pointer-events-none opacity-35 reel-film-grain"
            />
          </div>

          {/* Right-Side IG Reel Interactive Rail */}
          <div className="absolute right-2.5 bottom-28 z-30 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUnlockChime();
                setLikedDays((prev) => ({
                  ...prev,
                  [current.day]: !prev[current.day],
                }));
              }}
              aria-label="Stamp Heart Reaction"
              className={`w-11 h-11 border-2 border-[#0a0a0a] flex flex-col items-center justify-center cursor-pointer shadow-[2px_3px_0_#0a0a0a] ${
                isLiked ? 'bg-[#dc2626] text-white' : 'bg-[#fffefa] text-[#0a0a0a]'
              }`}
            >
              <span className="text-lg leading-none">{isLiked ? '❤️' : '🤍'}</span>
              <span className="font-type text-[8px] font-bold uppercase">
                {isLiked ? 'Liked' : 'Like'}
              </span>
            </button>

            <button
              type="button"
              onClick={cycleFilter}
              aria-label="Switch CSS film reel filter"
              className="w-11 h-11 bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] flex flex-col items-center justify-center cursor-pointer shadow-[2px_3px_0_#0a0a0a]"
            >
              <span className="text-base leading-none">🎞️</span>
              <span className="font-type text-[8px] font-bold uppercase">
                Filter
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                if (!nextMuted) {
                  soundEngine.playChord([293.66, 369.99, 440, 554.37]);
                } else {
                  soundEngine.playPaperTap();
                }
              }}
              aria-label={muted ? 'Unmute reel audio' : 'Mute reel audio'}
              className="w-11 h-11 bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] flex flex-col items-center justify-center cursor-pointer shadow-[2px_3px_0_#0a0a0a]"
            >
              <span className="text-base leading-none">
                {muted ? '🔇' : '🔊'}
              </span>
              <span className="font-type text-[8px] font-bold uppercase">
                {muted ? 'Muted' : 'Sound'}
              </span>
            </button>

            {onShareToStory && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onShareToStory({
                    title: `Reel ${unitPrefix} ${current.day} · ${current.title}`,
                    quote: current.caption,
                    sender: CONFIG.OWNER_NAME,
                    badge: 'INSTAGRAM REEL',
                    photoUrl: current.videoUrl,
                  });
                }}
                aria-label="Share Reel to Story"
                className="w-11 h-11 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] flex flex-col items-center justify-center cursor-pointer shadow-[2px_3px_0_#0a0a0a]"
              >
                <span className="text-base leading-none">↗</span>
                <span className="font-type text-[8px] font-bold uppercase">
                  Story
                </span>
              </button>
            )}
          </div>

          {/* Bottom Caption + Checkpoint Switcher */}
          <div className="absolute bottom-0 inset-x-0 z-30 p-3.5 pr-16 bg-gradient-to-t from-black via-black/75 to-transparent text-left text-white">
            <span className="inline-block bg-[#dc2626] text-white font-type text-[9px] font-bold uppercase tracking-[0.16em] px-2 py-0.5 border border-white/30">
              {unitPrefix} {current.day} · Loop Reel
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none text-[#fef9c3] mt-1.5">
              {current.title}
            </h3>
            <p className="font-type text-[11px] leading-snug text-white/90 mt-1 line-clamp-2">
              {current.caption}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="font-type text-[9px] uppercase tracking-wider text-[#facc15] truncate">
                ♪ Table for You · Birthday Reel Mix
              </span>

              {reels.length > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setActiveIdx(
                        (i) => (i - 1 + reels.length) % reels.length
                      );
                    }}
                    className="bg-white/15 hover:bg-white/30 text-white border border-white/35 font-type text-[10px] px-2 py-1 cursor-pointer"
                  >
                    ↑ Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setActiveIdx((i) => (i + 1) % reels.length);
                    }}
                    className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold px-2 py-1 cursor-pointer"
                  >
                    Next ↓
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Animated 35mm Film Sprocket Strip */}
        <div
          aria-hidden="true"
          className="w-4 sm:w-5 bg-[#0a0a0a] border-l border-white/15 shrink-0 reel-sprocket-vertical"
        />
      </div>
    </div>
  );
}
