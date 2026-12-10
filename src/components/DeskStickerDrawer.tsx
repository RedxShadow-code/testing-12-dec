import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import birthdayTableImg from '../assets/images/carousel_birthday_table_1796304914572.jpg';
import cafeTableImg from '../assets/images/carousel_cafe_table_1796304914124.jpg';
import studyDeskImg from '../assets/images/carousel_study_desk_1796304914471.jpg';
import sunflowerDriveImg from '../assets/images/carousel_sunflower_drive_1796304914587.jpg';
import { soundEngine } from '../lib/sound';
import {
  CUSTOM_STICKERS_EVENT,
  type CustomPngSticker,
  loadCustomStickers,
} from '../lib/stickers';
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  SchoolOwlMascotSvg,
} from './PaperMotifs';

export type DeskStickerCategory = 'stamp' | 'polaroid';

export type DeskStickerKind =
  | 'postmark-27'
  | 'wax-seal'
  | 'espresso-ring'
  | 'par-avion'
  | 'midnight-star'
  | 'gavel-stamp'
  | 'owl-stamp'
  | 'star-stamp'
  | 'polaroid-cafe'
  | 'polaroid-drive'
  | 'polaroid-study'
  | 'polaroid-birthday'
  | 'custom';

export interface DeskPinnedSticker {
  id: string;
  kind: DeskStickerKind;
  category: DeskStickerCategory;
  label: string;
  customStickerId?: string;
  imageUrl?: string;
  xPct: number;
  yPx: number;
  rotateDeg: number;
}

interface CatalogStickerItem {
  key: string;
  kind: DeskStickerKind;
  category: DeskStickerCategory;
  label: string;
  caption: string;
  customStickerId?: string;
  imageUrl?: string;
}

const STORAGE_KEY = 'tfy-desk-pinned-stickers-v1';

export function loadDeskPinnedStickers(): DeskPinnedSticker[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const knownCustomIds = new Set(
      loadCustomStickers().map((st) => st.id)
    );
    const valid: DeskPinnedSticker[] = [];
    for (const item of parsed) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.kind !== 'string' ||
        typeof item.xPct !== 'number' ||
        !Number.isFinite(item.xPct) ||
        typeof item.yPx !== 'number' ||
        !Number.isFinite(item.yPx) ||
        typeof item.rotateDeg !== 'number' ||
        !Number.isFinite(item.rotateDeg)
      ) {
        continue;
      }
      const customStickerId =
        typeof item.customStickerId === 'string' && item.customStickerId
          ? item.customStickerId
          : undefined;
      const imageUrl =
        typeof item.imageUrl === 'string' && item.imageUrl
          ? item.imageUrl
          : undefined;
      // Skip unrecoverable legacy custom stickers that have neither an imageUrl nor a matching customStickerId
      if (
        item.kind === 'custom' &&
        !imageUrl &&
        (!customStickerId || !knownCustomIds.has(customStickerId))
      ) {
        // Still keep if customStickerId exists because server/cloud stickers may hydrate shortly after mount
        if (!customStickerId) continue;
      }
      valid.push({
        id: item.id,
        kind: item.kind as DeskStickerKind,
        category: item.category === 'stamp' ? 'stamp' : 'polaroid',
        label: typeof item.label === 'string' ? item.label : 'Sticker',
        ...(customStickerId ? { customStickerId } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        xPct: item.xPct,
        yPx: item.yPx,
        rotateDeg: item.rotateDeg,
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveDeskPinnedStickers(items: DeskPinnedSticker[]): void {
  if (typeof window === 'undefined') return;
  const sliced = items.slice(0, 60);
  const storedCustomIds = new Set(
    loadCustomStickers().map((st) => st.id)
  );
  // Avoid duplicating large base64 data URLs when the custom sticker already lives in sticker storage
  const compactItems: DeskPinnedSticker[] = sliced.map((item) => {
    if (
      item.customStickerId &&
      storedCustomIds.has(item.customStickerId) &&
      item.imageUrl?.startsWith('data:')
    ) {
      const { imageUrl: _omitted, ...rest } = item;
      return rest;
    }
    return item;
  });

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compactItems));
  } catch {
    // Fallback: strip all base64 data URLs for custom stickers so positions & IDs always persist within quota
    try {
      const fallbackItems: DeskPinnedSticker[] = compactItems.map((item) => {
        if (item.customStickerId && item.imageUrl?.startsWith('data:')) {
          const { imageUrl: _omitted, ...rest } = item;
          return rest;
        }
        return item;
      });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackItems));
    } catch {
      // Ignore unrecoverable storage quota errors
    }
  }
}

function isVideoMediaUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  return /\.(mp4|webm|mov)(\?.*)?$/.test(clean);
}

export function DeskStickerVisual({
  kind,
  label,
  imageUrl,
  compact = false,
}: {
  kind: DeskStickerKind;
  label: string;
  imageUrl?: string;
  compact?: boolean;
}) {
  if (kind === 'postmark-27') {
    const size = compact ? 'w-14 h-14' : 'w-20 h-20';
    return (
      <div
        className={`${size} rounded-full border-2 border-dashed border-[#991b1b] bg-[#fffefa]/90 flex flex-col items-center justify-center p-1 text-[#991b1b] shadow-[2px_2px_0_rgba(10,10,10,0.22)] select-none`}
      >
        <span className="font-type text-[7px] font-bold uppercase tracking-[0.16em] leading-none">
          SPECIAL POST
        </span>
        <span className="font-hand font-bold text-lg sm:text-xl leading-none my-0.5">
          No. 27
        </span>
        <span className="font-type text-[7px] uppercase tracking-[0.14em] leading-none">
          ★ NIGHT DESK
        </span>
      </div>
    );
  }

  if (kind === 'wax-seal') {
    const size = compact ? 'w-14 h-14' : 'w-20 h-20';
    return (
      <div
        className={`${size} rounded-full bg-radial from-[#dc2626] via-[#991b1b] to-[#450a0a] border-2 border-[#0a0a0a] flex flex-col items-center justify-center text-[#fef08a] shadow-[3px_4px_0_rgba(0,0,0,0.45)] select-none`}
      >
        <div className="w-[78%] h-[78%] rounded-full border border-[#fde047]/65 flex flex-col items-center justify-center">
          <span className="font-hand font-bold text-lg leading-none">27</span>
          <span className="font-type text-[6.5px] uppercase tracking-[0.18em]">
            SEALED
          </span>
        </div>
      </div>
    );
  }

  if (kind === 'espresso-ring') {
    const size = compact ? 'w-14 h-14' : 'w-20 h-20';
    return (
      <div
        className={`${size} rounded-full border-[3px] border-[#78350f]/80 bg-[#fef3c7]/85 flex flex-col items-center justify-center p-1 text-[#451a03] shadow-[2px_3px_0_rgba(0,0,0,0.22)] select-none`}
      >
        <span className="font-type text-[7px] font-bold uppercase tracking-[0.15em]">
          CAFÉ TABLE
        </span>
        <span className="font-hand font-bold text-base leading-tight">
          Espresso
        </span>
        <span className="font-type text-[6.5px] uppercase tracking-[0.14em]">
          HOUSE ROAST
        </span>
      </div>
    );
  }

  if (kind === 'par-avion') {
    const width = compact ? 'w-16 h-12' : 'w-24 h-16';
    return (
      <div
        className={`${width} bg-[#eff6ff] border-2 border-[#1e3a8a] p-1 flex flex-col justify-between shadow-[3px_3px_0_rgba(10,10,10,0.3)] select-none`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(135deg, transparent 0 8px, rgba(220,38,38,0.14) 8px 12px, transparent 12px 20px)',
        }}
      >
        <span className="font-type text-[7.5px] font-bold uppercase tracking-[0.18em] text-[#1e3a8a]">
          PAR AVION
        </span>
        <span className="font-hand font-bold text-sm sm:text-base text-[#0a0a0a] leading-none self-end">
          Air Mail 27
        </span>
      </div>
    );
  }

  if (kind === 'midnight-star') {
    const size = compact ? 'w-14 h-14' : 'w-20 h-20';
    return (
      <div
        className={`${size} bg-[#0a0a0a] border-2 border-[#facc15] text-[#facc15] p-1.5 flex flex-col items-center justify-center shadow-[3px_3px_0_rgba(0,0,0,0.5)] select-none`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
          <path
            d="M18 2 L21.8 13.4 L34 14 L24.5 21.4 L27.8 33 L18 26.2 L8.2 33 L11.5 21.4 L2 14 L14.2 13.4 Z"
            fill="#facc15"
            stroke="#fffefa"
            strokeWidth="1.2"
          />
        </svg>
        <span className="font-type text-[6.5px] uppercase tracking-[0.16em] text-[#fef9c3] mt-0.5">
          STAR MAP
        </span>
      </div>
    );
  }

  if (kind === 'gavel-stamp' || kind === 'owl-stamp' || kind === 'star-stamp') {
    const boxSize = compact ? 'w-14 h-14' : 'w-[76px] h-[76px]';
    const iconSize = compact ? 'w-8 h-8' : 'w-11 h-11';
    return (
      <div
        className={`${boxSize} bg-[#fffefa] border-2 border-[#0a0a0a] p-1 flex flex-col items-center justify-center shadow-[3px_3px_0_rgba(0,0,0,0.32)] select-none`}
      >
        {kind === 'gavel-stamp' && <GavelStickerSvg className={iconSize} />}
        {kind === 'owl-stamp' && <SchoolOwlMascotSvg className={iconSize} />}
        {kind === 'star-stamp' && <APlusStarStickerSvg className={iconSize} />}
        <span className="font-type text-[6.5px] font-bold uppercase tracking-[0.12em] text-[#0a0a0a] leading-none mt-0.5 truncate max-w-full">
          {label}
        </span>
      </div>
    );
  }

  if (kind === 'custom') {
    const boxSize = compact ? 'w-14 h-14' : 'w-20 h-20';
    return (
      <div
        className={`${boxSize} bg-[#fffefa] border-2 border-[#0a0a0a] p-1 flex items-center justify-center shadow-[3px_4px_0_rgba(0,0,0,0.34)] select-none`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={label}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <span className="font-type text-[7.5px] font-bold uppercase tracking-wider text-[#525252] text-center leading-tight px-1 line-clamp-2">
            {label}
          </span>
        )}
      </div>
    );
  }

  // Polaroid stickers
  const cardWidth = compact ? 'w-14' : 'w-24 sm:w-28';
  const photoHeight = compact ? 'h-10' : 'h-20 sm:h-24';
  const resolvedSrc =
    imageUrl && !isVideoMediaUrl(imageUrl) ? imageUrl : birthdayTableImg;

  return (
    <div
      className={`${cardWidth} bg-[#fffefa] border-2 border-[#0a0a0a] p-1 pb-1.5 shadow-[4px_5px_0_rgba(0,0,0,0.42)] relative select-none`}
    >
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 -translate-x-1/2 w-6 h-2.5 bg-[#fef08a]/85 border border-[#0a0a0a]/25 -rotate-2"
      />
      <div className={`${photoHeight} w-full bg-[#171717] overflow-hidden border border-[#0a0a0a]/40`}>
        <img
          src={resolvedSrc}
          alt={label}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
        />
      </div>
      {!compact && (
        <span className="block font-hand font-bold text-sm text-[#0a0a0a] leading-tight mt-1 text-center truncate">
          {label}
        </span>
      )}
    </div>
  );
}

export function DeskPinnedStickersLayer({
  deskRef,
  pinned,
  onChangePinned,
}: {
  deskRef: React.RefObject<HTMLElement | null>;
  pinned: DeskPinnedSticker[];
  onChangePinned: React.Dispatch<React.SetStateAction<DeskPinnedSticker[]>>;
}) {
  const [customStickers, setCustomStickers] = useState<CustomPngSticker[]>(() =>
    loadCustomStickers()
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragStateRef = useRef<{
    id: string;
    moved: boolean;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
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

  const customUrlById = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of customStickers) {
      if (st.id && st.dataUrl) {
        map.set(st.id, st.dataUrl);
      }
    }
    return map;
  }, [customStickers]);

  if (pinned.length === 0) return null;

  return (
    <div
      data-inspect-ignore="true"
      data-quill-ignore="true"
      aria-label="Pinned handmade stamps and polaroid stickers on the desk"
      className="absolute inset-0 pointer-events-none z-[18] overflow-hidden"
    >
      {pinned.map((sticker) => {
        const isDragging = draggingId === sticker.id;
        const resolvedImageUrl =
          (sticker.customStickerId
            ? customUrlById.get(sticker.customStickerId)
            : undefined) || sticker.imageUrl;

        return (
          <div
            key={sticker.id}
            data-inspect-ignore="true"
            data-quill-ignore="true"
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = deskRef.current?.getBoundingClientRect();
              const centerX = rect ? rect.left + (sticker.xPct / 100) * rect.width : e.clientX;
              const centerY = rect ? rect.top + sticker.yPx : e.clientY;
              dragStateRef.current = {
                id: sticker.id,
                moved: false,
                startX: e.clientX,
                startY: e.clientY,
                offsetX: e.clientX - centerX,
                offsetY: e.clientY - centerY,
              };
              setDraggingId(sticker.id);
            }}
            onPointerMove={(e) => {
              const drag = dragStateRef.current;
              if (!drag || drag.id !== sticker.id) return;
              const rect = deskRef.current?.getBoundingClientRect();
              if (!rect || rect.width < 10 || rect.height < 10) return;

              if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 3) {
                drag.moved = true;
              }

              const targetCenterX = e.clientX - drag.offsetX;
              const targetCenterY = e.clientY - drag.offsetY;
              const xPct = Math.max(
                4,
                Math.min(96, ((targetCenterX - rect.left) / rect.width) * 100)
              );
              const yPx = Math.max(
                48,
                Math.min(rect.height - 64, targetCenterY - rect.top)
              );
              onChangePinned((prev) =>
                prev.map((item) =>
                  item.id === sticker.id ? { ...item, xPct, yPx } : item
                )
              );
            }}
            onPointerUp={() => {
              if (dragStateRef.current?.moved) {
                soundEngine.playPaperTap();
              }
              dragStateRef.current = null;
              setDraggingId(null);
            }}
            onPointerCancel={() => {
              dragStateRef.current = null;
              setDraggingId(null);
            }}
            style={{
              left: `${sticker.xPct}%`,
              top: `${sticker.yPx}px`,
              transform: `translate3d(-50%, -50%, 0) rotate(${sticker.rotateDeg}deg) scale(${
                isDragging ? 1.07 : 1
              })`,
              transition: isDragging
                ? 'none'
                : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              zIndex: isDragging ? 25 : undefined,
              touchAction: 'none',
            }}
            className="group pointer-events-auto absolute cursor-grab active:cursor-grabbing select-none"
          >
            <DeskStickerVisual
              kind={sticker.kind}
              label={sticker.label}
              imageUrl={resolvedImageUrl}
            />

            <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 flex items-center gap-1 absolute -top-3 -right-2">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playPaperTap();
                  onChangePinned((prev) =>
                    prev.map((item) =>
                      item.id === sticker.id
                        ? { ...item, rotateDeg: (item.rotateDeg + 15) % 360 }
                        : item
                    )
                  );
                }}
                aria-label={`Rotate ${sticker.label}`}
                title="Rotate +15°"
                className="w-5 h-5 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95"
              >
                ↻
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playPaperTap();
                  onChangePinned((prev) =>
                    prev.filter((item) => item.id !== sticker.id)
                  );
                }}
                aria-label={`Remove ${sticker.label}`}
                title="Remove sticker"
                className="w-5 h-5 bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-[10px] font-bold flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95"
              >
                ×
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DeskStickerDrawer({
  deskRef,
  pinned,
  onChangePinned,
  openingPhotoUrl,
  hasBottomBar,
}: {
  deskRef: React.RefObject<HTMLElement | null>;
  pinned: DeskPinnedSticker[];
  onChangePinned: React.Dispatch<React.SetStateAction<DeskPinnedSticker[]>>;
  openingPhotoUrl?: string | null;
  hasBottomBar?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | DeskStickerCategory>('all');
  const [customStickers, setCustomStickers] = useState<CustomPngSticker[]>(() =>
    loadCustomStickers()
  );

  // Draggable dock offset (x, y) from default bottom-left position
  const [drawerOffset, setDrawerOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const dockDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const catalogDragRef = useRef<{
    item: CatalogStickerItem;
    startX: number;
    startY: number;
    clientX: number;
    clientY: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  const [draggingCatalog, setDraggingCatalog] = useState<{
    item: CatalogStickerItem;
    clientX: number;
    clientY: number;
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

  const catalog = useMemo<CatalogStickerItem[]>(() => {
    const baseItems: CatalogStickerItem[] = [
      {
        key: 'stamp-postmark-27',
        kind: 'postmark-27',
        category: 'stamp',
        label: 'No. 27 Postmark',
        caption: 'Postmark',
      },
      {
        key: 'stamp-wax-seal',
        kind: 'wax-seal',
        category: 'stamp',
        label: 'Crimson Wax Seal',
        caption: 'Wax Seal',
      },
      {
        key: 'stamp-espresso',
        kind: 'espresso-ring',
        category: 'stamp',
        label: 'Espresso Ring',
        caption: 'Espresso',
      },
      {
        key: 'stamp-par-avion',
        kind: 'par-avion',
        category: 'stamp',
        label: 'Par Avion Air Mail',
        caption: 'Par Avion',
      },
      {
        key: 'stamp-midnight-star',
        kind: 'midnight-star',
        category: 'stamp',
        label: 'Star Map Stamp',
        caption: 'Star Map',
      },
      {
        key: 'stamp-gavel',
        kind: 'gavel-stamp',
        category: 'stamp',
        label: 'Counsel Gavel',
        caption: 'Gavel',
      },
      {
        key: 'stamp-owl',
        kind: 'owl-stamp',
        category: 'stamp',
        label: 'Night Owl',
        caption: 'Night Owl',
      },
      {
        key: 'stamp-star',
        kind: 'star-stamp',
        category: 'stamp',
        label: 'A+ Honor Star',
        caption: 'A+ Star',
      },
      {
        key: 'polaroid-birthday',
        kind: 'polaroid-birthday',
        category: 'polaroid',
        label: 'Birthday Table',
        caption: 'Birthday Table',
        imageUrl:
          openingPhotoUrl && !isVideoMediaUrl(openingPhotoUrl)
            ? openingPhotoUrl
            : birthdayTableImg,
      },
      {
        key: 'polaroid-cafe',
        kind: 'polaroid-cafe',
        category: 'polaroid',
        label: 'Café Table 27',
        caption: 'Café Table',
        imageUrl: cafeTableImg,
      },
      {
        key: 'polaroid-drive',
        kind: 'polaroid-drive',
        category: 'polaroid',
        label: 'Sunflower Drive',
        caption: 'Sunflower',
        imageUrl: sunflowerDriveImg,
      },
      {
        key: 'polaroid-study',
        kind: 'polaroid-study',
        category: 'polaroid',
        label: 'Midnight Study Desk',
        caption: 'Study Desk',
        imageUrl: studyDeskImg,
      },
    ];

    const hostExtras: CatalogStickerItem[] = customStickers.map((st) => ({
      key: `custom-${st.id}`,
      kind: 'custom',
      category: 'polaroid',
      label: st.label || 'Custom Sticker',
      caption: st.label || 'Sticker',
      customStickerId: st.id,
      imageUrl: st.dataUrl,
    }));

    return [...baseItems, ...hostExtras];
  }, [openingPhotoUrl, customStickers]);

  const visibleItems = useMemo(() => {
    if (filter === 'all') return catalog;
    return catalog.filter((item) => item.category === filter);
  }, [catalog, filter]);

  const pinStickerOnDesk = useCallback(
    (item: CatalogStickerItem, clientX?: number, clientY?: number) => {
      const rect = deskRef.current?.getBoundingClientRect();
      soundEngine.playPaperTap();

      onChangePinned((prev) => {
        const count = prev.length;
        let xPct = 18 + ((count * 19) % 64);
        let yPx = rect
          ? Math.max(
              90,
              Math.min(
                rect.height - 90,
                window.innerHeight * 0.42 - rect.top + ((count % 4) - 1.5) * 44
              )
            )
          : 240;

        if (
          rect &&
          rect.width > 10 &&
          typeof clientX === 'number' &&
          typeof clientY === 'number'
        ) {
          xPct = Math.max(
            5,
            Math.min(95, ((clientX - rect.left) / rect.width) * 100)
          );
          yPx = Math.max(60, Math.min(rect.height - 70, clientY - rect.top));
        }

        const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const rotateDeg = (((count * 7) % 15) - 7) * 2;
        return [
          ...prev,
          {
            id,
            kind: item.kind,
            category: item.category,
            label: item.label,
            ...(item.customStickerId
              ? { customStickerId: item.customStickerId }
              : {}),
            ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
            xPct,
            yPx,
            rotateDeg,
          },
        ];
      });
    },
    [deskRef, onChangePinned]
  );

  // Window-level pointer tracking for catalog drag-and-drop so origin distance & drops outside the drawer never drop/stall
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = catalogDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const nextMoved = drag.moved || dist > 6;
      drag.moved = nextMoved;
      drag.clientX = e.clientX;
      drag.clientY = e.clientY;
      setDraggingCatalog({
        item: drag.item,
        clientX: e.clientX,
        clientY: e.clientY,
        moved: nextMoved,
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = catalogDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      catalogDragRef.current = null;
      setDraggingCatalog(null);
      if (drag.moved) {
        pinStickerOnDesk(drag.item, e.clientX, e.clientY);
      } else {
        pinStickerOnDesk(drag.item);
      }
    };

    const onCancel = (e?: PointerEvent) => {
      const drag = catalogDragRef.current;
      if (!drag) return;
      if (e && e.pointerId !== drag.pointerId) return;
      catalogDragRef.current = null;
      setDraggingCatalog(null);
    };

    const onBlur = () => onCancel();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlur);
    };
  }, [pinStickerOnDesk]);

  return (
    <>
      <div
        data-inspect-ignore="true"
        data-quill-ignore="true"
        style={{
          transform: `translate3d(${drawerOffset.x}px, ${drawerOffset.y}px, 0)`,
        }}
        className={`fixed left-3 sm:left-5 z-40 top-[82px] ${
          hasBottomBar ? 'mb-12' : ''
        }`}
      >
        {!open ? (
          <div className="flex items-center bg-[#fffefa] border-2 border-[#0a0a0a] shadow-[3px_4px_0_rgba(0,0,0,0.8)]">
            <span
              role="presentation"
              title="Drag to move drawer toggle"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dockDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: drawerOffset.x,
                  originY: drawerOffset.y,
                };
              }}
              onPointerMove={(e) => {
                const drag = dockDragRef.current;
                if (!drag) return;
                const nextX = Math.max(
                  -8,
                  Math.min(
                    window.innerWidth - 220,
                    drag.originX + (e.clientX - drag.startX)
                  )
                );
                const nextY = Math.max(
                  -68,
                  Math.min(
                    window.innerHeight - 140,
                    drag.originY + (e.clientY - drag.startY)
                  )
                );
                setDrawerOffset({ x: nextX, y: nextY });
              }}
              onPointerUp={() => {
                dockDragRef.current = null;
              }}
              onPointerCancel={() => {
                dockDragRef.current = null;
              }}
              style={{ touchAction: 'none' }}
              className="px-2 py-2.5 text-[#525252] border-r border-[#0a0a0a]/20 cursor-grab active:cursor-grabbing select-none font-type text-xs"
            >
              ⋮⋮
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setOpen(true);
              }}
              className="px-3.5 py-2.5 min-h-[40px] font-type text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a0a0a] hover:bg-[#fef08a] cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors duration-150"
            >
              <span>✦ Desk Stickers</span>
              {pinned.length > 0 && (
                <span className="font-type text-[10px] text-[#dc2626] tabular-nums">
                  ({pinned.length})
                </span>
              )}
            </button>
          </div>
        ) : (
          <aside
            aria-label="Desk Sticker Placement Drawer"
            className="w-[310px] sm:w-[360px] max-w-[92vw] bg-[#fffefa] border-2 border-[#0a0a0a] shadow-[6px_7px_0_rgba(0,0,0,0.85)] text-[#0a0a0a]"
          >
            {/* Top Drag Handle Bar */}
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dockDragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: drawerOffset.x,
                  originY: drawerOffset.y,
                };
              }}
              onPointerMove={(e) => {
                const drag = dockDragRef.current;
                if (!drag) return;
                const nextX = Math.max(
                  -8,
                  Math.min(
                    window.innerWidth - 320,
                    drag.originX + (e.clientX - drag.startX)
                  )
                );
                const nextY = Math.max(
                  -68,
                  Math.min(
                    window.innerHeight - 340,
                    drag.originY + (e.clientY - drag.startY)
                  )
                );
                setDrawerOffset({ x: nextX, y: nextY });
              }}
              onPointerUp={() => {
                dockDragRef.current = null;
              }}
              onPointerCancel={() => {
                dockDragRef.current = null;
              }}
              style={{ touchAction: 'none' }}
              className="bg-[#0a0a0a] text-[#fffefa] px-3 py-2 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
            >
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.15em] text-[#facc15] whitespace-nowrap">
                ⋮⋮ Desk Sticker Drawer
              </span>
              <div className="flex items-center gap-1.5">
                {pinned.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      onChangePinned([]);
                    }}
                    className="bg-[#dc2626] hover:bg-[#b91c1c] text-white font-type text-[9.5px] font-bold uppercase tracking-wider px-2 py-1 cursor-pointer whitespace-nowrap"
                  >
                    Clear ({pinned.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setOpen(false);
                  }}
                  aria-label="Close sticker drawer"
                  className="bg-[#262626] hover:bg-[#404040] text-white font-type text-[11px] font-bold px-2 py-0.5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Category Tabs & Helper Hint */}
            <div className="p-3 border-b border-[#0a0a0a]/15 bg-[#fefce8]">
              <p className="font-hand font-bold text-lg leading-tight text-[#0a0a0a] mb-2">
                Drag any stamp or polaroid onto the desk, or tap to pin it here.
              </p>
              <div className="flex items-center gap-1 bg-[#f5f0e4] p-1 border border-[#0a0a0a]">
                {(
                  [
                    ['all', 'All'],
                    ['stamp', 'Handmade Stamps'],
                    ['polaroid', 'Polaroid Stickers'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setFilter(id);
                    }}
                    className={`flex-1 py-1.5 px-2 font-type text-[10px] font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap transition-colors ${
                      filter === id
                        ? 'bg-[#0a0a0a] text-[#facc15]'
                        : 'text-[#404040] hover:bg-[#fffefa]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sticker Catalog Grid */}
            <div className="p-3 max-h-[260px] overflow-y-auto grid grid-cols-3 gap-2.5 bg-[#fffefa]">
              {visibleItems.map((item) => {
                const isDraggingThis =
                  draggingCatalog?.item.key === item.key &&
                  draggingCatalog.moved;
                return (
                  <div
                    key={item.key}
                    role="button"
                    tabIndex={0}
                    aria-label={`Drag or tap to pin ${item.label}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        pinStickerOnDesk(item);
                      }
                    }}
                    onPointerDown={(e) => {
                      if (e.pointerType === 'mouse' && e.button !== 0) return;
                      e.preventDefault();
                      catalogDragRef.current = {
                        item,
                        startX: e.clientX,
                        startY: e.clientY,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        moved: false,
                        pointerId: e.pointerId,
                      };
                      setDraggingCatalog({
                        item,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        moved: false,
                      });
                    }}
                    style={{ touchAction: 'none' }}
                    className={`flex flex-col items-center justify-between gap-1.5 p-1.5 border border-[#0a0a0a] bg-[#fefce8] hover:bg-[#fef08a] cursor-grab active:cursor-grabbing select-none transition-[transform,background-color,opacity] duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.97] ${
                      isDraggingThis ? 'opacity-45' : ''
                    }`}
                  >
                    <DeskStickerVisual
                      kind={item.kind}
                      label={item.label}
                      imageUrl={item.imageUrl}
                      compact
                    />
                    <span className="font-type text-[9px] font-bold uppercase tracking-wider text-[#0a0a0a] truncate w-full text-center">
                      {item.caption}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Live Drag Preview while placing from drawer */}
      {draggingCatalog && draggingCatalog.moved && (
        <div
          aria-hidden="true"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(calc(${draggingCatalog.clientX}px - 50%), calc(${draggingCatalog.clientY}px - 50%), 0) rotate(-4deg) scale(1.08)`,
            willChange: 'transform',
          }}
          className="fixed z-[70] pointer-events-none"
        >
          <DeskStickerVisual
            kind={draggingCatalog.item.kind}
            label={draggingCatalog.item.label}
            imageUrl={draggingCatalog.item.imageUrl}
          />
        </div>
      )}
    </>
  );
}
