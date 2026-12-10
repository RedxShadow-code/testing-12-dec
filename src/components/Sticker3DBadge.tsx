import React, { useState } from 'react';
import { soundEngine } from '../lib/sound';

interface Sticker3DBadgeProps {
  children: React.ReactNode;
  label?: string;
  baseRotateDeg?: number;
  accentBg?: string;
  badgeText?: string;
  onClick?: () => void;
  className?: string;
  floatAnim?: boolean;
}

/**
 * Interactive 3D die-cut sticker badge with pointer-tracked tilt,
 * specular vinyl sheen, cast depth shadow, and spring pop on tap.
 */
export function Sticker3DBadge({
  children,
  label,
  baseRotateDeg = -4,
  accentBg = '#fffefa',
  badgeText,
  onClick,
  className = '',
  floatAnim = true,
}: Sticker3DBadgeProps) {
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 35,
  });
  const [popped, setPopped] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 24,
      ry: (nx - 0.5) * 26,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35 });
  };

  const handleTap = () => {
    soundEngine.playPaperTap();
    setPopped(true);
    window.setTimeout(() => setPopped(false), 320);
    onClick?.();
  };

  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      {...(onClick ? { type: 'button' as const, onClick: handleTap } : {})}
      aria-label={label}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        backgroundColor: accentBg,
        transform: `perspective(650px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotate(${baseRotateDeg}deg) scale(${
          popped ? 1.12 : tilt.rx !== 0 || tilt.ry !== 0 ? 1.05 : 1
        })`,
        transformStyle: 'preserve-3d',
        boxShadow: `${Math.round(-tilt.ry * 0.25 + 4)}px ${Math.round(
          tilt.rx * 0.25 + 5
        )}px 0 rgba(10, 10, 10, 0.85), 0 10px 18px rgba(0, 0, 0, 0.22)`,
        transition:
          tilt.rx === 0 && tilt.ry === 0
            ? 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.36s ease'
            : 'transform 0.08s linear, box-shadow 0.08s linear',
      }}
      className={`group relative inline-flex flex-col items-center justify-center border-2 border-[#0a0a0a] p-1.5 select-none ${
        onClick ? 'cursor-pointer' : ''
      } ${floatAnim ? 'anim-sticker-3d-bob' : ''} ${className}`}
    >
      {/* Tactile vinyl thickness bevel */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 border border-white/60"
      />
      {/* Specular light sweep on tilt */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50 mix-blend-overlay transition-opacity duration-200 group-hover:opacity-85"
        style={{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.92) 0%, rgba(250,204,21,0.18) 38%, transparent 70%)`,
        }}
      />
      <div
        className="relative z-10 flex items-center justify-center"
        style={{ transform: 'translateZ(8px)' }}
      >
        {children}
      </div>
      {badgeText && (
        <span
          style={{ transform: 'translateZ(10px)' }}
          className="relative z-10 mt-1 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider leading-none whitespace-nowrap"
        >
          {badgeText}
        </span>
      )}
    </Comp>
  );
}
