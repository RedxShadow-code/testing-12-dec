import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../lib/sound';

interface PaperCursorLayerProps {
  active?: boolean;
}

const MAX_FLICKS = 14;

function setDocumentPaperCursorActive(isActive: boolean): void {
  if (typeof document === 'undefined') return;
  if (isActive) {
    document.documentElement.setAttribute('data-paper-cursor-active', 'true');
  } else {
    document.documentElement.removeAttribute('data-paper-cursor-active');
  }
}

export function PaperCursorLayer({ active = true }: PaperCursorLayerProps) {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const flickLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cursorEl = cursorRef.current;
    const flickLayer = flickLayerRef.current;
    if (!cursorEl || !flickLayer) return;

    const clearFlicks = () => {
      while (flickLayer.firstChild) {
        flickLayer.removeChild(flickLayer.firstChild);
      }
    };

    if (!active) {
      cursorEl.style.opacity = '0';
      setDocumentPaperCursorActive(false);
      clearFlicks();
      return;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointerQuery.matches) {
      cursorEl.style.opacity = '0';
      setDocumentPaperCursorActive(false);
      return;
    }

    let visible = false;
    let pressed = false;
    let interactiveHover = false;
    let px = -100;
    let py = -100;
    let lastPx = -100;
    let tiltDeg = 0;
    let rafId = 0;
    let lastClickAudio = 0;

    const paintCursor = () => {
      rafId = 0;
      if (!visible) {
        cursorEl.style.opacity = '0';
        return;
      }
      const scale = pressed ? 0.86 : interactiveHover ? 1.08 : 1;
      const pressRotate = pressed ? -10 : interactiveHover ? 4 : 0;
      cursorEl.style.opacity = '1';
      cursorEl.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${scale}) rotate(${(
        tiltDeg + pressRotate
      ).toFixed(1)}deg)`;
    };

    const schedulePaint = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(paintCursor);
      }
    };

    const spawnSteppedPaperFlicks = (cx: number, cy: number) => {
      if (reducedMotionQuery.matches) return;
      const colors = ['#fffefa', '#facc15', '#dc2626'];
      for (let i = 0; i < 3; i += 1) {
        while (flickLayer.childElementCount >= MAX_FLICKS && flickLayer.firstElementChild) {
          flickLayer.removeChild(flickLayer.firstElementChild);
        }
        const chip = document.createElement('span');
        const angle = -Math.PI * 0.8 + i * 0.72 + (Math.random() - 0.5) * 0.35;
        const dist = 18 + Math.random() * 14;
        const fx = Math.cos(angle) * dist;
        const fy = Math.sin(angle) * dist - 8;
        const fr = (i % 2 === 0 ? 1 : -1) * (35 + Math.round(Math.random() * 55));

        chip.className = 'anim-paper-flick fixed block pointer-events-none border border-[#0a0a0a]';
        chip.style.left = `${cx}px`;
        chip.style.top = `${cy}px`;
        chip.style.width = i === 1 ? '8px' : '6px';
        chip.style.height = i === 1 ? '6px' : '8px';
        chip.style.backgroundColor = colors[i % colors.length];
        chip.style.setProperty('--fx', `${fx.toFixed(1)}px`);
        chip.style.setProperty('--fy', `${fy.toFixed(1)}px`);
        chip.style.setProperty('--fr', `${fr}deg`);

        const cleanup = () => {
          if (chip.parentNode === flickLayer) {
            flickLayer.removeChild(chip);
          }
        };
        chip.addEventListener('animationend', cleanup, { once: true });
        window.setTimeout(cleanup, 650);
        flickLayer.appendChild(chip);
      }
    };

    const hideCursor = () => {
      visible = false;
      interactiveHover = false;
      setDocumentPaperCursorActive(false);
      schedulePaint();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        if (visible) hideCursor();
        return;
      }
      const target = e.target as Element | null;
      if (!target) {
        if (visible) hideCursor();
        return;
      }
      if (target.closest('[role="dialog"], input, textarea, select')) {
        if (visible) hideCursor();
        return;
      }
      const zoneEl = target.closest('[data-paper-cursor-zone]');
      if (!zoneEl) {
        if (visible) hideCursor();
        return;
      }

      px = e.clientX;
      py = e.clientY;
      const dx = lastPx < 0 ? 0 : px - lastPx;
      lastPx = px;
      tiltDeg = Math.max(-14, Math.min(14, dx * 0.45));
      interactiveHover = Boolean(
        target.closest('button, a, [role="button"], summary')
      );

      if (!visible) {
        visible = true;
        setDocumentPaperCursorActive(true);
      }
      schedulePaint();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !visible) return;
      pressed = true;
      schedulePaint();
      spawnSteppedPaperFlicks(e.clientX, e.clientY);

      const target = e.target as Element | null;
      const now = performance.now();
      if (
        now - lastClickAudio > 130 &&
        !target?.closest('button, a, input, textarea, select')
      ) {
        lastClickAudio = now;
        soundEngine.playPaperFoldClick();
      }
    };

    const onPointerUp = () => {
      if (!pressed) return;
      pressed = false;
      schedulePaint();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', hideCursor);
    window.addEventListener('blur', hideCursor);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', hideCursor);
      window.removeEventListener('blur', hideCursor);
      if (rafId) window.cancelAnimationFrame(rafId);
      setDocumentPaperCursorActive(false);
      clearFlicks();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[86] overflow-hidden"
    >
      <div ref={flickLayerRef} className="fixed inset-0 pointer-events-none" />

      {/* Hand-Folded Paper Ticket / Origami Pointer anchored cleanly at (0, 0) */}
      <div
        ref={cursorRef}
        style={{
          opacity: 0,
          left: 0,
          top: 0,
          transformOrigin: '0px 0px',
          willChange: 'transform, opacity',
          transition: 'opacity 120ms ease',
        }}
        className="fixed pointer-events-none select-none"
      >
        <svg
          width="30"
          height="30"
          viewBox="0 0 30 30"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{
            filter: 'drop-shadow(1.5px 2.5px 1.5px rgba(0,0,0,0.48))',
          }}
        >
          {/* Main folded cream paper wing */}
          <path
            d="M1.5 1.5L26 11.2L15.6 15.6L11.2 26L1.5 1.5Z"
            fill="#fffefa"
            stroke="#0a0a0a"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Shaded underside fold */}
          <path
            d="M1.5 1.5L15.6 15.6L11.2 26L1.5 1.5Z"
            fill="#ebe5d8"
            stroke="#0a0a0a"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Crimson crease & gold tipped origami nose */}
          <path
            d="M1.5 1.5L15.6 15.6"
            stroke="#dc2626"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <polygon
            points="1.5,1.5 7.4,3.8 3.8,7.4"
            fill="#facc15"
            stroke="#0a0a0a"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
