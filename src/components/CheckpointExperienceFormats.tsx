import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type MysteryPayload, type ReelFilterPreset } from '../lib/crypto';
import { DEFAULT_COUNTDOWN_MODE, formatCheckpointPrefix, type CountdownMode } from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { RoseSvg, StepTrailerPreview, SunflowerSvg } from './PaperMotifs';

export const REEL_FILTER_MAP: Record<
  ReelFilterPreset,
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

export function isSafeMediaSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  return false;
}

export function isDirectVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    /^\/api\/media\/[a-f0-9-]{36}\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed) ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(trimmed)
  );
}

export function getFormatMeta(type: MysteryPayload['type']): {
  shortTag: string;
  label: string;
  icon: string;
} {
  switch (type) {
    case 'letter':
      return { shortTag: 'Wax Letter', label: 'Open-When Wax Letter', icon: '✉' };
    case 'quiz':
      return { shortTag: 'Riddle', label: 'Memory Quiz & Riddle', icon: '✦' };
    case 'reel':
      return { shortTag: '9:16 Reel', label: 'Short Video / 9:16 Reel', icon: '🎞' };
    case 'trailer':
      return { shortTag: 'Trailer', label: 'Vintage Film Trailer', icon: '🎬' };
    case 'voice':
      return { shortTag: 'Audio', label: 'Voice Note & Chord', icon: '♪' };
    case 'line':
      return { shortTag: 'Note', label: 'Handwritten Note', icon: '✒' };
    case 'photo':
    default:
      return { shortTag: 'Polaroid', label: 'Framed Photo Keepsake', icon: '📷' };
  }
}

/* ------------------------------------------------------------------
 * 1. OPEN-WHEN WAX LETTER WITH LIVE TYPEWRITER REVEAL
 * ------------------------------------------------------------------ */
interface OpenWhenLetterViewProps {
  payload: MysteryPayload;
  countdownMode?: CountdownMode;
}

function OpenWhenLetterView({
  payload,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
}: OpenWhenLetterViewProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const fullBody = useMemo(
    () =>
      (payload.letterBody || payload.caption || '').trim() ||
      'Every mile on this road leads back to your smile.',
    [payload.letterBody, payload.caption]
  );

  const [visibleChars, setVisibleChars] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return fullBody.length;
    }
    return 0;
  });
  const [replaySeed, setReplaySeed] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisibleChars(fullBody.length);
      return;
    }

    setVisibleChars(0);
    let idx = 0;
    const stepMs = fullBody.length > 320 ? 16 : 24;
    const timer = window.setInterval(() => {
      idx += fullBody.length > 480 ? 2 : 1;
      if (idx >= fullBody.length) {
        setVisibleChars(fullBody.length);
        window.clearInterval(timer);
      } else {
        setVisibleChars(idx);
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [fullBody, replaySeed]);

  const isDone = visibleChars >= fullBody.length;
  const shownText = fullBody.slice(0, visibleChars);

  const paperPalette =
    payload.letterPaperTint === 'blush'
      ? 'bg-[#fdf2f0] border-[#991b1b]'
      : payload.letterPaperTint === 'linen'
      ? 'bg-[#f4efe4] border-[#0a0a0a]'
      : 'bg-[#fffefa] border-[#0a0a0a]';

  return (
    <div
      className={`my-3 border-2 ${paperPalette} ruled-paper p-4 text-left relative shadow-[3px_4px_0_rgba(10,10,10,0.22)]`}
    >
      {/* Open-When Header Stamp */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-dashed border-[#0a0a0a]/25">
        <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
          ✉ {payload.envelopePrompt?.trim() || `Open When · ${unitPrefix} ${payload.day}`}
        </span>
        <div className="flex items-center gap-1.5">
          {!isDone ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setVisibleChars(fullBody.length);
              }}
              className="font-type text-[9px] font-bold uppercase tracking-wider bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] px-2 py-0.5 cursor-pointer"
            >
              Show Full Letter
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playTypewriterBurst(8);
                setReplaySeed((s) => s + 1);
              }}
              className="font-type text-[9px] font-bold uppercase tracking-wider bg-white text-[#0a0a0a] border border-[#0a0a0a]/60 px-2 py-0.5 cursor-pointer hover:bg-[#fef08a]"
            >
              ↻ Retype
            </button>
          )}
        </div>
      </div>

      {/* Optional mini keepsake thumbnail tucked in letter corner */}
      {isSafeMediaSrc(payload.mediaUrl) && !isDirectVideoUrl(payload.mediaUrl) && (
        <div className="float-right ml-3 mb-2 w-20 h-20 bg-white p-1 border border-[#0a0a0a] rotate-2 shadow-[2px_3px_0_rgba(0,0,0,0.2)]">
          <img
            src={payload.mediaUrl}
            alt={payload.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Salutation */}
      <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] m-0">
        {payload.letterSalutation?.trim() || 'Dearest,'}
      </p>

      {/* Typewriter Letter Body */}
      <p className="font-type text-[12px] leading-[1.65] text-[#171717] whitespace-pre-wrap mt-2 mb-0">
        {shownText}
        {!isDone && (
          <span
            aria-hidden="true"
            className="inline-block w-1.5 h-3.5 bg-[#dc2626] align-middle ml-0.5 animate-pulse"
          />
        )}
      </p>

      {/* Signoff appears cleanly once typing finishes */}
      <div
        className={`mt-3 pt-2 border-t border-dashed border-[#0a0a0a]/20 flex items-center justify-between gap-2 clear-both transition-opacity duration-300 ${
          isDone ? 'opacity-100' : 'opacity-40'
        }`}
      >
        <p className="font-hand font-bold text-2xl text-[#991b1b] m-0">
          {payload.letterSignoff?.trim() || '— Always, Table No. 27'}
        </p>
        <RoseSvg className="w-7 h-7 shrink-0" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
 * 2. CUSTOM QUIZ / PERSONAL MEMORY RIDDLE CARD
 * ------------------------------------------------------------------ */
interface MemoryQuizViewProps {
  payload: MysteryPayload;
  alreadySolved: boolean;
  onSolved: () => void;
}

function MemoryQuizView({
  payload,
  alreadySolved,
  onSolved,
}: MemoryQuizViewProps) {
  const options = useMemo(() => {
    if (Array.isArray(payload.quizOptions) && payload.quizOptions.length >= 2) {
      return payload.quizOptions;
    }
    return ['Our midnight coffee', 'The rainy rooftop song', 'Table No. 27'];
  }, [payload.quizOptions]);

  const correctIndex =
    typeof payload.quizCorrectIndex === 'number' &&
    payload.quizCorrectIndex >= 0 &&
    payload.quizCorrectIndex < options.length
      ? payload.quizCorrectIndex
      : 0;

  const [pickedIdx, setPickedIdx] = useState<number | null>(
    alreadySolved ? correctIndex : null
  );
  const [wrongTryIdx, setWrongTryIdx] = useState<number | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [solved, setSolved] = useState(alreadySolved);

  useEffect(() => {
    if (alreadySolved) {
      setSolved(true);
      setPickedIdx(correctIndex);
    }
  }, [alreadySolved, correctIndex]);

  const handleChoose = (idx: number) => {
    if (solved) return;
    setPickedIdx(idx);
    if (idx === correctIndex) {
      soundEngine.playUnlockChime();
      soundEngine.playTypewriterBurst(10);
      setSolved(true);
      setWrongTryIdx(null);
      onSolved();
    } else {
      soundEngine.playLockRattle();
      setWrongTryIdx(null);
      setWrongCount((c) => c + 1);
      window.setTimeout(() => setWrongTryIdx(idx), 10);
      window.setTimeout(() => setWrongTryIdx(null), 460);
    }
  };

  return (
    <div className="my-3 bg-[#fefce8] border-2 border-[#0a0a0a] p-4 text-left relative shadow-[3px_4px_0_rgba(10,10,10,0.2)]">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-dashed border-[#0a0a0a]/25">
        <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
          ✦ Memory Riddle · Answer to Unlock
        </span>
        {solved && (
          <span className="border-2 border-[#dc2626] text-[#dc2626] font-type text-[9px] font-extrabold uppercase px-1.5 py-0.5 -rotate-6 anim-stamp-slam">
            SOLVED ✓
          </span>
        )}
      </div>

      <p className="font-hand font-bold text-[1.45rem] leading-snug text-[#0a0a0a] mb-3">
        {payload.quizQuestion?.trim() ||
          'Which moment belongs to this checkpoint?'}
      </p>

      <div className="space-y-2">
        {options.map((opt, idx) => {
          const isCorrectChoice = solved && idx === correctIndex;
          const isWrongShaking = wrongTryIdx === idx;
          const isLastWrong = !solved && pickedIdx === idx && idx !== correctIndex;
          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              onClick={() => handleChoose(idx)}
              disabled={solved}
              className={`w-full text-left px-3 py-2 border-2 border-[#0a0a0a] font-type text-xs font-bold transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${
                isCorrectChoice
                  ? 'bg-[#facc15] text-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                  : isLastWrong
                  ? 'bg-[#fee2e2] text-[#991b1b]'
                  : 'bg-white hover:bg-[#fef08a] text-[#0a0a0a]'
              } ${isWrongShaking ? 'anim-shake' : ''}`}
            >
              <span>
                <span className="inline-block w-5 font-extrabold text-[#991b1b]">
                  {String.fromCharCode(65 + idx)}.
                </span>{' '}
                {opt}
              </span>
              {isCorrectChoice && <span aria-hidden="true">★</span>}
            </button>
          );
        })}
      </div>

      {!solved && wrongCount > 0 && (
        <p className="mt-2.5 mb-0 bg-white border border-dashed border-[#991b1b]/60 px-2.5 py-1.5 font-type text-[11px] text-[#991b1b]">
          <strong>Hint:</strong>{' '}
          {payload.quizHint?.trim() ||
            'Almost! Think back to that moment and try another card.'}
        </p>
      )}

      {solved && (
        <div className="mt-3 pt-3 border-t-2 border-dashed border-[#0a0a0a]/25 anim-treat-pop">
          {isSafeMediaSrc(payload.mediaUrl) && (
            <div className="mb-2.5 border-2 border-[#0a0a0a] bg-[#0a0a0a] overflow-hidden">
              {isDirectVideoUrl(payload.mediaUrl) ? (
                <video
                  src={payload.mediaUrl}
                  controls
                  playsInline
                  className="w-full max-h-56 object-cover"
                />
              ) : (
                <img
                  src={payload.mediaUrl}
                  alt={payload.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-56 object-cover"
                />
              )}
            </div>
          )}
          <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#991b1b]">
            Reward Unlocked
          </span>
          <p className="font-hand font-bold text-xl leading-snug text-[#0a0a0a] mt-0.5 mb-0">
            {payload.quizSuccessNote?.trim() ||
              payload.caption ||
              'You remembered every detail!'}{' '}
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 3. SHORT VIDEO CLIP / 9:16 REEL INLINE PLAYER
 * ------------------------------------------------------------------ */
interface VideoReelPlayerViewProps {
  payload: MysteryPayload;
  onOpenFullscreenReel?: () => void;
}

function VideoReelPlayerView({
  payload,
  onOpenFullscreenReel,
}: VideoReelPlayerViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [filterKey, setFilterKey] = useState<ReelFilterPreset>(
    payload.reelFilter ?? 'kodak'
  );
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);

  const mediaUrl = isSafeMediaSrc(payload.mediaUrl) ? payload.mediaUrl : undefined;
  const hasRealVideo = isDirectVideoUrl(mediaUrl);
  const filterDef = REEL_FILTER_MAP[filterKey];
  const aspectClass =
    payload.videoAspect === '16:9'
      ? 'aspect-video'
      : payload.videoAspect === 'auto'
      ? 'aspect-[4/5]'
      : 'aspect-[9/16] max-h-[340px] mx-auto w-[192px] sm:w-[212px]';

  const cycleFilter = () => {
    soundEngine.playPaperTap();
    const order: ReelFilterPreset[] = ['kodak', 'super8', 'noir', 'sunlit'];
    setFilterKey(order[(order.indexOf(filterKey) + 1) % order.length]);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    soundEngine.playPaperTap();
    if (el.paused) {
      void el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="my-3 bg-[#0d0c0a] text-white border-2 border-[#0a0a0a] p-3 relative overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-2 text-left">
        <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
          🎞 {payload.videoAspect === '16:9' ? '16:9 Clip' : '9:16 Reel'} ·{' '}
          {filterDef.label}
        </span>
        <button
          type="button"
          onClick={cycleFilter}
          className="bg-white/15 hover:bg-white/25 text-white border border-white/30 font-type text-[9px] font-bold uppercase px-2 py-0.5 cursor-pointer"
        >
          Filter ↻
        </button>
      </div>

      {hasRealVideo && mediaUrl ? (
        <div
          className={`relative border-2 border-[#facc15] bg-black overflow-hidden ${aspectClass}`}
        >
          <video
            ref={videoRef}
            src={mediaUrl}
            autoPlay
            loop
            muted={muted}
            playsInline
            style={{ filter: filterDef.cssFilter }}
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            style={{ backgroundColor: filterDef.tintOverlay }}
            className="absolute inset-0 pointer-events-none"
          />
          <div className="absolute bottom-2 inset-x-2 flex items-center justify-between gap-1.5 z-10">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="bg-black/80 text-white border border-white/40 font-type text-[9px] font-bold uppercase px-2 py-1 cursor-pointer"
            >
              {playing ? '❚❚ Pause' : '▶ Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setMuted((m) => !m);
              }}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-1 cursor-pointer"
            >
              {muted ? '🔇 Muted' : '🔊 Sound'}
            </button>
          </div>
        </div>
      ) : (
        <div className="aspect-[4/3] bg-[#171512] border border-white/20 flex flex-col items-center justify-center p-4 gap-2 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="reel-film-grain absolute inset-0 opacity-35"
          />
          {mediaUrl && (
            <img
              src={mediaUrl}
              alt={payload.title}
              referrerPolicy="no-referrer"
              style={{ filter: filterDef.cssFilter }}
              className="w-28 h-36 object-cover border-2 border-[#fffefa] shadow-[3px_4px_0_#000] relative z-10"
            />
          )}
          <span className="relative z-10 font-type text-[10px] uppercase tracking-[0.18em] text-[#facc15]">
            {mediaUrl ? 'Reel Storyboard Ready' : '9:16 Analog Reel · Ready'}
          </span>
        </div>
      )}

      {onOpenFullscreenReel && (
        <button
          type="button"
          onClick={onOpenFullscreenReel}
          className="mt-2.5 w-full bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-white/60 font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-2 cursor-pointer"
        >
          ▶ Open Fullscreen 9:16 Reel Stage
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * UNIFIED CHECKPOINT EXPERIENCE RENDERER
 * ------------------------------------------------------------------ */
interface CheckpointExperienceBodyProps {
  payload: MysteryPayload;
  quizSolved: boolean;
  justStamped?: boolean;
  countdownMode?: CountdownMode;
  onQuizSolved: () => void;
  onOpenFullscreenReel?: () => void;
  onOpenPassport?: () => void;
}

export function CheckpointExperienceBody({
  payload,
  quizSolved,
  justStamped = false,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  onQuizSolved,
  onOpenFullscreenReel,
  onOpenPassport,
}: CheckpointExperienceBodyProps) {
  const isCompletedForStamp = payload.type === 'quiz' ? quizSolved : true;
  const unitPrefix = formatCheckpointPrefix(countdownMode);

  return (
    <div>
      {payload.type === 'trailer' && <StepTrailerPreview />}

      {payload.type === 'photo' && (
        <div className="my-3 aspect-square bg-[#d7d4cc] border border-[#0a0a0a]/20 flex flex-col items-center justify-center p-4">
          {isSafeMediaSrc(payload.mediaUrl) ? (
            <img
              src={payload.mediaUrl}
              alt={payload.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <div className="w-20 h-20 mb-2">
                <SunflowerSvg />
              </div>
              <span className="font-type text-[11px] uppercase tracking-widest text-[#525252]">
                her photo
              </span>
            </>
          )}
        </div>
      )}

      {payload.type === 'voice' && (
        <div className="my-3 aspect-[4/3] bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-4 gap-3">
          <button
            type="button"
            onClick={() =>
              soundEngine.playChord([293.66, 369.99, 440, 554.37])
            }
            className="w-14 h-14 bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xl flex items-center justify-center border-0 cursor-pointer"
            aria-label="Play voice preview"
          >
            ▶
          </button>
          <span className="font-type text-[11px] uppercase tracking-widest text-white">
            Tap to listen to tonight’s chord
          </span>
        </div>
      )}

      {payload.type === 'line' && (
        <div className="my-3 py-4 px-3 bg-[#fefce8] border border-[#0a0a0a]/15 flex items-center justify-center">
          <RoseSvg className="w-12 h-12" />
        </div>
      )}

      {payload.type === 'reel' && (
        <VideoReelPlayerView
          payload={payload}
          onOpenFullscreenReel={onOpenFullscreenReel}
        />
      )}

      {payload.type === 'letter' && (
        <OpenWhenLetterView payload={payload} countdownMode={countdownMode} />
      )}

      {payload.type === 'quiz' && (
        <MemoryQuizView
          payload={payload}
          alreadySolved={quizSolved}
          onSolved={onQuizSolved}
        />
      )}

      {/* Headline & Supporting Caption */}
      <p className="font-hand font-bold text-[1.85rem] leading-[1.08] text-[#0a0a0a] mt-2">
        {payload.title}
      </p>
      {payload.type !== 'letter' && (
        <p className="font-type text-xs leading-relaxed text-[#171717] mt-2">
          {payload.caption}
        </p>
      )}

      {/* Keepsake Stamp & Clue Fragment Collector Slip (Connects all 12 Checkpoints -> Finale Vault) */}
      {(payload.clueFragment?.trim() || payload.stampLabel?.trim() || isCompletedForStamp) && (
        <div className="mt-3 bg-[#f5f0e1] border-2 border-dashed border-[#991b1b] p-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              ✦ Keepsake Stamp · {payload.stampLabel?.trim() || `${unitPrefix} ${payload.day}`}
            </span>
            <span className="relative inline-flex items-center justify-center">
              {isCompletedForStamp && justStamped && (
                <span
                  aria-hidden="true"
                  className="anim-ink-halo pointer-events-none absolute -inset-1.5 border-2 border-[#dc2626]"
                />
              )}
              <span
                className={`relative font-type text-[9px] font-bold uppercase px-1.5 py-0.5 ${
                  isCompletedForStamp
                    ? `border border-[#dc2626] bg-[#fffefa] text-[#991b1b] ${
                        justStamped ? 'anim-keepsake-ink-slam' : '-rotate-3'
                      }`
                    : 'bg-[#0a0a0a] text-[#facc15]'
                }`}
              >
                {isCompletedForStamp ? 'Stamped ✓' : 'Solve Quiz'}
              </span>
            </span>
          </div>
          {isCompletedForStamp ? (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p className="font-hand font-bold text-xl leading-snug text-[#0a0a0a] m-0">
                Clue #{13 - payload.day}/12:{' '}
                <span className="text-[#991b1b]">
                  {payload.clueFragment?.trim() ||
                    `Starlight piece #${13 - payload.day} tucked in your Passport`}
                </span>
              </p>
              {onOpenPassport && (
                <button
                  type="button"
                  onClick={onOpenPassport}
                  className="shrink-0 bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-1 cursor-pointer"
                >
                  Vault →
                </button>
              )}
            </div>
          ) : (
            <p className="font-type text-[10.5px] text-[#525252] mt-1 mb-0">
              Answer the riddle above to stamp your Passport and reveal Clue #{13 - payload.day}/12!
            </p>
          )}
        </div>
      )}
    </div>
  );
}
