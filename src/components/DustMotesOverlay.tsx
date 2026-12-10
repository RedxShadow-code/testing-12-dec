import React, { useEffect, useRef } from 'react';

interface MoteSpec {
  id: number;
  leftPct: number;
  topPct: number;
  size: number;
  mx1: number;
  my1: number;
  mx2: number;
  my2: number;
  dur: number;
  del: number;
  opacity: number;
}

const MOTES: MoteSpec[] = Array.from({ length: 20 }, (_, i) => {
  const seed = (i + 1) * 37;
  return {
    id: i,
    leftPct: ((seed * 19) % 94) + 3,
    topPct: ((seed * 29) % 90) + 5,
    size: (i % 3) + 2.5,
    mx1: (i % 2 === 0 ? 1 : -1) * (16 + ((seed * 7) % 28)),
    my1: -(24 + ((seed * 11) % 34)),
    mx2: (i % 3 === 0 ? -1 : 1) * (12 + ((seed * 13) % 32)),
    my2: -(62 + ((seed * 5) % 48)),
    dur: 14 + (i % 5) * 3.2,
    del: -((i * 2.4) % 16),
    opacity: 0.28 + (i % 4) * 0.08,
  };
});

interface MotePhysics {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

const SCATTER_RADIUS = 148;
const MAX_OFFSET = 96;

export function DustMotesOverlay() {
  const wrapperRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const physicsRef = useRef<MotePhysics[]>(
    MOTES.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0 }))
  );
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) return;

    const step = () => {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const ptr = pointerRef.current;
      let needsAnotherFrame = ptr.active;

      for (let i = 0; i < MOTES.length; i++) {
        const m = MOTES[i];
        const p = physicsRef.current[i];
        const el = wrapperRefs.current[i];
        if (!p || !el) continue;

        if (ptr.active) {
          const baseX = (m.leftPct / 100) * vw;
          const baseY = (m.topPct / 100) * vh;
          const curX = baseX + p.ox;
          const curY = baseY + p.oy;
          const dx = curX - ptr.x;
          const dy = curY - ptr.y;
          const dist = Math.hypot(dx, dy);

          if (dist < SCATTER_RADIUS) {
            const strength = (1 - dist / SCATTER_RADIUS) * 2.35;
            const nx = dist > 0.5 ? dx / dist : Math.cos(i * 1.3);
            const ny = dist > 0.5 ? dy / dist : Math.sin(i * 1.3);
            // Slight perpendicular swirl gives the scatter a breezy, natural desk feel
            const swirl = (i % 2 === 0 ? 1 : -1) * 0.28 * strength;
            p.vx += nx * strength - ny * swirl;
            p.vy += ny * strength + nx * swirl;
          }
        }

        // Gentle spring return toward original sunlit path + viscous air damping
        p.vx += -p.ox * 0.026;
        p.vy += -p.oy * 0.026;
        p.vx *= 0.88;
        p.vy *= 0.88;

        p.ox = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, p.ox + p.vx));
        p.oy = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, p.oy + p.vy));

        if (
          Math.abs(p.ox) > 0.08 ||
          Math.abs(p.oy) > 0.08 ||
          Math.abs(p.vx) > 0.04 ||
          Math.abs(p.vy) > 0.04
        ) {
          el.style.transform = `translate3d(${p.ox.toFixed(1)}px, ${p.oy.toFixed(1)}px, 0)`;
          needsAnotherFrame = true;
        } else if (p.ox !== 0 || p.oy !== 0) {
          p.ox = 0;
          p.oy = 0;
          p.vx = 0;
          p.vy = 0;
          el.style.transform = '';
        }
      }

      if (needsAnotherFrame) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    const ensureLoop = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
      ensureLoop();
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
      ensureLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 overflow-hidden"
    >
      {MOTES.map((m, idx) => (
        <span
          key={m.id}
          ref={(el) => {
            wrapperRefs.current[idx] = el;
          }}
          style={{
            left: `${m.leftPct}%`,
            top: `${m.topPct}%`,
            willChange: 'transform',
          }}
          className="absolute"
        >
          <span
            className="anim-dust-mote block rounded-full"
            style={
              {
                width: `${m.size}px`,
                height: `${m.size}px`,
                backgroundColor: 'rgba(255, 245, 210, 0.85)',
                boxShadow: '0 0 4px rgba(180, 130, 60, 0.38)',
                '--mx1': `${m.mx1}px`,
                '--my1': `${m.my1}px`,
                '--mx2': `${m.mx2}px`,
                '--my2': `${m.my2}px`,
                '--mdur': `${m.dur}s`,
                '--mdel': `${m.del}s`,
                '--mote-op': m.opacity,
              } as React.CSSProperties
            }
          />
        </span>
      ))}
    </div>
  );
}
