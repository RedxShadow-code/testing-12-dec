import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CONFIG } from '../config';
import {
  DEFAULT_COUNTDOWN_MODE,
  parseBirthdayDate,
  type CountdownMode,
} from '../lib/countdown';
import {
  type InsideMediaEntry,
  resolveHintLines,
  resolveOpeningPolaroid,
} from '../lib/insideMedia';
import { inspectAttrs } from '../lib/adminInspect';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { SunflowerSvg } from './PaperMotifs';

const CafeTableEspresso3D = lazy(() =>
  import('./CafeTableEspresso3D').then((m) => ({
    default: m.CafeTableEspresso3D,
  }))
);
const DeskStationery3D = lazy(() =>
  import('./DeskStationery3D').then((m) => ({
    default: m.DeskStationery3D,
  }))
);

interface DeskLockScreenProps {
  daysLeft: number;
  countdownSeconds: number;
  countdownMode?: CountdownMode;
  scrollProgress: number;
  birthdayIso?: string;
  openingPhotoUrl?: string | null;
  insideMedia?: Record<string, InsideMediaEntry>;
  inkColor?: string;
}

interface DragOffset {
  x: number;
  y: number;
}

function DraggablePaper({
  children,
  className = '',
  baseRotate = 0,
  parallaxPx = 0,
  scrollProgress = 0,
  topZ,
  onBumpZ,
  onClick,
  style,
  inspectProps,
}: {
  children: React.ReactNode;
  className?: string;
  baseRotate?: number;
  parallaxPx?: number;
  scrollProgress?: number;
  topZ: number;
  onBumpZ: () => number;
  onClick?: () => void;
  style?: React.CSSProperties;
  inspectProps?: Record<string, string | undefined>;
}) {
  const [pos, setPos] = useState<DragOffset>({ x: 0, y: 0 });
  const [zIndex, setZIndex] = useState<number>(topZ);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const ignoreClickRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    ignoreClickRef.current = false;
    if (e.pointerType !== 'mouse') {
      setZIndex(onBumpZ());
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setZIndex(onBumpZ());
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setPos({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    ignoreClickRef.current = dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleClick = () => {
    if (ignoreClickRef.current) {
      ignoreClickRef.current = false;
      return;
    }
    if (onClick) onClick();
  };

  const parallaxOffset = -scrollProgress * parallaxPx;

  return (
    <div
      {...inspectProps}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleClick}
      style={{
        ...style,
        zIndex,
        transform: `translate(${pos.x}px, ${pos.y + parallaxOffset}px) rotate(${baseRotate}deg)`,
        touchAction: 'pan-y',
        boxShadow: isDragging
          ? '6px 9px 0 rgba(0,0,0,0.25)'
          : '3px 4px 0 rgba(0,0,0,0.28)',
      }}
      className={`select-none cursor-grab active:cursor-grabbing ${className}`}
    >
      {children}
    </div>
  );
}

export function DeskLockScreen({
  countdownSeconds,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  scrollProgress,
  birthdayIso = CONFIG.BIRTHDAY,
  openingPhotoUrl = null,
  insideMedia = {},
  inkColor = '#1e1b4b',
}: DeskLockScreenProps) {
  const hintLines = resolveHintLines(insideMedia);
  const resolvedPolaroid = resolveOpeningPolaroid(insideMedia, openingPhotoUrl);
  const activePolaroidPhoto = (resolvedPolaroid.imageUrl || '').trim();
  const { ref: stageRef, entered } = useSceneReveal<HTMLElement>(0.02);
  const zCounter = useRef(10);
  const bumpZ = () => ++zCounter.current;

  const [hintIdx, setHintIdx] = useState(0);
  const [hintTapped, setHintTapped] = useState(false);
  const [mountDesk3D, setMountDesk3D] = useState(false);

  useEffect(() => {
    if (!entered || mountDesk3D) return;
    let cancelled = false;
    const isCoarseMobile =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.innerWidth < 768;
    const activate = () => {
      if (!cancelled) setMountDesk3D(true);
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const delayMs = isCoarseMobile ? 2200 : 1200;
    const timer = window.setTimeout(() => {
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(activate, { timeout: 900 });
      } else {
        activate();
      }
    }, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [entered, mountDesk3D]);

  const bday = parseBirthdayDate(birthdayIso || CONFIG.BIRTHDAY);
  const formattedDate = bday.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
  });
  const hasExplicitTime = bday.getHours() !== 0 || bday.getMinutes() !== 0;
  const formattedTargetLabel =
    countdownMode === '12-hour' && hasExplicitTime
      ? `${formattedDate} at ${bday.toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })}`
      : formattedDate;
  const filmDateStamp = `${String(bday.getDate()).padStart(2, '0')} ${String(
    bday.getMonth() + 1
  ).padStart(2, '0')} ’${String(bday.getFullYear()).slice(2)}`;

  const dd = Math.floor(countdownSeconds / 86400);
  const hh = Math.floor((countdownSeconds % 86400) / 3600);
  const mm = Math.floor((countdownSeconds % 3600) / 60);
  const ss = countdownSeconds % 60;
  const isHourly = countdownMode === '12-hour';

  const developPct =
    isHourly
      ? 1 - Math.min(12, Math.max(0, countdownSeconds / 3600)) / 12
      : 1 - Math.min(30, dd) / 30;
  const blurPx = ((1 - developPct) * 9).toFixed(1);
  const bright = (0.3 + 0.7 * developPct).toFixed(2);
  const sat = (0.2 + 0.8 * developPct).toFixed(2);

  const handleTapHint = () => {
    soundEngine.playPaperTap();
    setHintTapped(true);
    setHintIdx((prev) => Math.min(prev + 1, Math.max(0, hintLines.length - 1)));
  };

  return (
    <section
      ref={stageRef}
      data-quill-zone="desk"
      aria-label="The desk countdown"
      className={`scene-stage ${
        entered ? 'is-entered' : ''
      } relative flex flex-wrap justify-center items-center px-5 pt-12 pb-8`}
      style={{ gap: '2.4rem 3rem' }}
    >
      {/* Interactive 3D Fountain Pen & Crystal Inkwell (hover tilt + tap to dip nib) */}
      <div
        className="relative lg:absolute z-[12] flex items-center justify-center lg:left-[3%] lg:bottom-[1%]"
        style={{ marginTop: '-0.5rem' }}
        onPointerEnter={() => setMountDesk3D(true)}
        onClick={() => setMountDesk3D(true)}
      >
        {entered && mountDesk3D ? (
          <Suspense fallback={<div className="w-[175px] h-[175px]" aria-hidden="true" />}>
            <DeskStationery3D inkColor={inkColor} />
          </Suspense>
        ) : (
          <div
            className="w-[175px] h-[175px] flex items-center justify-center opacity-80"
            aria-hidden="true"
          >
            <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-md">
              <rect x="34" y="54" width="52" height="44" rx="8" fill="#1e293b" fillOpacity="0.45" stroke="#94a3b8" strokeWidth="2" />
              <rect x="44" y="42" width="32" height="12" rx="3" fill="#d97706" />
              <path d="M62 20 L86 62 L76 68 L54 28 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
            </svg>
          </div>
        )}
      </div>

      {/* Interactive 3D Café Espresso Cup & Brass "27" Seal (click to drip & reveal hidden ink note) */}
      <div
        className="relative lg:absolute z-[12] flex items-center justify-center lg:right-[4%] lg:bottom-[1%]"
        style={{ marginTop: '-0.5rem' }}
        onPointerEnter={() => setMountDesk3D(true)}
        onClick={() => setMountDesk3D(true)}
      >
        {entered && mountDesk3D ? (
          <Suspense fallback={<div className="w-[175px] h-[175px]" aria-hidden="true" />}>
            <CafeTableEspresso3D />
          </Suspense>
        ) : (
          <div
            className="w-[175px] h-[175px] flex items-center justify-center opacity-80"
            aria-hidden="true"
          >
            <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-md">
              <ellipse cx="60" cy="84" rx="38" ry="12" fill="#e7e5e4" stroke="#78716c" strokeWidth="2" />
              <path d="M36 52 H84 L79 80 Q60 88 41 80 Z" fill="#fafaf9" stroke="#78716c" strokeWidth="2" />
              <ellipse cx="60" cy="52" rx="24" ry="7" fill="#78350f" />
              <path d="M84 57 C95 57 95 73 81 73" fill="none" stroke="#fafaf9" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>

      {/* Ruled notebook note: "Not yet." */}
      <DraggablePaper
        baseRotate={-1.5}
        parallaxPx={24}
        scrollProgress={scrollProgress}
        topZ={6}
        onBumpZ={bumpZ}
        className="paper-card ruled-paper relative max-w-[26rem]"
        style={{ padding: '2.6rem 2.2rem 2rem 3.2rem' }}
      >
        <i
          className="paper-tape"
          style={{ width: 90, height: 26, top: -12, marginLeft: -45 }}
        />
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-[2px] bg-[#f2a1a1]"
          style={{ left: '2.2rem' }}
        />
        <small className="block font-type text-[0.72rem] font-semibold tracking-[0.12em] uppercase text-[#262626]">
          Table for You, no. 27
        </small>
        <h1
          className="font-hand font-bold text-[#111] m-0"
          style={{
            marginTop: '0.2rem',
            fontSize: 'clamp(5rem, 22vw, 9rem)',
            lineHeight: 0.85,
          }}
        >
          Not yet.
        </h1>
        <svg
          viewBox="0 0 200 20"
          aria-hidden="true"
          className="block fill-none stroke-[#dc2626] anim-draw-underline"
          style={{
            width: '62%',
            margin: '-0.2rem 0 0.6rem',
            strokeWidth: 5,
            strokeLinecap: 'round',
          }}
        >
          <path d="M4 12C40 4 90 16 130 8S185 12 196 7" />
        </svg>
        <p className="font-hand font-bold text-[1.7rem] leading-[1.15] text-[#111] m-0">
          Come back on {formattedTargetLabel}. I promise it’s worth the wait.
        </p>
      </DraggablePaper>

      {/* Right column: Ticket, Developing Polaroid, Sticky Note */}
      <div className="grid justify-items-center" style={{ gap: '2rem' }}>
        {/* Red Ticket Countdown */}
        <DraggablePaper
          baseRotate={2}
          parallaxPx={60}
          scrollProgress={scrollProgress}
          topZ={7}
          onBumpZ={bumpZ}
          inspectProps={inspectAttrs({
            tab: 'birthday',
            label: 'Birthday Countdown & Target Date',
          })}
          className="paper-card bg-[#dc2626] text-white font-type ticket-perforation"
          style={{ padding: '1.2rem 1.6rem 1.2rem 2.4rem' }}
        >
          <small className="block text-[0.72rem] uppercase tracking-[0.2em] text-white">
            {isHourly ? 'Admit one birthday · 12-Hour Countdown' : 'Admit one birthday'}
          </small>
          <b
            className="block font-bold tabular-nums whitespace-nowrap"
            style={{
              fontSize: 'clamp(1.8rem, 8vw, 2.6rem)',
              letterSpacing: '0.04em',
              margin: '0.3rem 0',
            }}
          >
            {isHourly
              ? `${String(Math.floor(countdownSeconds / 3600)).padStart(2, '0')} : ${String(mm).padStart(2, '0')} : ${String(ss).padStart(2, '0')}`
              : `${String(dd).padStart(2, '0')} : ${String(hh).padStart(2, '0')} : ${String(mm).padStart(2, '0')} : ${String(ss).padStart(2, '0')}`}
          </b>
          <div
            className="flex uppercase text-white"
            style={{
              gap: isHourly ? '1.85rem' : '1.4rem',
              fontSize: '0.65rem',
              letterSpacing: '0.14em',
            }}
          >
            {!isHourly && <span>days</span>}
            <span>hrs</span>
            <span>min</span>
            <span>sec</span>
          </div>
        </DraggablePaper>

        {/* Developing Polaroid */}
        <DraggablePaper
          baseRotate={3}
          parallaxPx={90}
          scrollProgress={scrollProgress}
          topZ={8}
          onBumpZ={bumpZ}
          inspectProps={inspectAttrs({
            tab: 'inside',
            label: 'Opening Desk Polaroid Photo',
            insideSlotId: 'opening-polaroid',
            insideCategory: 'hero_clips',
          })}
          className="paper-card"
          style={{ padding: '0.8rem 0.8rem 0', width: 'min(260px, 70vw)' }}
        >
          <i
            className="paper-tape"
            style={{ width: 70, marginLeft: -35 }}
          />
          <div className="aspect-square overflow-hidden bg-[#d7d4cc] relative">
            <div
              className="w-full h-full transition-[filter] duration-500"
              style={{
                filter: `blur(${blurPx}px) brightness(${bright}) saturate(${sat})`,
              }}
            >
              {activePolaroidPhoto ? (
                <img
                  src={activePolaroidPhoto}
                  alt="Developing birthday polaroid"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <SunflowerSvg />
              )}
            </div>
            <i
              className="absolute font-type font-bold not-italic"
              style={{
                right: '0.5rem',
                bottom: '0.4rem',
                fontSize: '0.8rem',
                color: '#ff9f43',
                textShadow: '0 0 2px #7f1d1d',
              }}
            >
              {filmDateStamp}
            </i>
          </div>
          <p
            className="m-0 text-center font-hand font-bold text-[#111]"
            style={{ padding: '0.4rem 0 0.7rem', fontSize: '1.6rem', lineHeight: 1 }}
          >
            {resolvedPolaroid.deskCaption}
            <small className="block mt-1 font-type text-[0.72rem] font-semibold tracking-[0.12em] uppercase text-[#262626] tabular-nums">
              developing {Math.round(developPct * 100)}%
            </small>
          </p>
        </DraggablePaper>

        {/* Yellow Sticky Note */}
        <DraggablePaper
          baseRotate={-4}
          parallaxPx={40}
          scrollProgress={scrollProgress}
          topZ={9}
          onBumpZ={bumpZ}
          onClick={handleTapHint}
          inspectProps={inspectAttrs({
            tab: 'inside',
            label: 'Desk Sticky Note Hints',
            insideSlotId: 'hint-0',
            insideCategory: 'qa_notes',
          })}
          className="paper-card bg-[#facc15] text-[#111] text-left"
          style={{
            padding: '1rem 1.2rem',
            width: '10rem',
            minHeight: '5.6rem',
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleTapHint();
            }}
            className="w-full text-left font-hand font-bold text-[1.55rem] leading-[1.05] text-[#111] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111] min-h-[44px]"
          >
            {hintTapped
              ? hintLines[Math.min(hintIdx, Math.max(0, hintLines.length - 1))] ??
                'No more hints!'
              : 'no peeking! (tap me)'}
          </button>
        </DraggablePaper>
      </div>
    </section>
  );
}
