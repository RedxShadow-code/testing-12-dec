import React, { useEffect, useRef } from 'react';

interface QuillInkCursorLayerProps {
  /** Current fountain-pen ink color selected in the app */
  inkColor?: string;
  /** Disable cursor layer when a fullscreen scene or modal dialog is open */
  active?: boolean;
}

interface InkPoint {
  x: number;
  y: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_ACTIVE_INK_PATHS = 28;
const MIN_STEP_PX = 5;
const FLUSH_POINTS_COUNT = 5;
const FLUSH_TIMEOUT_MS = 48;

function resolveZoneStrokeColor(zone: string, inkColor: string): string {
  if (zone === 'desk') {
    // High-contrast warm gold/amber ink reads gracefully on both pure black desk and cream cards
    return 'rgba(250, 204, 21, 0.56)';
  }
  // On the Guestbook ruled-paper ledger, tint trace with the visitor's active ink color
  return inkColor || '#0a0a0a';
}

function setDocumentQuillActive(isActive: boolean): void {
  if (typeof document === 'undefined') return;
  if (isActive) {
    document.documentElement.setAttribute('data-quill-active', 'true');
  } else {
    document.documentElement.removeAttribute('data-quill-active');
  }
}

export function QuillInkCursorLayer({
  inkColor = '#0a0a0a',
  active = true,
}: QuillInkCursorLayerProps) {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const inkColorRef = useRef(inkColor);

  useEffect(() => {
    inkColorRef.current = inkColor;
  }, [inkColor]);

  useEffect(() => {
    const cursorEl = cursorRef.current;
    const svgEl = svgRef.current;
    if (!cursorEl || !svgEl) return;

    const clearInkPaths = () => {
      while (svgEl.firstChild) {
        svgEl.removeChild(svgEl.firstChild);
      }
    };

    if (!active) {
      cursorEl.style.opacity = '0';
      setDocumentQuillActive(false);
      clearInkPaths();
      return;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointerQuery.matches) {
      cursorEl.style.opacity = '0';
      setDocumentQuillActive(false);
      return;
    }

    let visible = false;
    let pressed = false;
    let currentZone: string | null = null;
    let pointerX = -100;
    let pointerY = -100;
    let rafId = 0;
    let flushTimer: number | null = null;
    let pendingPoints: InkPoint[] = [];
    let lastSample: InkPoint | null = null;
    let lastMoveTs = 0;

    const applyCursorTransform = () => {
      rafId = 0;
      if (!visible) {
        cursorEl.style.opacity = '0';
        return;
      }
      const pressScale = pressed ? 0.9 : 1;
      const pressTilt = pressed ? -8 : 0;
      cursorEl.style.opacity = '1';
      cursorEl.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0) scale(${pressScale}) rotate(${pressTilt}deg)`;
    };

    const scheduleCursorPaint = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyCursorTransform);
      }
    };

    const emitPathSegment = (points: InkPoint[], zone: string) => {
      if (points.length < 2 || reducedMotionQuery.matches) return;

      // Build smooth quadratic Bezier SVG path string with zero React state overhead
      let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      if (points.length === 2) {
        d += ` L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
      } else {
        for (let i = 1; i < points.length - 1; i += 1) {
          const midX = (points[i].x + points[i + 1].x) / 2;
          const midY = (points[i].y + points[i + 1].y) / 2;
          d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
        }
        const last = points[points.length - 1];
        d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
      }

      while (svgEl.childElementCount >= MAX_ACTIVE_INK_PATHS && svgEl.firstElementChild) {
        svgEl.removeChild(svgEl.firstElementChild);
      }

      const pathEl = document.createElementNS(SVG_NS, 'path');
      pathEl.setAttribute('d', d);
      pathEl.setAttribute('pathLength', '100');
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', resolveZoneStrokeColor(zone, inkColorRef.current));
      pathEl.setAttribute('stroke-width', zone === 'desk' ? '2.1' : '2.3');
      pathEl.setAttribute('stroke-linecap', 'round');
      pathEl.setAttribute('stroke-linejoin', 'round');
      pathEl.setAttribute('class', 'anim-quill-ink-trace');
      pathEl.style.pointerEvents = 'none';
      if (zone === 'guestbook') {
        pathEl.style.opacity = '0.45';
      }

      const cleanup = () => {
        if (pathEl.parentNode === svgEl) {
          svgEl.removeChild(pathEl);
        }
      };
      pathEl.addEventListener('animationend', cleanup, { once: true });
      window.setTimeout(cleanup, 1100);
      svgEl.appendChild(pathEl);
    };

    const flushPendingPoints = (keepTail = true) => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (!currentZone || pendingPoints.length < 2) {
        if (!keepTail) pendingPoints = [];
        return;
      }
      const tail = pendingPoints[pendingPoints.length - 1];
      emitPathSegment(pendingPoints, currentZone);
      pendingPoints = keepTail ? [tail] : [];
    };

    const hideCursor = () => {
      flushPendingPoints(false);
      visible = false;
      currentZone = null;
      lastSample = null;
      setDocumentQuillActive(false);
      scheduleCursorPaint();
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

      // Pause quill cursor over modals or native text inputs so typing/editing stays natural
      if (target.closest('[role="dialog"], input, textarea, select')) {
        if (visible) hideCursor();
        return;
      }

      const zoneEl = target.closest('[data-quill-zone]') as HTMLElement | null;
      const nextZone = zoneEl?.dataset.quillZone ?? null;
      if (!nextZone) {
        if (visible) hideCursor();
        return;
      }

      if (nextZone !== currentZone) {
        flushPendingPoints(false);
        currentZone = nextZone;
        lastSample = null;
      }

      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!visible) {
        visible = true;
        setDocumentQuillActive(true);
      }
      scheduleCursorPaint();

      const now = performance.now();
      const timeGap = now - lastMoveTs;
      lastMoveTs = now;

      if (!lastSample || timeGap > 240) {
        flushPendingPoints(false);
        lastSample = { x: pointerX, y: pointerY };
        pendingPoints = [lastSample];
        return;
      }

      const dist = Math.hypot(pointerX - lastSample.x, pointerY - lastSample.y);
      if (dist < MIN_STEP_PX) return;
      if (dist > 180) {
        flushPendingPoints(false);
        lastSample = { x: pointerX, y: pointerY };
        pendingPoints = [lastSample];
        return;
      }

      const sample = { x: pointerX, y: pointerY };
      lastSample = sample;
      pendingPoints.push(sample);

      if (pendingPoints.length >= FLUSH_POINTS_COUNT) {
        flushPendingPoints(true);
      } else if (flushTimer === null) {
        flushTimer = window.setTimeout(() => {
          flushPendingPoints(true);
        }, FLUSH_TIMEOUT_MS);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !visible) return;
      pressed = true;
      scheduleCursorPaint();
    };

    const onPointerUp = () => {
      if (!pressed) return;
      pressed = false;
      scheduleCursorPaint();
    };

    const onWindowScroll = () => {
      // Never block or smear ink segments during page scroll
      flushPendingPoints(false);
      lastSample = null;
    };

    const onDocumentLeave = () => {
      hideCursor();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    document.addEventListener('mouseleave', onDocumentLeave);
    window.addEventListener('blur', onDocumentLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', onWindowScroll);
      document.removeEventListener('mouseleave', onDocumentLeave);
      window.removeEventListener('blur', onDocumentLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      setDocumentQuillActive(false);
      clearInkPaths();
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      style={{ pointerEvents: 'none', touchAction: 'auto' }}
      className="fixed inset-0 pointer-events-none z-[85] overflow-hidden"
    >
      {/* Lightweight imperative SVG ink-trace layer */}
      <svg
        ref={svgRef}
        style={{ pointerEvents: 'none' }}
        className="w-full h-full block overflow-visible pointer-events-none"
      />

      {/* Custom Quill Cursor (tip anchored cleanly at top-left origin 0,0 -> clientX, clientY) */}
      <div
        ref={cursorRef}
        style={{
          opacity: 0,
          left: 0,
          top: 0,
          pointerEvents: 'none',
          transformOrigin: '0px 0px',
          willChange: 'transform, opacity',
          transition: 'opacity 140ms ease',
        }}
        className="fixed pointer-events-none select-none"
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{
            pointerEvents: 'none',
            transform: 'translate(-2.2px, -33.8px)',
            filter: 'drop-shadow(1px 2px 2px rgba(0, 0, 0, 0.52))',
          }}
        >
          {/* Feather plume body with crisp dark & cream contrast border */}
          <path
            d="M32.5 3.5C24.8 4.1 17.6 8.3 12.6 14.5C9.6 18.2 7.6 22.3 6.2 26.6L3.4 32.6L9.4 29.8C13.7 28.4 17.8 26.4 21.5 23.4C27.7 18.4 31.9 11.2 32.5 3.5Z"
            fill="#fffefa"
            stroke="#0a0a0a"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Warm gold inner feather vane highlight */}
          <path
            d="M29.4 6.6C24.3 7.7 19.3 10.9 15.3 15.6C12.8 18.5 11.1 21.8 9.8 25.1L14.2 24.4C17.4 22.7 20.5 20.5 23.1 17.8C26.4 14.5 28.5 10.7 29.4 6.6Z"
            fill="#fef08a"
            opacity="0.72"
          />
          {/* Quill shaft & delicate feather barbs */}
          <path
            d="M4.2 31.8C11.5 24.2 20.2 15.2 31.2 4.8"
            stroke="#0a0a0a"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M17.5 11.2L15.4 15.1M22.2 8.2L20.5 12.4M24.8 16.2L20.8 17.6M19.8 21.2L15.8 22.1"
            stroke="#991b1b"
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.75"
          />
          {/* Nib slit & tiny fresh ink bead tinted to current inkColor */}
          <path
            d="M2.2 33.8L5.2 27.6L8.4 30.8L2.2 33.8Z"
            fill="#facc15"
            stroke="#0a0a0a"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle
            cx="2.2"
            cy="33.8"
            r="1.9"
            fill={inkColor}
            stroke="#fffefa"
            strokeWidth="0.75"
          />
        </svg>
      </div>
    </div>
  );
}
