import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';

export interface CookingClip {
  id: string;
  tag?: string;
  title: string;
  duration: string;
  caption: string;
  videoUrl: string;
}

interface CookingVideoModalProps {
  clips: CookingClip[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

function parseDurationSec(duration: string): number {
  const parts = duration.split(':').map(Number);
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return Math.max(1, parts[0] * 60 + parts[1]);
  }
  return 14;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function CookingVideoModal({
  clips,
  activeIndex,
  onClose,
  onSelectIndex,
}: CookingVideoModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [durationSec, setDurationSec] = useState(14);

  const clip = activeIndex !== null ? clips[activeIndex] ?? null : null;

  // Reset playback state whenever modal opens or clip changes
  useEffect(() => {
    if (!clip) return;
    setCurrentTime(0);
    setDurationSec(parseDurationSec(clip.duration));
    setIsPlaying(false);
    setIsMuted(true);
  }, [clip]);

  // Escape key to close
  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, onClose]);

  // Storyboard timer fallback when videoUrl is empty
  useEffect(() => {
    if (!clip || clip.videoUrl || !isPlaying) return;
    const id = window.setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 0.25 >= durationSec) return 0;
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [clip, isPlaying, durationSec]);

  if (activeIndex === null || !clip) return null;

  const progressPct =
    durationSec > 0 ? Math.min(100, (currentTime / durationSec) * 100) : 0;

  const togglePlay = () => {
    soundEngine.playPaperTap();
    const next = !isPlaying;
    setIsPlaying(next);
    if (clip.videoUrl && videoRef.current) {
      if (next) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  };

  const toggleMute = () => {
    soundEngine.playPaperTap();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (clip.videoUrl && videoRef.current) {
      videoRef.current.muted = nextMuted;
    } else if (!nextMuted) {
      soundEngine.playChord([293.66, 369.99, 440]);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = ratio * durationSec;
    setCurrentTime(target);
    if (clip.videoUrl && videoRef.current) {
      videoRef.current.currentTime = target;
    }
  };

  const prevClip = () => {
    soundEngine.playPaperTap();
    onSelectIndex((activeIndex - 1 + clips.length) % clips.length);
  };

  const nextClip = () => {
    soundEngine.playPaperTap();
    onSelectIndex((activeIndex + 1) % clips.length);
  };

  const storyboardStep = Math.floor(currentTime / 3) % 4;
  const storyboardFrames = [
    { icon: '🍳', note: 'Prepping ingredients on the counter' },
    { icon: '🔥', note: 'Sizzle in the pan — kitchen smells amazing' },
    { icon: '🥄', note: 'Taste check & secret seasoning' },
    { icon: '🍽️', note: 'Plated up with zero crumbs left' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Cooking video: ${clip.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playPaperTap();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-[#0a0a0a]/80 flex items-center justify-center p-4 anim-modal-bg"
    >
      <div
        className="paper-card-strong w-full max-w-[540px] bg-[#fffefa] border-2 border-[#0a0a0a] p-4 sm:p-5 text-[#0a0a0a]"
        style={{ transform: 'rotate(-0.6deg)' }}
      >
        <i className="paper-tape" />

        {/* Header Bar */}
        <div className="flex items-start justify-between gap-3 pt-1 pb-3 border-b-2 border-dashed border-[#0a0a0a]/30">
          <div className="text-left">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-type text-[11px] uppercase tracking-[0.16em] text-[#dc2626] font-bold">
                Kitchen Reel · {activeIndex + 1} of {clips.length}
              </span>
              {clip.tag && (
                <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] font-bold uppercase text-[#0a0a0a]">
                  {clip.tag}
                </span>
              )}
            </div>
            <h3 className="font-hand font-bold text-3xl leading-none mt-0.5">
              {clip.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onClose();
            }}
            aria-label="Close video player"
            className="bg-[#0a0a0a] text-white font-type text-xs uppercase tracking-wider px-3 py-2 border-0 cursor-pointer min-h-[40px] shrink-0"
          >
            ✕ Close
          </button>
        </div>

        {/* Video Frame */}
        <div className="mt-3 border-2 border-[#0a0a0a] bg-[#0a0a0a] aspect-video relative overflow-hidden flex items-center justify-center">
          {clip.videoUrl ? (
            <video
              ref={videoRef}
              src={clip.videoUrl}
              muted={isMuted}
              playsInline
              loop
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                if (e.currentTarget.duration) {
                  setDurationSec(e.currentTarget.duration);
                }
              }}
              onClick={togglePlay}
              className="w-full h-full object-cover cursor-pointer"
            />
          ) : (
            <button
              type="button"
              onClick={togglePlay}
              className="w-full h-full bg-[#171717] text-white flex flex-col items-center justify-center p-5 text-center border-0 cursor-pointer"
            >
              <span className="text-5xl mb-2" aria-hidden="true">
                {storyboardFrames[storyboardStep].icon}
              </span>
              <span className="font-hand font-bold text-2xl text-[#fde047] leading-tight">
                {storyboardFrames[storyboardStep].note}
              </span>
              <span className="font-type text-[11px] uppercase tracking-widest text-white/75 mt-2">
                {isPlaying
                  ? isMuted
                    ? 'Playing (muted)'
                    : 'Playing with kitchen audio'
                  : 'Tap play below — drop real MP4 in config'}
              </span>
            </button>
          )}

          {/* Paper badge overlay */}
          <span className="absolute top-2 left-2 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 pointer-events-none">
            {isMuted ? 'MUTED' : 'SOUND ON'}
          </span>
        </div>

        {/* Paper Progress Scrubber */}
        <div className="mt-3">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Seek video timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(durationSec)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleSeek}
            className="w-full h-4 bg-[#e4e2dd] border-2 border-[#0a0a0a] cursor-pointer relative"
          >
            <div
              className="h-full bg-[#dc2626] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-type text-[11px] text-[#525252] mt-1 tabular-nums">
            <span>{formatClock(currentTime)}</span>
            <span>{formatClock(durationSec)}</span>
          </div>
        </div>

        {/* Custom Paper Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[42px]"
            >
              {isPlaying ? '❚❚ Pause' : '▶ Play'}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3 py-2 cursor-pointer min-h-[42px]"
            >
              {isMuted ? '🔇 Unmute' : '🔊 Mute'}
            </button>
          </div>

          {clips.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevClip}
                className="bg-[#0a0a0a] text-white font-type text-xs px-3 py-2 border-0 cursor-pointer min-h-[42px]"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={nextClip}
                className="bg-[#0a0a0a] text-white font-type text-xs px-3 py-2 border-0 cursor-pointer min-h-[42px]"
              >
                Next →
              </button>
            </div>
          )}
        </div>

        <p className="font-hand font-bold text-2xl text-[#0a0a0a] mt-3 pt-2 border-t border-dashed border-[#0a0a0a]/25 text-left">
          {clip.caption}
        </p>
      </div>
    </div>
  );
}
