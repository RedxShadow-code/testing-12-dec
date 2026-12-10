import React, { useEffect, useState } from 'react';
import {
  type AdminInspectTarget,
  readInspectTargetFromElement,
} from '../lib/adminInspect';
import { soundEngine } from '../lib/sound';

interface HoveredInspectBox {
  element: HTMLElement;
  target: AdminInspectTarget;
  rect: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
}

interface HostInspectOverlayProps {
  active: boolean;
  enteredFilm: boolean;
  onToggleView: () => void;
  onSelectTarget: (target: AdminInspectTarget) => void;
  onExitInspect: () => void;
}

function measureRect(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return {
    top: Math.max(0, r.top),
    left: Math.max(0, r.left),
    width: Math.max(24, Math.min(window.innerWidth - Math.max(0, r.left), r.width)),
    height: Math.max(24, Math.min(window.innerHeight - Math.max(0, r.top), r.height)),
  };
}

export function HostInspectOverlay({
  active,
  enteredFilm,
  onToggleView,
  onSelectTarget,
  onExitInspect,
}: HostInspectOverlayProps) {
  const [hovered, setHovered] = useState<HoveredInspectBox | null>(null);

  useEffect(() => {
    if (!active) {
      setHovered(null);
      return;
    }

    const updateHover = (targetNode: EventTarget | null) => {
      const el =
        targetNode instanceof Element
          ? targetNode
          : targetNode instanceof Node
          ? targetNode.parentElement
          : null;
      const found = readInspectTargetFromElement(el);
      if (!found) {
        setHovered(null);
        return;
      }
      setHovered({
        element: found.element,
        target: found.target,
        rect: measureRect(found.element),
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateHover(e.target);
    };

    const handlePointerOver = (e: MouseEvent) => {
      updateHover(e.target);
    };

    const handleScrollOrResize = () => {
      setHovered((prev) => {
        if (!prev || !prev.element.isConnected) return null;
        return {
          ...prev,
          rect: measureRect(prev.element),
        };
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundEngine.playPaperTap();
        onExitInspect();
      }
    };

    const handleCaptureClick = (e: MouseEvent) => {
      const targetEl =
        e.target instanceof Element
          ? e.target
          : e.target instanceof Node
          ? e.target.parentElement
          : null;
      if (targetEl?.closest('[data-inspect-ignore="true"]')) {
        return;
      }

      const found = readInspectTargetFromElement(targetEl);
      if (!found) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      soundEngine.playUnlockChime();
      setHovered(null);
      onSelectTarget(found.target);
    };

    document.body.style.cursor = 'crosshair';
    window.addEventListener('pointermove', handlePointerMove, true);
    window.addEventListener('mouseover', handlePointerOver, true);
    window.addEventListener('scroll', handleScrollOrResize, {
      passive: true,
      capture: true,
    });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('click', handleCaptureClick, true);

    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', handlePointerMove, true);
      window.removeEventListener('mouseover', handlePointerOver, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('click', handleCaptureClick, true);
    };
  }, [active, onExitInspect, onSelectTarget]);

  if (!active) return null;

  const badgeTop =
    hovered && hovered.rect.top > 42
      ? hovered.rect.top - 34
      : hovered
      ? Math.min(window.innerHeight - 36, hovered.rect.top + 6)
      : 0;
  const badgeLeft = hovered
    ? Math.max(8, Math.min(window.innerWidth - 280, hovered.rect.left))
    : 8;

  return (
    <>
      {/* Top Floating Inspect Mode HUD */}
      <div
        data-inspect-ignore="true"
        role="region"
        aria-label="Host Inspect Mode"
        className="fixed top-3 left-1/2 -translate-x-1/2 z-[65] max-w-[94vw] bg-[#0a0a0a] text-[#fffefa] border-2 border-[#facc15] px-3 py-2 shadow-[4px_5px_0_rgba(0,0,0,0.65)] flex flex-wrap items-center justify-center gap-2"
      >
        <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#facc15]">
          ⌖ Inspect Mode
        </span>
        <span className="font-type text-[10.5px] text-[#e5e5e5] hidden sm:inline">
          Click any photo, frame, video, hour card, or text to edit it in Admin
        </span>
        <span className="font-type text-[10.5px] text-[#e5e5e5] sm:hidden">
          Tap any item to edit
        </span>

        <button
          type="button"
          onClick={() => {
            soundEngine.playPaperTap();
            onToggleView();
          }}
          className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer min-h-[34px]"
        >
          {enteredFilm ? 'Inspect Landing →' : 'Inspect Inside Film →'}
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playPaperTap();
            onExitInspect();
          }}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-white/30 font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer min-h-[34px]"
        >
          Exit Inspect ✕
        </button>
      </div>

      {/* Live Highlight Box over Hovered Editable Element */}
      {hovered && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[62]"
        >
          <div
            style={{
              top: `${hovered.rect.top}px`,
              left: `${hovered.rect.left}px`,
              width: `${hovered.rect.width}px`,
              height: `${hovered.rect.height}px`,
            }}
            className="fixed border-[3px] border-dashed border-[#facc15] bg-[#facc15]/14 shadow-[0_0_0_2px_rgba(10,10,10,0.9)] transition-[top,left,width,height] duration-75"
          />
          <div
            style={{
              top: `${badgeTop}px`,
              left: `${badgeLeft}px`,
            }}
            className="fixed bg-[#0a0a0a] text-[#facc15] border-2 border-[#facc15] px-2.5 py-1 font-type text-[10px] font-bold uppercase tracking-wider shadow-[3px_3px_0_rgba(0,0,0,0.65)] max-w-[270px] truncate"
          >
            ⌖ Edit: {hovered.target.label}
          </div>
        </div>
      )}
    </>
  );
}
