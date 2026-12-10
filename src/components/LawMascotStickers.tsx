import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';
import {
  CUSTOM_STICKERS_EVENT,
  CustomPngSticker,
  loadCustomStickers,
} from '../lib/stickers';
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  GradCapStickerSvg,
  LawBookStickerSvg,
  LawBriefcaseStickerSvg,
  LawyerWomanStickerSvg,
  ScalesOfJusticeSvg,
  SchoolOwlMascotSvg,
} from './PaperMotifs';

export type LawStickerKind =
  | 'counsel'
  | 'gavel'
  | 'book'
  | 'scales'
  | 'owl'
  | 'cap'
  | 'star'
  | 'briefcase'
  | 'custom';

export interface PlacedSticker {
  id: number;
  kind: LawStickerKind;
  customUrl?: string;
  customLabel?: string;
  xPct: number;
  yPct: number;
  rotateDeg: number;
}

export const LAW_STICKER_CATALOG: Array<{
  kind: Exclude<LawStickerKind, 'custom'>;
  label: string;
  animClass: string;
}> = [
  { kind: 'counsel', label: 'Lawyer Woman', animClass: 'anim-sticker-3d-bob' },
  { kind: 'gavel', label: 'Gavel', animClass: 'anim-gavel-tap' },
  { kind: 'scales', label: 'Scales', animClass: 'anim-sticker-3d-bob' },
  { kind: 'book', label: 'Law Book', animClass: 'anim-sticker-wiggle' },
  { kind: 'briefcase', label: 'Briefcase', animClass: 'anim-sticker-wiggle' },
  { kind: 'owl', label: 'Owl Mascot', animClass: 'anim-sticker-wiggle' },
  { kind: 'cap', label: 'Grad Cap', animClass: 'anim-sticker-wiggle' },
  { kind: 'star', label: 'A+ Star', animClass: 'anim-sticker-3d-bob' },
];

export function LawStickerGraphic({
  kind,
  customUrl,
  customLabel,
  className = 'w-12 h-12',
  animated = true,
}: {
  kind: LawStickerKind;
  customUrl?: string;
  customLabel?: string;
  className?: string;
  animated?: boolean;
}) {
  const anim =
    !animated
      ? ''
      : kind === 'gavel'
      ? 'anim-gavel-tap'
      : kind === 'counsel' || kind === 'scales' || kind === 'star'
      ? 'anim-sticker-3d-bob'
      : 'anim-sticker-wiggle';

  if (kind === 'custom' && customUrl) {
    return (
      <div className={anim}>
        <img
          src={customUrl}
          alt={customLabel || 'Custom PNG sticker'}
          draggable={false}
          className={`${className} object-contain pointer-events-none`}
        />
      </div>
    );
  }

  return (
    <div className={anim}>
      {kind === 'counsel' && <LawyerWomanStickerSvg className={className} />}
      {kind === 'gavel' && <GavelStickerSvg className={className} />}
      {kind === 'book' && <LawBookStickerSvg className={className} />}
      {kind === 'scales' && <ScalesOfJusticeSvg className={className} />}
      {kind === 'briefcase' && <LawBriefcaseStickerSvg className={className} />}
      {kind === 'owl' && <SchoolOwlMascotSvg className={className} />}
      {kind === 'cap' && <GradCapStickerSvg className={className} />}
      {kind === 'star' && <APlusStarStickerSvg className={className} />}
    </div>
  );
}

interface LawMascotStickerBoardProps {
  boardRef: React.RefObject<HTMLElement | null>;
  placed: PlacedSticker[];
  onChangePlaced: React.Dispatch<React.SetStateAction<PlacedSticker[]>>;
  trayTitle?: string;
}

export function PlacedStickersOverlay({
  boardRef,
  placed,
  onChangePlaced,
}: {
  boardRef: React.RefObject<HTMLElement | null>;
  placed: PlacedSticker[];
  onChangePlaced: React.Dispatch<React.SetStateAction<PlacedSticker[]>>;
}) {
  const dragExistingRef = useRef<{
    id: number;
  } | null>(null);

  return (
    <>
      {placed.map((st) => (
        <div
          key={st.id}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragExistingRef.current = { id: st.id };
          }}
          onPointerMove={(e) => {
            if (!dragExistingRef.current || dragExistingRef.current.id !== st.id) {
              return;
            }
            const rect = boardRef.current?.getBoundingClientRect();
            if (!rect) return;
            const xPct = Math.max(
              3,
              Math.min(94, ((e.clientX - rect.left) / rect.width) * 100)
            );
            const yPct = Math.max(
              3,
              Math.min(94, ((e.clientY - rect.top) / rect.height) * 100)
            );
            onChangePlaced((prev) =>
              prev.map((item) =>
                item.id === st.id ? { ...item, xPct, yPct } : item
              )
            );
          }}
          onPointerUp={() => {
            dragExistingRef.current = null;
          }}
          onPointerCancel={() => {
            dragExistingRef.current = null;
          }}
          style={{
            left: `${st.xPct}%`,
            top: `${st.yPct}%`,
            transform: `translate(-50%, -50%) perspective(500px) rotateX(6deg) rotate(${st.rotateDeg}deg)`,
            touchAction: 'none',
            boxShadow: '4px 6px 0 rgba(10,10,10,0.72), 0 12px 20px rgba(0,0,0,0.28)',
          }}
          className="group sticker-3d-vinyl absolute z-30 bg-[#fffefa] border-2 border-[#0a0a0a] p-1.5 cursor-grab active:cursor-grabbing select-none transition-transform hover:scale-110"
        >
          <LawStickerGraphic
            kind={st.kind}
            customUrl={st.customUrl}
            customLabel={st.customLabel}
            className="w-12 h-12 sm:w-14 sm:h-14"
          />
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playPaperTap();
              onChangePlaced((prev) => prev.filter((item) => item.id !== st.id));
            }}
            aria-label={`Remove ${st.customLabel || st.kind} sticker`}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute -top-2 -right-2 w-5 h-5 bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-[10px] font-bold flex items-center justify-center cursor-pointer"
          >
            ×
          </button>
        </div>
      ))}
    </>
  );
}

export function LawStickerTray({
  boardRef,
  placed,
  onChangePlaced,
  trayTitle = 'Drag any law mascot sticker onto the pages above (or tap to place)',
}: LawMascotStickerBoardProps) {
  const idSeqRef = useRef(100);
  const [customStickers, setCustomStickers] = useState<CustomPngSticker[]>(() =>
    loadCustomStickers()
  );
  const [draggingTray, setDraggingTray] = useState<{
    key: string;
    kind: LawStickerKind;
    customUrl?: string;
    customLabel?: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const sync = () => setCustomStickers(loadCustomStickers());
    window.addEventListener(CUSTOM_STICKERS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CUSTOM_STICKERS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const addStickerAt = (
    kind: LawStickerKind,
    customUrl?: string,
    customLabel?: string,
    clientX?: number,
    clientY?: number
  ) => {
    const rect = boardRef.current?.getBoundingClientRect();
    let xPct = 20 + ((idSeqRef.current * 17) % 60);
    let yPct = 25 + ((idSeqRef.current * 23) % 52);

    if (
      rect &&
      typeof clientX === 'number' &&
      typeof clientY === 'number' &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    ) {
      xPct = Math.max(4, Math.min(93, ((clientX - rect.left) / rect.width) * 100));
      yPct = Math.max(4, Math.min(93, ((clientY - rect.top) / rect.height) * 100));
    }

    soundEngine.playPaperTap();
    const nextId = ++idSeqRef.current;
    onChangePlaced((prev) => [
      ...prev,
      {
        id: nextId,
        kind,
        customUrl,
        customLabel,
        xPct,
        yPct,
        rotateDeg: ((nextId % 5) - 2) * 5,
      },
    ]);
  };

  return (
    <div className="relative z-40 paper-card-strong bg-[#fffefa] border-2 border-[#0a0a0a] p-4 max-w-3xl mx-auto mt-8 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626] block">
            Handmade Die-Cut Mascot Sticker Kit
          </span>
          <p className="font-hand font-bold text-xl text-[#0a0a0a] leading-tight">
            {trayTitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {placed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                onChangePlaced([]);
              }}
              className="bg-[#0a0a0a] text-white font-type text-[11px] uppercase tracking-wider px-2.5 py-1.5 border-0 cursor-pointer"
            >
              Clear ({placed.length})
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {LAW_STICKER_CATALOG.map((item) => (
          <div
            key={item.kind}
            role="button"
            tabIndex={0}
            aria-label={`Drag or tap ${item.label} sticker`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                addStickerAt(item.kind);
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingTray({
                key: item.kind,
                kind: item.kind,
                x: e.clientX,
                y: e.clientY,
                moved: false,
              });
            }}
            onPointerMove={(e) => {
              if (!draggingTray || draggingTray.key !== item.kind) return;
              const dist = Math.hypot(
                e.clientX - draggingTray.x,
                e.clientY - draggingTray.y
              );
              setDraggingTray({
                ...draggingTray,
                x: e.clientX,
                y: e.clientY,
                moved: draggingTray.moved || dist > 6,
              });
            }}
            onPointerUp={(e) => {
              if (!draggingTray || draggingTray.key !== item.kind) return;
              if (draggingTray.moved) {
                addStickerAt(item.kind, undefined, undefined, e.clientX, e.clientY);
              } else {
                addStickerAt(item.kind);
              }
              setDraggingTray(null);
            }}
            onPointerCancel={() => setDraggingTray(null)}
            style={{ touchAction: 'none' }}
            className="flex flex-col items-center gap-1 bg-[#fefce8] border-2 border-[#0a0a0a] px-2.5 py-2 cursor-grab active:cursor-grabbing select-none shadow-[2px_3px_0_rgba(0,0,0,0.22)] hover:-translate-y-0.5 transition-transform"
          >
            <LawStickerGraphic kind={item.kind} className="w-10 h-10" />
            <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a]">
              {item.label}
            </span>
          </div>
        ))}

        {/* Saved User-Uploaded PNG Stickers */}
        {customStickers.map((st) => (
          <div
            key={st.id}
            role="button"
            tabIndex={0}
            aria-label={`Drag or tap ${st.label} custom PNG sticker`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                addStickerAt('custom', st.dataUrl, st.label);
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingTray({
                key: st.id,
                kind: 'custom',
                customUrl: st.dataUrl,
                customLabel: st.label,
                x: e.clientX,
                y: e.clientY,
                moved: false,
              });
            }}
            onPointerMove={(e) => {
              if (!draggingTray || draggingTray.key !== st.id) return;
              const dist = Math.hypot(
                e.clientX - draggingTray.x,
                e.clientY - draggingTray.y
              );
              setDraggingTray({
                ...draggingTray,
                x: e.clientX,
                y: e.clientY,
                moved: draggingTray.moved || dist > 6,
              });
            }}
            onPointerUp={(e) => {
              if (!draggingTray || draggingTray.key !== st.id) return;
              if (draggingTray.moved) {
                addStickerAt(
                  'custom',
                  st.dataUrl,
                  st.label,
                  e.clientX,
                  e.clientY
                );
              } else {
                addStickerAt('custom', st.dataUrl, st.label);
              }
              setDraggingTray(null);
            }}
            onPointerCancel={() => setDraggingTray(null)}
            style={{ touchAction: 'none' }}
            className="flex flex-col items-center gap-1 bg-[#fee2e2] border-2 border-[#0a0a0a] px-2.5 py-2 cursor-grab active:cursor-grabbing select-none shadow-[2px_3px_0_rgba(0,0,0,0.22)] hover:-translate-y-0.5 transition-transform"
          >
            <LawStickerGraphic
              kind="custom"
              customUrl={st.dataUrl}
              customLabel={st.label}
              className="w-10 h-10"
            />
            <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] max-w-[74px] truncate">
              {st.label}
            </span>
          </div>
        ))}
      </div>

      {/* Floating Sticker Follow Preview during drag from tray */}
      {draggingTray && draggingTray.moved && (
        <div
          aria-hidden="true"
          style={{
            left: draggingTray.x,
            top: draggingTray.y,
            transform: 'translate(-50%, -50%) scale(1.12)',
          }}
          className="fixed z-50 pointer-events-none bg-[#fffefa] border-2 border-[#0a0a0a] p-1 shadow-[4px_5px_0_rgba(0,0,0,0.35)]"
        >
          <LawStickerGraphic
            kind={draggingTray.kind}
            customUrl={draggingTray.customUrl}
            customLabel={draggingTray.customLabel}
            className="w-14 h-14"
          />
        </div>
      )}
    </div>
  );
}
