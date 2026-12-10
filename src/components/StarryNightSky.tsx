import React, { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CONSTELLATIONS,
  COMPASS_CONSTELLATIONS,
  CONSTELLATIONS_UPDATED_EVENT,
  CONSTELLATION_SHINE_EVENT,
  CONSTELLATION_STORAGE_KEY,
  formatCompassCycleNote,
  formatConstellationUnlockLabel,
  isConstellationAvailable,
  loadConnectedStarIds,
  loadDiscoveryTimestamps,
  recordDiscoveryTimestamp,
  saveConnectedStarIds,
  triggerConstellationShine,
  type CompassConstellationNode,
  type ConstellationDef,
} from '../lib/constellations';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  formatCountdownUnit,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import type { ShootingStarTrigger } from './StarrySky3DCanvas';

const StarrySky3DCanvas = lazy(() =>
  import('./StarrySky3DCanvas').then((m) => ({
    default: m.StarrySky3DCanvas,
  }))
);

interface DeepStar {
  id: number;
  leftPct: number;
  topPct: number;
  size: number;
  dur: number;
  del: number;
  tint: string;
}

interface NebulaPatch {
  id: number;
  leftPct: number;
  topPct: number;
  widthPx: number;
  heightPx: number;
  rotationDeg: number;
  gradient: string;
  dur: number;
  del: number;
}

interface TrailParticle {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  rot: number;
  size: number;
  isCross: boolean;
  kind: 'move' | 'click-burst';
  tint: string;
  pointsCount: 4 | 5;
}

const STAR_TRAIL_TINTS = ['#fef08a', '#facc15', '#fffefa', '#fde047'] as const;

const DEEP_STARS: DeepStar[] = Array.from({ length: 62 }, (_, i) => {
  const s = (i + 1) * 47;
  return {
    id: i,
    leftPct: ((s * 19) % 97) + 1.5,
    topPct: ((s * 29) % 97) + 1.5,
    size: i % 6 === 0 ? 1.9 : 1.1,
    dur: 4.0 + (i % 6) * 1.15,
    del: -((i * 1.43) % 7),
    tint: i % 4 === 0 ? '#e4e4e7' : i % 7 === 0 ? '#d4d4d8' : '#ffffff',
  };
});

const MID_STARS: DeepStar[] = Array.from({ length: 42 }, (_, i) => {
  const s = (i + 1) * 61;
  return {
    id: i,
    leftPct: ((s * 23) % 96) + 2,
    topPct: ((s * 37) % 96) + 2,
    size: i % 5 === 0 ? 2.4 : 1.5,
    dur: 3.2 + (i % 5) * 0.95,
    del: -((i * 1.17) % 6),
    tint: i % 3 === 0 ? '#f4f4f5' : '#ffffff',
  };
});

// Generate a small number of random, localized celestial nebula glow patches
// kept strictly neutral silver-pearl over pure #000000 dark black (no yellow/blue wash)
function generateRandomNebulaPatches(): NebulaPatch[] {
  const zones = [
    { xMin: 8, xMax: 24, yMin: 10, yMax: 24 },
    { xMin: 74, xMax: 92, yMin: 28, yMax: 44 },
    { xMin: 10, xMax: 28, yMin: 52, yMax: 68 },
    { xMin: 72, xMax: 90, yMin: 74, yMax: 90 },
  ];
  const gradients = [
    'radial-gradient(ellipse at 46% 48%, color-mix(in srgb, var(--nebula-color, #ffffff) 11%, transparent) 0%, color-mix(in srgb, var(--nebula-color, #ffffff) 3.5%, transparent) 46%, transparent 74%)',
    'radial-gradient(ellipse at 54% 44%, color-mix(in srgb, var(--nebula-color, #ffffff) 9.5%, transparent) 0%, color-mix(in srgb, var(--nebula-color, #ffffff) 3%, transparent) 48%, transparent 74%)',
    'radial-gradient(ellipse at 48% 54%, color-mix(in srgb, var(--nebula-color, #ffffff) 10.5%, transparent) 0%, color-mix(in srgb, var(--nebula-color, #ffffff) 3.2%, transparent) 48%, transparent 74%)',
    'radial-gradient(ellipse at 52% 48%, color-mix(in srgb, var(--nebula-color, #ffffff) 8.5%, transparent) 0%, color-mix(in srgb, var(--nebula-color, #ffffff) 2.8%, transparent) 46%, transparent 74%)',
  ];

  return zones.map((zone, idx) => {
    const w = 135 + Math.round(Math.random() * 85);
    const h = 95 + Math.round(Math.random() * 65);
    return {
      id: idx + 1,
      leftPct: zone.xMin + Math.random() * (zone.xMax - zone.xMin),
      topPct: zone.yMin + Math.random() * (zone.yMax - zone.yMin),
      widthPx: w,
      heightPx: h,
      rotationDeg: Math.round((Math.random() - 0.5) * 56),
      gradient: gradients[idx % gradients.length],
      dur: 11 + Math.round(Math.random() * 8),
      del: -(Math.random() * 10),
    };
  });
}

function isBlockingForeground(target: HTMLElement | null): boolean {
  if (!target) return false;
  return Boolean(
    target.closest(
      '.paper-card, .paper-card-strong, button, a, input, textarea, select, canvas, label, [role="dialog"], [role="button"], [data-coffee-stain-spot]'
    )
  );
}

const SKY_STITCHES_STORAGE_KEY = 'tfy_sky_stitches_v1';

function loadSkyStitches(): string[] {
  try {
    const raw = window.localStorage.getItem(SKY_STITCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveSkyStitches(edges: string[]): void {
  try {
    window.localStorage.setItem(SKY_STITCHES_STORAGE_KEY, JSON.stringify(edges));
  } catch {
    // ignore storage errors
  }
}

function makeStitchKey(a: string, b: string): string {
  return a < b ? `${a}--${b}` : `${b}--${a}`;
}

function constellationCentroid(c: ConstellationDef): { x: number; y: number } {
  const n = Math.max(1, c.stars.length);
  return {
    x: c.stars.reduce((acc, s) => acc + s.xPct, 0) / n,
    y: c.stars.reduce((acc, s) => acc + s.yPct, 0) / n,
  };
}

function buildHandDrawnStitchArc(
  ax: number,
  ay: number,
  bx: number,
  by: number
): { d: string; mx: number; my: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / dist;
  const ny = dx / dist;
  const curveAmp = Math.min(9, Math.max(3.2, dist * 0.14));
  const cx = (ax + bx) / 2 + nx * curveAmp;
  const cy = (ay + by) / 2 + ny * curveAmp;
  const mx = 0.25 * ax + 0.5 * cx + 0.25 * bx;
  const my = 0.25 * ay + 0.5 * cy + 0.25 * by;
  return {
    d: `M ${ax.toFixed(2)} ${ay.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(
      2
    )} ${bx.toFixed(2)} ${by.toFixed(2)}`,
    mx,
    my,
  };
}

export function StarryNightSky({
  active = true,
  hasBottomBar = false,
  unlockedDays = [],
  countdownComplete = false,
  daysLeft = 12,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  hostUnlockAll = false,
}: {
  active?: boolean;
  hasBottomBar?: boolean;
  unlockedDays?: number[];
  countdownComplete?: boolean;
  daysLeft?: number;
  countdownMode?: CountdownMode;
  hostUnlockAll?: boolean;
}) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const shortPrefix = formatCheckpointShortPrefix(countdownMode);
  const [scrollPct, setScrollPct] = useState(0);
  const [connectedStars, setConnectedStars] = useState<string[]>(() =>
    loadConnectedStarIds()
  );
  const [hoveredStarId, setHoveredStarId] = useState<string | null>(null);
  const [justDiscovered, setJustDiscovered] = useState<ConstellationDef | null>(
    null
  );
  const [lockedStarNotice, setLockedStarNotice] = useState<ConstellationDef | null>(
    null
  );
  const [trailParticles, setTrailParticles] = useState<TrailParticle[]>([]);
  const [shiningConstellationId, setShiningConstellationId] = useState<
    string | null
  >(null);
  const [skyViewOpen, setSkyViewOpen] = useState(false);
  const [selectedSkyConstellationId, setSelectedSkyConstellationId] = useState<
    string | null
  >(null);
  const [hoveredSkyConstellationId, setHoveredSkyConstellationId] = useState<
    string | null
  >(null);
  const [proxStarIds, setProxStarIds] = useState<string[]>([]);
  const [hoveredMidStarId, setHoveredMidStarId] = useState<number | null>(null);
  const [proxMidStarIds, setProxMidStarIds] = useState<number[]>([]);
  const [miniMapOpen, setMiniMapOpen] = useState(false);
  const [miniMapInspectedId, setMiniMapInspectedId] = useState<string | null>(
    null
  );
  const [compassOpen, setCompassOpen] = useState(false);
  const [selectedCompassId, setSelectedCompassId] = useState<string>(
    COMPASS_CONSTELLATIONS[0]?.id ?? 'nav-1'
  );
  const [stitchedEdges, setStitchedEdges] = useState<string[]>(() =>
    loadSkyStitches()
  );
  const [stitchDrag, setStitchDrag] = useState<{
    fromId: string;
    curXPct: number;
    curYPct: number;
  } | null>(null);
  const [zodiacBannerOpen, setZodiacBannerOpen] = useState(false);
  const [webglSkyActive, setWebglSkyActive] = useState(true);
  const [mountWebglSky, setMountWebglSky] = useState(false);

  useEffect(() => {
    if (!active || !webglSkyActive || mountWebglSky) return;
    const isCoarseMobile =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.innerWidth < 768;
    if (isCoarseMobile) return;

    let cancelled = false;
    const enable = () => {
      if (!cancelled) setMountWebglSky(true);
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const timer = window.setTimeout(() => {
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(enable, { timeout: 1200 });
      } else {
        enable();
      }
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, webglSkyActive, mountWebglSky]);
  const [shootingStarTrigger, setShootingStarTrigger] =
    useState<ShootingStarTrigger | null>(null);
  const [shootingStreaks, setShootingStreaks] = useState<
    Array<{
      id: number;
      x: number;
      y: number;
      dx: number;
      dy: number;
      rotDeg: number;
      lenPx: number;
    }>
  >([]);
  const compassUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const nebulaPatches = useMemo(() => generateRandomNebulaPatches(), []);
  const shootingStarSeqRef = useRef(0);
  const triggerShootingStarAtRef = useRef<
    ((clientX: number, clientY: number) => void) | null
  >(null);

  const launchShootingStar = (clientX: number, clientY: number) => {
    const seq = ++shootingStarSeqRef.current;
    const xNorm = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const yNorm = -(clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    setShootingStarTrigger({ xNorm, yNorm, seq });

    const dirSign = xNorm > 0.2 ? -1 : 1;
    const dx = dirSign * (190 + Math.round(Math.random() * 140));
    const dy = 85 + Math.round(Math.random() * 75);
    const rotDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    const streak = {
      id: seq,
      x: clientX,
      y: clientY,
      dx,
      dy,
      rotDeg,
      lenPx: 92 + Math.round(Math.random() * 44),
    };
    setShootingStreaks((prev) => [...prev.slice(-6), streak]);
    window.setTimeout(() => {
      setShootingStreaks((prev) => prev.filter((item) => item.id !== seq));
    }, 1100);
  };
  triggerShootingStarAtRef.current = launchShootingStar;

  const scrollPctRef = useRef<number>(0);
  const skyLayerRef = useRef<HTMLDivElement | null>(null);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const starElsRef = useRef<Record<string, HTMLSpanElement | null>>({});
  const midStarElsRef = useRef<Record<number, HTMLSpanElement | null>>({});
  const lockedStarElsRef = useRef<Record<string, HTMLSpanElement | null>>({});
  const connectedStarsRef = useRef<string[]>(connectedStars);
  connectedStarsRef.current = connectedStars;
  const countdownCompleteRef = useRef(countdownComplete);
  countdownCompleteRef.current = countdownComplete;
  const daysLeftRef = useRef(daysLeft);
  daysLeftRef.current = daysLeft;
  const hostUnlockAllRef = useRef(hostUnlockAll);
  hostUnlockAllRef.current = hostUnlockAll;
  const stitchedEdgesRef = useRef<string[]>(stitchedEdges);
  stitchedEdgesRef.current = stitchedEdges;
  const stitchDragRef = useRef<{
    fromId: string;
    curXPct: number;
    curYPct: number;
  } | null>(stitchDrag);
  stitchDragRef.current = stitchDrag;
  const lastTrailAtRef = useRef(0);
  const lastTrailPosRef = useRef<{ x: number; y: number }>({ x: -999, y: -999 });
  const trailSeqRef = useRef(0);
  const bannerTimerRef = useRef<number | null>(null);
  const lockedBannerTimerRef = useRef<number | null>(null);
  const shineTimerRef = useRef<number | null>(null);
  const zodiacBannerTimerRef = useRef<number | null>(null);

  // Sync constellation resets or updates triggered from ConstellationJournal
  useEffect(() => {
    const syncFromEvent = (e: Event) => {
      const custom = e as CustomEvent<string[]>;
      const next = Array.isArray(custom.detail)
        ? custom.detail
        : loadConnectedStarIds();
      setConnectedStars(next);
      if (next.length === 0) setJustDiscovered(null);
    };
    const syncFromStorage = (e: StorageEvent) => {
      if (e.key === CONSTELLATION_STORAGE_KEY) {
        const next = loadConnectedStarIds();
        setConnectedStars(next);
        if (next.length === 0) setJustDiscovered(null);
      }
    };
    window.addEventListener(CONSTELLATIONS_UPDATED_EVENT, syncFromEvent);
    window.addEventListener('storage', syncFromStorage);

    const handleShineEvent = (e: Event) => {
      const detail = (
        e as CustomEvent<{ constellationId: string | null; until: number }>
      ).detail;
      if (shineTimerRef.current !== null) {
        window.clearTimeout(shineTimerRef.current);
        shineTimerRef.current = null;
      }
      const nextId = detail?.constellationId ?? null;
      setShiningConstellationId(nextId);
      if (nextId) {
        shineTimerRef.current = window.setTimeout(() => {
          setShiningConstellationId((cur) => (cur === nextId ? null : cur));
          shineTimerRef.current = null;
        }, 5000);
      }
    };
    window.addEventListener(CONSTELLATION_SHINE_EVENT, handleShineEvent);

    return () => {
      window.removeEventListener(CONSTELLATIONS_UPDATED_EVENT, syncFromEvent);
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener(CONSTELLATION_SHINE_EVENT, handleShineEvent);
      if (shineTimerRef.current !== null) {
        window.clearTimeout(shineTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!skyViewOpen && !compassOpen && !miniMapOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSkyViewOpen(false);
        setCompassOpen(false);
        setMiniMapOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (
        miniMapOpen &&
        hudRef.current &&
        !hudRef.current.contains(e.target as Node)
      ) {
        setMiniMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    if (miniMapOpen) {
      window.addEventListener('pointerdown', onPointerDown);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [skyViewOpen, compassOpen, miniMapOpen]);

  // Smooth scroll progress for multi-layer sky movement & horizon transition
  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const nextPct = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      scrollPctRef.current = nextPct;
      setScrollPct(nextPct);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncScroll);
    };
    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  // Interactive cursor star trail + constellation star hit-testing over the sky
  useEffect(() => {
    if (!active) return;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const findNearestConstellationStar = (
      clientX: number,
      clientY: number,
      radiusPx: number
    ): string | null => {
      let bestId: string | null = null;
      let bestDist = radiusPx;
      for (const [id, el] of Object.entries(starElsRef.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          rect.bottom < -36 ||
          rect.top > window.innerHeight + 36 ||
          rect.right < -36 ||
          rect.left > window.innerWidth + 36
        ) {
          continue;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const d = Math.hypot(clientX - cx, clientY - cy);
        if (d <= bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
      return bestId;
    };

    const findProximityStars = (
      clientX: number,
      clientY: number,
      radiusPx = 140
    ): string[] => {
      const hits: string[] = [];
      for (const [id, el] of Object.entries(starElsRef.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          rect.bottom < -60 ||
          rect.top > window.innerHeight + 60 ||
          rect.right < -60 ||
          rect.left > window.innerWidth + 60
        ) {
          continue;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        if (Math.hypot(clientX - cx, clientY - cy) <= radiusPx) {
          hits.push(id);
        }
      }
      return hits;
    };

    const findNearestMidStars = (
      clientX: number,
      clientY: number,
      hoverRadiusPx = 46,
      meshRadiusPx = 185
    ): { hoveredId: number | null; neighborIds: number[] } => {
      let bestId: number | null = null;
      let bestDist = hoverRadiusPx;
      const nearby: Array<{ id: number; dist: number }> = [];
      for (const [idStr, el] of Object.entries(midStarElsRef.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          rect.bottom < -50 ||
          rect.top > window.innerHeight + 50 ||
          rect.right < -50 ||
          rect.left > window.innerWidth + 50
        ) {
          continue;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const d = Math.hypot(clientX - cx, clientY - cy);
        const numId = Number(idStr);
        if (d <= bestDist) {
          bestDist = d;
          bestId = numId;
        }
        if (d <= meshRadiusPx) {
          nearby.push({ id: numId, dist: d });
        }
      }
      nearby.sort((a, b) => a.dist - b.dist);
      return {
        hoveredId: bestId,
        neighborIds: nearby.slice(0, 6).map((x) => x.id),
      };
    };

    const toSkyLayerPct = (clientX: number, clientY: number) => {
      const layer = skyLayerRef.current;
      if (!layer) return { xPct: 50, yPct: 50 };
      const rect = layer.getBoundingClientRect();
      const xPct = Math.max(
        0,
        Math.min(100, ((clientX - rect.left) / Math.max(1, rect.width)) * 100)
      );
      const yPct = Math.max(
        0,
        Math.min(100, ((clientY - rect.top) / Math.max(1, rect.height)) * 100)
      );
      return { xPct, yPct };
    };

    const findDiscoveredConstellationNear = (
      clientX: number,
      clientY: number,
      radiusPx = 46
    ): string | null => {
      const set = new Set(connectedStarsRef.current);
      const discovered = CONSTELLATIONS.filter(
        (c) =>
          (hostUnlockAllRef.current ||
            isConstellationAvailable(c, daysLeftRef.current)) &&
          c.stars.every((s) => set.has(s.id))
      );
      for (const c of discovered) {
        let sumX = 0;
        let sumY = 0;
        let visibleCount = 0;
        for (const s of c.stars) {
          const el = starElsRef.current[s.id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          sumX += cx;
          sumY += cy;
          visibleCount++;
          if (Math.hypot(clientX - cx, clientY - cy) <= radiusPx) {
            return c.id;
          }
        }
        if (visibleCount > 0) {
          const avgX = sumX / visibleCount;
          const avgY = sumY / visibleCount;
          if (Math.hypot(clientX - avgX, clientY - avgY) <= radiusPx) {
            return c.id;
          }
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!countdownCompleteRef.current) return;
      const target = e.target as HTMLElement | null;
      if (isBlockingForeground(target)) return;

      const startId = findDiscoveredConstellationNear(e.clientX, e.clientY, 50);
      if (!startId) return;

      const set = new Set(connectedStarsRef.current);
      const discoveredCount = CONSTELLATIONS.filter(
        (c) =>
          (hostUnlockAllRef.current ||
            isConstellationAvailable(c, daysLeftRef.current)) &&
          c.stars.every((s) => set.has(s.id))
      ).length;
      if (discoveredCount < 2) return;

      const pt = toSkyLayerPct(e.clientX, e.clientY);
      const nextDrag = { fromId: startId, curXPct: pt.xPct, curYPct: pt.yPct };
      stitchDragRef.current = nextDrag;
      setStitchDrag(nextDrag);
      soundEngine.playStarNote(1);
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const blocked = isBlockingForeground(target);

      // Handle active Sky-Stitch cursor dragging between discovered constellations
      if (stitchDragRef.current) {
        const pt = toSkyLayerPct(e.clientX, e.clientY);
        const curDrag = stitchDragRef.current;
        const hitId = findDiscoveredConstellationNear(e.clientX, e.clientY, 54);
        let nextFromId = curDrag.fromId;

        if (hitId && hitId !== curDrag.fromId) {
          const edgeKey = makeStitchKey(curDrag.fromId, hitId);
          if (!stitchedEdgesRef.current.includes(edgeKey)) {
            const nextEdges = [...stitchedEdgesRef.current, edgeKey];
            stitchedEdgesRef.current = nextEdges;
            setStitchedEdges(nextEdges);
            saveSkyStitches(nextEdges);
            soundEngine.playStarNote(3);

            if (nextEdges.length === 3) {
              soundEngine.playCelestialChime();
              setZodiacBannerOpen(true);
              if (zodiacBannerTimerRef.current !== null) {
                window.clearTimeout(zodiacBannerTimerRef.current);
              }
              zodiacBannerTimerRef.current = window.setTimeout(() => {
                setZodiacBannerOpen(false);
              }, 5500);
            }
          }
          nextFromId = hitId;
        }

        const updated = { fromId: nextFromId, curXPct: pt.xPct, curYPct: pt.yPct };
        stitchDragRef.current = updated;
        setStitchDrag(updated);
      }

      // 1. Check constellation & sky star hover + proximity guide stars when pointer is over the sky
      if (!blocked) {
        const nearId = findNearestConstellationStar(e.clientX, e.clientY, 44);
        const nearby = findProximityStars(e.clientX, e.clientY, 155);
        const midHover = findNearestMidStars(e.clientX, e.clientY, 46, 185);
        setHoveredStarId((prev) => (prev === nearId ? prev : nearId));
        setProxStarIds((prev) =>
          prev.length === nearby.length && prev.every((id, i) => id === nearby[i])
            ? prev
            : nearby
        );
        setHoveredMidStarId((prev) =>
          prev === midHover.hoveredId ? prev : midHover.hoveredId
        );
        setProxMidStarIds((prev) =>
          prev.length === midHover.neighborIds.length &&
          prev.every((id, i) => id === midHover.neighborIds[i])
            ? prev
            : midHover.neighborIds
        );
        document.body.style.cursor = stitchDragRef.current
          ? 'crosshair'
          : nearId
          ? 'pointer'
          : '';
      } else {
        setHoveredStarId((prev) => (prev !== null ? null : prev));
        setProxStarIds((prev) => (prev.length > 0 ? [] : prev));
        setHoveredMidStarId((prev) => (prev !== null ? null : prev));
        setProxMidStarIds((prev) => (prev.length > 0 ? [] : prev));
        if (
          document.body.style.cursor === 'pointer' ||
          document.body.style.cursor === 'crosshair'
        ) {
          document.body.style.cursor = '';
        }
      }

      // 2. Spawn subtle twinkling golden star-trail particles over open starry sky
      if (blocked || reducedMotion || e.pointerType === 'touch') return;
      const now = performance.now();
      const distMoved = Math.hypot(
        e.clientX - lastTrailPosRef.current.x,
        e.clientY - lastTrailPosRef.current.y
      );
      if (now - lastTrailAtRef.current < 32 || distMoved < 14) return;
      lastTrailAtRef.current = now;
      lastTrailPosRef.current = { x: e.clientX, y: e.clientY };

      const id = ++trailSeqRef.current;
      const particle: TrailParticle = {
        id,
        x: e.clientX + (Math.random() - 0.5) * 6,
        y: e.clientY + (Math.random() - 0.5) * 6,
        tx: (Math.random() - 0.5) * 18,
        ty: -10 - Math.random() * 14,
        rot: Math.round((Math.random() - 0.5) * 80),
        size: id % 4 === 0 ? 9 : 6,
        isCross: id % 5 === 0,
        kind: 'move',
        tint: id % 3 === 0 ? '#fef08a' : '#facc15',
        pointsCount: id % 5 === 0 ? 5 : 4,
      };
      setTrailParticles((prev) => [...prev.slice(-26), particle]);
      window.setTimeout(() => {
        setTrailParticles((prev) => prev.filter((p) => p.id !== id));
      }, 860);
    };

    const onPointerUp = () => {
      if (stitchDragRef.current) {
        stitchDragRef.current = null;
        setStitchDrag(null);
        if (document.body.style.cursor === 'crosshair') {
          document.body.style.cursor = '';
        }
      }
    };

    const findNearestLockedStar = (
      clientX: number,
      clientY: number,
      radiusPx: number
    ): string | null => {
      let bestId: string | null = null;
      let bestDist = radiusPx;
      for (const [id, el] of Object.entries(lockedStarElsRef.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          rect.bottom < -36 ||
          rect.top > window.innerHeight + 36 ||
          rect.right < -36 ||
          rect.left > window.innerWidth + 36
        ) {
          continue;
        }
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const d = Math.hypot(clientX - cx, clientY - cy);
        if (d <= bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
      return bestId;
    };

    const emitClickStarBurst = (clientX: number, clientY: number) => {
      if (reducedMotion) return;
      const count = 10;
      const batch: TrailParticle[] = [];
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const id = ++trailSeqRef.current;
        const isTrailingSpark = i >= 7;
        const angle =
          baseAngle +
          (i / Math.max(1, isTrailingSpark ? 3 : 7)) * Math.PI * 2 +
          (Math.random() - 0.5) * 0.35;
        const distance = isTrailingSpark
          ? 18 + Math.random() * 18
          : 42 + Math.random() * 44;
        batch.push({
          id,
          x: clientX + (Math.random() - 0.5) * 6,
          y: clientY + (Math.random() - 0.5) * 6,
          tx: Math.round(Math.cos(angle) * distance),
          ty: Math.round(Math.sin(angle) * distance),
          rot: Math.round((Math.random() > 0.5 ? 1 : -1) * (45 + Math.random() * 90)),
          size: isTrailingSpark ? 7 + Math.round(Math.random() * 3) : 11 + Math.round(Math.random() * 6),
          isCross: i % 2 === 0,
          kind: 'click-burst',
          tint: STAR_TRAIL_TINTS[i % STAR_TRAIL_TINTS.length],
          pointsCount: i % 3 === 0 ? 5 : 4,
        });
      }
      const batchIds = new Set(batch.map((b) => b.id));
      setTrailParticles((prev) => [...prev.slice(-38), ...batch]);
      window.setTimeout(() => {
        setTrailParticles((prev) => prev.filter((p) => !batchIds.has(p.id)));
      }, 980);
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (isBlockingForeground(target)) return;

      emitClickStarBurst(e.clientX, e.clientY);
      triggerShootingStarAtRef.current?.(e.clientX, e.clientY);

      const starId = findNearestConstellationStar(e.clientX, e.clientY, 46);
      if (!starId) {
        const lockedId = findNearestLockedStar(e.clientX, e.clientY, 36);
        if (lockedId) {
          const lockedGroup = CONSTELLATIONS.find((c) =>
            c.stars.some((s) => s.id === lockedId)
          );
          if (
            lockedGroup &&
            !hostUnlockAllRef.current &&
            !isConstellationAvailable(lockedGroup, daysLeftRef.current)
          ) {
            soundEngine.playLockRattle();
            setLockedStarNotice(lockedGroup);
            if (lockedBannerTimerRef.current !== null) {
              window.clearTimeout(lockedBannerTimerRef.current);
            }
            lockedBannerTimerRef.current = window.setTimeout(() => {
              setLockedStarNotice((cur) =>
                cur?.id === lockedGroup.id ? null : cur
              );
            }, 3400);
          }
        }
        return;
      }

      const group = CONSTELLATIONS.find((c) =>
        c.stars.some((s) => s.id === starId)
      );
      if (
        group &&
        !hostUnlockAllRef.current &&
        !isConstellationAvailable(group, daysLeftRef.current)
      ) {
        soundEngine.playLockRattle();
        return;
      }

      const prev = connectedStarsRef.current;
      if (prev.includes(starId)) {
        soundEngine.playStarNote(2);
        return;
      }

      const next = [...prev, starId];
      connectedStarsRef.current = next;
      setConnectedStars(next);

      if (group) {
        const groupConnected = group.stars.filter((s) =>
          next.includes(s.id)
        ).length;
        if (groupConnected === group.stars.length) {
          recordDiscoveryTimestamp(group.id, Date.now());
          soundEngine.playCelestialChime();
          setJustDiscovered(group);
          if (bannerTimerRef.current !== null) {
            window.clearTimeout(bannerTimerRef.current);
          }
          bannerTimerRef.current = window.setTimeout(() => {
            setJustDiscovered((cur) => (cur?.id === group.id ? null : cur));
          }, 5200);
        } else {
          soundEngine.playStarNote(groupConnected - 1);
        }
      }
      saveConnectedStarIds(next);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('click', onClick);
    return () => {
      document.body.style.cursor = '';
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('click', onClick);
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (lockedBannerTimerRef.current !== null) {
        window.clearTimeout(lockedBannerTimerRef.current);
      }
      if (zodiacBannerTimerRef.current !== null) {
        window.clearTimeout(zodiacBannerTimerRef.current);
      }
    };
  }, [active]);

  const availableConstellations = useMemo(
    () =>
      CONSTELLATIONS.filter(
        (c) => hostUnlockAll || isConstellationAvailable(c, daysLeft)
      ),
    [daysLeft, hostUnlockAll]
  );

  const discoveredConstellations = useMemo(() => {
    const set = new Set(connectedStars);
    return availableConstellations.filter((c) =>
      c.stars.every((s) => set.has(s.id))
    );
  }, [connectedStars, availableConstellations]);

  const discoveredIdsSet = useMemo(
    () => new Set(discoveredConstellations.map((c) => c.id)),
    [discoveredConstellations]
  );

  const validStitchedEdges = useMemo(() => {
    if (!countdownComplete) return [];
    return stitchedEdges.filter((key) => {
      const [a, b] = key.split('--');
      return discoveredIdsSet.has(a) && discoveredIdsSet.has(b);
    });
  }, [countdownComplete, stitchedEdges, discoveredIdsSet]);

  const zodiacRevealed =
    countdownComplete &&
    discoveredConstellations.length >= 3 &&
    validStitchedEdges.length >= 3;

  const unlockedDaysSet = useMemo(() => new Set(unlockedDays), [unlockedDays]);

  const compassNodes = useMemo(() => {
    const discoveredIds = new Set(discoveredConstellations.map((c) => c.id));
    return COMPASS_CONSTELLATIONS.map((node) => {
      const completed = node.skyConstellationId
        ? discoveredIds.has(node.skyConstellationId)
        : node.roadDay !== undefined
        ? unlockedDaysSet.has(node.roadDay)
        : false;
      const rad = (node.bearingDeg * Math.PI) / 180;
      const x = Math.sin(rad) * node.ringRadius;
      const y = -Math.cos(rad) * node.ringRadius;
      return {
        node,
        completed,
        x,
        y,
      };
    });
  }, [discoveredConstellations, unlockedDaysSet]);

  const navigatedCompassCount = useMemo(
    () => compassNodes.filter((item) => item.completed).length,
    [compassNodes]
  );

  const selectedCompassEntry = useMemo(
    () =>
      compassNodes.find((item) => item.node.id === selectedCompassId) ??
      compassNodes[0],
    [compassNodes, selectedCompassId]
  );

  const jumpToConstellationInSky = (c: ConstellationDef) => {
    if (!hostUnlockAll && !isConstellationAvailable(c, daysLeft)) {
      soundEngine.playLockRattle();
      setLockedStarNotice(c);
      if (lockedBannerTimerRef.current !== null) {
        window.clearTimeout(lockedBannerTimerRef.current);
      }
      lockedBannerTimerRef.current = window.setTimeout(() => {
        setLockedStarNotice((cur) => (cur?.id === c.id ? null : cur));
      }, 3400);
      return;
    }
    const avgYPct =
      c.stars.reduce((acc, s) => acc + s.yPct, 0) / c.stars.length;
    const targetScrollPct = Math.max(
      0,
      Math.min(1, (avgYPct * 1.92 - 45) / 86)
    );
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    soundEngine.playCelestialChime();
    setSelectedSkyConstellationId(c.id);
    setSkyViewOpen(false);
    setCompassOpen(false);
    triggerConstellationShine(c.id);
    window.setTimeout(() => {
      window.scrollTo({
        top: Math.round(targetScrollPct * maxScroll),
        behavior: 'smooth',
      });
    }, 60);
  };

  const navigateFromCompassNode = (node: CompassConstellationNode) => {
    if (node.skyConstellationId) {
      const target = CONSTELLATIONS.find((c) => c.id === node.skyConstellationId);
      if (target) {
        jumpToConstellationInSky(target);
        return;
      }
    }
    if (node.roadDay !== undefined) {
      soundEngine.playCelestialChime();
      setCompassOpen(false);
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(
          `[data-day="${node.roadDay}"]`
        );
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
    }
  };

  if (!active) return null;

  const connectedSet = new Set(connectedStars);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#000000]"
      >
        {webglSkyActive && mountWebglSky ? (
          <Suspense fallback={null}>
            <StarrySky3DCanvas
              scrollPctRef={scrollPctRef}
              unlockedDays={unlockedDays}
              daysLeft={daysLeft}
              hostUnlockAll={hostUnlockAll}
              shootingStarTrigger={shootingStarTrigger}
              onUnavailable={() => setWebglSkyActive(false)}
            />
          </Suspense>
        ) : (
          <>
            {/* Fallback Depth 1: Distant Deep Starfield (when reduced motion or WebGL unavailable) */}
            <div
              className="absolute inset-x-0 top-0 h-[120vh] will-change-transform"
              style={{
                transform: `translate3d(0, ${(-scrollPct * 16).toFixed(2)}vh, 0)`,
              }}
            >
              {DEEP_STARS.map((star) => (
                <span
                  key={star.id}
                  className="anim-star-twinkle absolute rounded-full"
                  style={
                    {
                      left: `${star.leftPct}%`,
                      top: `${star.topPct}%`,
                      width: `${star.size}px`,
                      height: `${star.size}px`,
                      backgroundColor: star.tint,
                      '--sdur': `${star.dur}s`,
                      '--sdel': `${star.del}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* Fallback Depth 2: Sparse Nebula Patches */}
            <div
              className="absolute inset-x-0 top-0 h-[142vh] will-change-transform"
              style={{
                transform: `translate3d(${(Math.sin(scrollPct * Math.PI) * 10).toFixed(
                  1
                )}px, ${(-scrollPct * 34).toFixed(2)}vh, 0)`,
              }}
            >
              {nebulaPatches.map((patch) => (
                <div
                  key={patch.id}
                  className="anim-nebula-pulse absolute rounded-full"
                  style={
                    {
                      left: `${patch.leftPct.toFixed(2)}%`,
                      top: `${patch.topPct.toFixed(2)}%`,
                      width: `${patch.widthPx}px`,
                      height: `${patch.heightPx}px`,
                      background: patch.gradient,
                      filter: 'blur(24px)',
                      '--nrot': `${patch.rotationDeg}deg`,
                      '--ndur': `${patch.dur}s`,
                      '--ndel': `${patch.del.toFixed(2)}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </>
        )}

        {/* Parallax Depth 3: Mid Starfield Layer (medium scroll speed + interactive hover constellation web) */}
        <div
          className="absolute inset-x-0 top-0 h-[162vh] will-change-transform"
          style={{
            transform: `translate3d(${(-Math.sin(scrollPct * Math.PI) * 12).toFixed(
              1
            )}px, ${(-scrollPct * 54).toFixed(2)}vh, 0)`,
          }}
        >
          {/* Interactive Hover Connecting Lines across Nearby Field Stars */}
          {(hoveredMidStarId !== null || proxMidStarIds.length >= 2) && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            >
              {(() => {
                const activeIds =
                  hoveredMidStarId !== null
                    ? Array.from(new Set([hoveredMidStarId, ...proxMidStarIds]))
                    : proxMidStarIds;
                const activeStars = activeIds
                  .map((id) => MID_STARS.find((s) => s.id === id))
                  .filter((s): s is DeepStar => Boolean(s));
                if (activeStars.length < 2) return null;
                const anchor =
                  (hoveredMidStarId !== null
                    ? activeStars.find((s) => s.id === hoveredMidStarId)
                    : null) ?? activeStars[0];
                const edges: Array<{ a: DeepStar; b: DeepStar; primary: boolean }> = [];
                for (let i = 0; i < activeStars.length; i++) {
                  const s = activeStars[i];
                  if (s.id !== anchor.id) {
                    const dist = Math.hypot(s.leftPct - anchor.leftPct, s.topPct - anchor.topPct);
                    if (dist <= 26) {
                      edges.push({ a: anchor, b: s, primary: true });
                    }
                  }
                  if (i + 1 < activeStars.length) {
                    const next = activeStars[i + 1];
                    const pairDist = Math.hypot(s.leftPct - next.leftPct, s.topPct - next.topPct);
                    if (pairDist <= 20 && s.id !== anchor.id && next.id !== anchor.id) {
                      edges.push({ a: s, b: next, primary: false });
                    }
                  }
                }
                return edges.map(({ a, b, primary }) => (
                  <line
                    key={`mid-link-${a.id}-${b.id}`}
                    x1={a.leftPct}
                    y1={a.topPct}
                    x2={b.leftPct}
                    y2={b.topPct}
                    stroke={
                      primary
                        ? 'rgba(254, 240, 138, 0.62)'
                        : 'rgba(255, 255, 255, 0.34)'
                    }
                    strokeWidth={primary ? 0.16 : 0.11}
                    strokeDasharray={primary ? '0.6 0.45' : '0.35 0.5'}
                    strokeLinecap="round"
                    className="anim-hover-line-shimmer"
                  />
                ));
              })()}
            </svg>
          )}

          {MID_STARS.map((star, idx) => {
            const isMidHovered = hoveredMidStarId === star.id;
            const isMidNeighbor = proxMidStarIds.includes(star.id);
            const activeMidTwinkle = isMidHovered || (hoveredMidStarId !== null && isMidNeighbor);
            return (
              <span
                key={star.id}
                ref={(el) => {
                  midStarElsRef.current[star.id] = el;
                }}
                className={`absolute rounded-full transition-transform duration-200 ${
                  activeMidTwinkle
                    ? 'anim-constellation-hover-twinkle'
                    : 'anim-star-twinkle'
                }`}
                style={
                  {
                    left: `${star.leftPct}%`,
                    top: `${star.topPct}%`,
                    width: `${isMidHovered ? star.size * 2.1 : activeMidTwinkle ? star.size * 1.45 : star.size}px`,
                    height: `${isMidHovered ? star.size * 2.1 : activeMidTwinkle ? star.size * 1.45 : star.size}px`,
                    backgroundColor: activeMidTwinkle ? '#fef08a' : star.tint,
                    boxShadow: isMidHovered
                      ? '0 0 12px 3px rgba(250, 204, 21, 0.9)'
                      : activeMidTwinkle
                      ? '0 0 8px 2px rgba(254, 240, 138, 0.65)'
                      : '0 0 3px rgba(255, 255, 255, 0.55)',
                    '--sdur': `${star.dur}s`,
                    '--sdel': `${star.del}s`,
                    '--twdel': `${(idx % 5) * 0.12}s`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>

        {/* Parallax Depth 4: Interactive Constellations Layer (fastest scroll parallax) */}
        <div
          ref={skyLayerRef}
          className="absolute inset-x-0 top-0 h-[192vh] will-change-transform"
          style={{
            transform: `translate3d(0, ${(-scrollPct * 86).toFixed(2)}vh, 0)`,
          }}
        >
          {/* Faint Dotted Guide Layer + Connected Golden Lines + Sky-Stitch Zodiac */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            {/* Revealed Hidden Zodiac-Style Celestial Shape once constellations are stitched */}
            {zodiacRevealed && (
              <g className="anim-zodiac-reveal" aria-hidden="true">
                {/* Outer & Inner Astrolabe Zodiac Rings */}
                <circle
                  cx="50"
                  cy="44"
                  r="33.5"
                  fill="none"
                  stroke="rgba(250, 204, 21, 0.22)"
                  strokeWidth="0.22"
                />
                <circle
                  cx="50"
                  cy="44"
                  r="29.5"
                  fill="none"
                  stroke="rgba(254, 240, 138, 0.26)"
                  strokeWidth="0.16"
                  strokeDasharray="0.9 1.1"
                />
                {/* 12 Zodiac Radial Ticks */}
                {Array.from({ length: 12 }, (_, idx) => {
                  const rad = (idx * 30 * Math.PI) / 180;
                  const x1 = 50 + Math.sin(rad) * 29.5;
                  const y1 = 44 - Math.cos(rad) * 29.5;
                  const x2 = 50 + Math.sin(rad) * 33.5;
                  const y2 = 44 - Math.cos(rad) * 33.5;
                  return (
                    <line
                      key={`z-tick-${idx}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="rgba(254, 249, 195, 0.35)"
                      strokeWidth="0.16"
                    />
                  );
                })}
                {/* Winged Hourglass / Chalice Zodiac Sacred Geometry */}
                <path
                  d="M 12.2 9.3 Q 50 18 87.0 28.2 Q 66 44 88.1 77.9 Q 50 64 11.2 55.2 Q 33 38 12.2 9.3 Z"
                  fill="rgba(250, 204, 21, 0.03)"
                  stroke="rgba(254, 240, 138, 0.38)"
                  strokeWidth="0.2"
                  strokeDasharray="0.6 0.55"
                />
                <polygon
                  points="50,38.5 52.8,44 50,49.5 47.2,44"
                  fill="rgba(254, 249, 195, 0.22)"
                  stroke="#fef08a"
                  strokeWidth="0.22"
                />
                <text
                  x="50"
                  y="36.2"
                  textAnchor="middle"
                  fill="rgba(254, 249, 195, 0.72)"
                  fontSize="1.65"
                  fontFamily="monospace"
                  letterSpacing="0.35"
                >
                  ✦ XXVII · THE ASTRAL TABLE ZODIAC ✦
                </text>
              </g>
            )}

            {/* Golden Hand-Drawn Sky-Stitch Lines between Unlocked Constellations */}
            {validStitchedEdges.map((edgeKey) => {
              const [aId, bId] = edgeKey.split('--');
              const ca = CONSTELLATIONS.find((c) => c.id === aId);
              const cb = CONSTELLATIONS.find((c) => c.id === bId);
              if (!ca || !cb) return null;
              const pa = constellationCentroid(ca);
              const pb = constellationCentroid(cb);
              const { d, mx, my } = buildHandDrawnStitchArc(pa.x, pa.y, pb.x, pb.y);
              return (
                <g key={`stitch-${edgeKey}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(250, 204, 21, 0.28)"
                    strokeWidth="0.72"
                    strokeLinecap="round"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="#fef08a"
                    strokeWidth="0.28"
                    strokeLinecap="round"
                    pathLength={100}
                    className="anim-sky-stitch-draw"
                  />
                  <circle cx={mx} cy={my} r="0.45" fill="#fef9c3" />
                </g>
              );
            })}

            {/* Live Active Cursor Drag Thread while stitching */}
            {stitchDrag &&
              (() => {
                const fromC = CONSTELLATIONS.find(
                  (c) => c.id === stitchDrag.fromId
                );
                if (!fromC) return null;
                const pa = constellationCentroid(fromC);
                const { d } = buildHandDrawnStitchArc(
                  pa.x,
                  pa.y,
                  stitchDrag.curXPct,
                  stitchDrag.curYPct
                );
                return (
                  <g>
                    <path
                      d={d}
                      fill="none"
                      stroke="#fef9c3"
                      strokeWidth="0.28"
                      strokeDasharray="0.8 0.55"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={stitchDrag.curXPct}
                      cy={stitchDrag.curYPct}
                      r="0.7"
                      fill="#fef08a"
                    />
                  </g>
                );
              })()}

            {/* 12-Day Countdown Pulsing Constellation Arc (lights up as each day unlocks) */}
            <g aria-hidden="true">
              {Array.from({ length: 12 }, (_, idx) => {
                const dayNum = 12 - idx;
                const x1 = 9 + (idx / 11) * 82;
                const y1 = 4.2 + Math.sin((idx / 11) * Math.PI) * 3.4;
                const dayUnlocked =
                  hostUnlockAll ||
                  unlockedDaysSet.has(dayNum) ||
                  daysLeft <= dayNum;

                const nextDayNum = 12 - (idx + 1);
                const x2 = 9 + ((idx + 1) / 11) * 82;
                const y2 = 4.2 + Math.sin(((idx + 1) / 11) * Math.PI) * 3.4;
                const nextUnlocked =
                  idx < 11 &&
                  (hostUnlockAll ||
                    unlockedDaysSet.has(nextDayNum) ||
                    daysLeft <= nextDayNum);
                const edgeOpen = dayUnlocked && nextUnlocked;

                return (
                  <React.Fragment key={`countdown-arc-${dayNum}`}>
                    {idx < 11 && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={
                          edgeOpen
                            ? '#fde047'
                            : dayUnlocked || nextUnlocked
                            ? 'rgba(250, 204, 21, 0.35)'
                            : 'rgba(255, 255, 255, 0.08)'
                        }
                        strokeWidth={edgeOpen ? 0.24 : 0.1}
                        strokeDasharray={edgeOpen ? undefined : '0.35 0.45'}
                        strokeLinecap="round"
                        style={
                          edgeOpen
                            ? ({
                                '--cldel': `${(idx * 0.18).toFixed(2)}s`,
                              } as React.CSSProperties)
                            : undefined
                        }
                        className={edgeOpen ? 'anim-constellation-line-pulse' : undefined}
                      />
                    )}
                    <circle
                      cx={x1}
                      cy={y1}
                      r={dayUnlocked ? 0.42 : 0.2}
                      fill={dayUnlocked ? '#fef08a' : 'rgba(255,255,255,0.22)'}
                      className={dayUnlocked ? 'anim-constellation-line-pulse' : undefined}
                    />
                  </React.Fragment>
                );
              })}
            </g>

            {CONSTELLATIONS.map((c, cIdx) => {
              const available =
                hostUnlockAll ||
                isConstellationAvailable(c, daysLeft) ||
                unlockedDaysSet.has(c.unlockDaysLeft);
              const litCount = available
                ? c.stars.filter((s) => connectedSet.has(s.id)).length
                : 0;
              const allDone = available && litCount === c.stars.length;
              const progress = litCount / c.stars.length;
              const groupHovered =
                available && c.stars.some((s) => s.id === hoveredStarId);
              const isShining = available && shiningConstellationId === c.id;
              const proxSet = new Set(proxStarIds);

              return c.edges.map(([aIdx, bIdx]) => {
                const sa = c.stars[aIdx];
                const sb = c.stars[bIdx];
                if (!available) {
                  return (
                    <line
                      key={`${c.id}-dormant-${aIdx}-${bIdx}`}
                      x1={sa.xPct}
                      y1={sa.yPct}
                      x2={sb.xPct}
                      y2={sb.yPct}
                      stroke="rgba(255, 255, 255, 0.06)"
                      strokeWidth={0.09}
                      strokeDasharray="0.25 0.7"
                      strokeLinecap="round"
                    />
                  );
                }
                const aLit = connectedSet.has(sa.id);
                const bLit = connectedSet.has(sb.id);
                const bothLit = aLit && bLit;
                const eitherLit = aLit || bLit;
                const endpointHovered =
                  hoveredStarId === sa.id || hoveredStarId === sb.id;
                const bothClose =
                  proxSet.has(sa.id) && proxSet.has(sb.id);
                const potentialGuideActive =
                  !bothLit && (endpointHovered || bothClose);

                if (bothLit) {
                  return (
                    <React.Fragment key={`${c.id}-${aIdx}-${bIdx}`}>
                      {(isShining || groupHovered) && (
                        <line
                          x1={sa.xPct}
                          y1={sa.yPct}
                          x2={sb.xPct}
                          y2={sb.yPct}
                          stroke={
                            isShining
                              ? 'rgba(254, 240, 138, 0.48)'
                              : 'rgba(250, 204, 21, 0.36)'
                          }
                          strokeWidth={isShining ? 0.62 : 0.48}
                          strokeLinecap="round"
                        />
                      )}
                      <line
                        x1={sa.xPct}
                        y1={sa.yPct}
                        x2={sb.xPct}
                        y2={sb.yPct}
                        stroke={
                          isShining || groupHovered
                            ? '#fef9c3'
                            : allDone
                            ? '#fde047'
                            : 'rgba(250, 204, 21, 0.85)'
                        }
                        strokeWidth={
                          isShining
                            ? 0.34
                            : groupHovered
                            ? 0.3
                            : allDone
                            ? 0.24
                            : 0.18
                        }
                        strokeLinecap="round"
                      />
                    </React.Fragment>
                  );
                }

                // Bright animated pulsing guide path once its countdown day is unlocked
                const guideStroke = isShining
                  ? 'rgba(254, 249, 195, 0.95)'
                  : potentialGuideActive
                  ? endpointHovered
                    ? 'rgba(254, 240, 138, 0.98)'
                    : 'rgba(250, 204, 21, 0.88)'
                  : groupHovered
                  ? 'rgba(254, 240, 138, 0.78)'
                  : litCount > 0
                  ? `rgba(254, 240, 138, ${(
                      (eitherLit ? 0.56 : 0.36) +
                      progress * 0.34
                    ).toFixed(2)})`
                  : 'rgba(250, 204, 21, 0.52)';

                return (
                  <React.Fragment key={`${c.id}-guide-${aIdx}-${bIdx}`}>
                    <line
                      x1={sa.xPct}
                      y1={sa.yPct}
                      x2={sb.xPct}
                      y2={sb.yPct}
                      stroke="rgba(250, 204, 21, 0.28)"
                      strokeWidth={endpointHovered ? 0.58 : 0.38}
                      strokeLinecap="round"
                      style={
                        {
                          '--cldel': `${((cIdx * 3 + aIdx) * 0.25).toFixed(2)}s`,
                        } as React.CSSProperties
                      }
                      className="anim-constellation-line-pulse"
                    />
                    <line
                      x1={sa.xPct}
                      y1={sa.yPct}
                      x2={sb.xPct}
                      y2={sb.yPct}
                      stroke={guideStroke}
                      strokeWidth={
                        isShining || endpointHovered
                          ? 0.28
                          : potentialGuideActive || groupHovered
                          ? 0.24
                          : litCount > 0
                          ? 0.18
                          : 0.15
                      }
                      strokeDasharray={
                        potentialGuideActive || groupHovered || isShining
                          ? '0.68 0.48'
                          : '0.45 0.4'
                      }
                      strokeLinecap="round"
                      className="anim-guide-dash anim-hover-line-shimmer"
                    />
                  </React.Fragment>
                );
              });
            })}
          </svg>

          {/* Clickable Constellation Star Nodes & Discovered Titles */}
          {CONSTELLATIONS.map((c, cIdx) => {
            const available =
              hostUnlockAll || isConstellationAvailable(c, daysLeft);
            const isUnlockedToday = available && daysLeft === c.unlockDaysLeft;
            const litCount = available
              ? c.stars.filter((s) => connectedSet.has(s.id)).length
              : 0;
            const allDone = available && litCount === c.stars.length;
            const isShining = available && shiningConstellationId === c.id;
            const groupHovered =
              available && c.stars.some((st) => st.id === hoveredStarId);
            const anchorStar = c.stars[0];
            const proxSet = new Set(proxStarIds);
            return (
              <React.Fragment key={c.id}>
                {c.stars.map((s, sIdx) => {
                  const isConnected = available && connectedSet.has(s.id);
                  const isHovered = available && hoveredStarId === s.id;
                  const isGuideTarget =
                    available &&
                    !isConnected &&
                    (proxSet.has(s.id) ||
                      (hoveredStarId !== null &&
                        c.edges.some(([a, b]) => {
                          const sa = c.stars[a];
                          const sb = c.stars[b];
                          return (
                            (sa.id === hoveredStarId && sb.id === s.id) ||
                            (sb.id === hoveredStarId && sa.id === s.id)
                          );
                        })));

                  const starAnimStyle = !available
                    ? ({
                        '--ltdur': `${(3.2 + ((cIdx * 3 + sIdx) % 4) * 0.65).toFixed(2)}s`,
                        '--ltdel': `${(((cIdx * 5 + sIdx * 2) % 7) * 0.45).toFixed(2)}s`,
                      } as React.CSSProperties)
                    : groupHovered
                    ? ({
                        '--twdel': `${(sIdx * 0.14).toFixed(2)}s`,
                      } as React.CSSProperties)
                    : isUnlockedToday
                    ? ({
                        '--bdel': `${(sIdx * 0.14).toFixed(2)}s`,
                      } as React.CSSProperties)
                    : undefined;

                  return (
                    <span
                      key={s.id}
                      ref={(el) => {
                        starElsRef.current[s.id] = available ? el : null;
                        lockedStarElsRef.current[s.id] = !available ? el : null;
                      }}
                      style={{
                        left: `${s.xPct}%`,
                        top: `${s.yPct}%`,
                      }}
                      data-star-idx={sIdx}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center"
                    >
                      {isShining && (
                        <span
                          aria-hidden="true"
                          className="absolute w-11 h-11 rounded-full border-2 border-[#fef08a]/80 animate-ping"
                        />
                      )}
                      {isUnlockedToday && !isConnected && !isShining && (
                        <>
                          <span
                            key={`unlock-burst-${daysLeft}-${s.id}`}
                            aria-hidden="true"
                            style={
                              {
                                '--bdel': `${(sIdx * 0.14).toFixed(2)}s`,
                              } as React.CSSProperties
                            }
                            className="anim-star-unlock-burst pointer-events-none absolute w-7 h-7 rounded-full border border-[#fef08a]/90 bg-[#facc15]/15"
                          />
                          <span
                            aria-hidden="true"
                            style={
                              {
                                '--bdel': `${(sIdx * 0.22).toFixed(2)}s`,
                              } as React.CSSProperties
                            }
                            className="anim-star-unlock-glow pointer-events-none absolute w-6 h-6 rounded-full bg-[#fef08a]/25"
                          />
                        </>
                      )}
                      {/* 4-point twinkling star flare spikes across all stars in a hovered constellation */}
                      {groupHovered && (
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          style={
                            {
                              '--twdel': `${(sIdx * 0.14).toFixed(2)}s`,
                            } as React.CSSProperties
                          }
                          className={`anim-constellation-hover-twinkle pointer-events-none absolute ${
                            isHovered ? 'w-7 h-7' : 'w-5 h-5'
                          }`}
                        >
                          <path
                            d="M12 0 L13.8 10.2 L24 12 L13.8 13.8 L12 24 L10.2 13.8 L0 12 L10.2 10.2 Z"
                            fill={isHovered ? '#fef9c3' : '#facc15'}
                            fillOpacity={isHovered ? 0.95 : 0.72}
                          />
                        </svg>
                      )}
                      {/* Subtle guiding halo + gently twinkling locked speck when awaiting unlock window */}
                      <span
                        style={starAnimStyle}
                        className={`block rounded-full transition-all duration-150 ease-out ${
                          !available
                            ? 'w-1.5 h-1.5 bg-white/30 anim-locked-star-twinkle'
                            : isShining
                            ? 'w-5 h-5 bg-[#fef9c3] anim-constellation-shine shadow-[0_0_26px_9px_rgba(254,240,138,0.95),0_0_48px_16px_rgba(250,204,21,0.65)]'
                            : isHovered
                            ? 'w-3.5 h-3.5 anim-constellation-hover-twinkle bg-[#fef9c3] shadow-[0_0_18px_6px_rgba(250,204,21,0.95)]'
                            : groupHovered
                            ? 'w-3 h-3 anim-constellation-hover-twinkle bg-[#fef08a] shadow-[0_0_14px_4px_rgba(250,204,21,0.8)]'
                            : isGuideTarget
                            ? 'w-3 h-3 scale-125 bg-[#fef08a] shadow-[0_0_12px_3px_rgba(250,204,21,0.75)]'
                            : allDone
                            ? 'w-3.5 h-3.5 bg-[#fef08a] shadow-[0_0_14px_4px_rgba(250,204,21,0.85)]'
                            : isConnected
                            ? 'w-2.5 h-2.5 bg-[#facc15] shadow-[0_0_10px_2px_rgba(250,204,21,0.7)]'
                            : isUnlockedToday
                            ? 'w-3 h-3 bg-[#fef9c3] anim-constellation-pulse shadow-[0_0_14px_4px_rgba(250,204,21,0.9)]'
                            : 'w-2.5 h-2.5 bg-white anim-constellation-pulse shadow-[0_0_8px_rgba(254,240,138,0.65)]'
                        }`}
                      />
                      {isHovered && (
                        <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-7 whitespace-nowrap bg-black/90 border border-[#facc15]/80 px-2 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#fef08a] shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                          ✦ {c.title} ({litCount}/{c.stars.length})
                        </span>
                      )}
                      {!available && sIdx === 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1.5 font-type text-[8px] text-white/35 tracking-wider select-none"
                        >
                          🔒{shortPrefix}{c.unlockDaysLeft}
                        </span>
                      )}
                      {isUnlockedToday && !allDone && sIdx === 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-2 font-type text-[8px] font-bold uppercase text-[#fef08a] tracking-wider select-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                        >
                          ✦ {countdownMode === '12-hour' ? 'Now' : 'Today'}
                        </span>
                      )}
                      {available && !isConnected && !isShining && (
                        <span
                          className={`absolute rounded-full border transition-all duration-150 ${
                            isHovered
                              ? 'w-9 h-9 border-2 border-[#fef08a] scale-110'
                              : isGuideTarget || groupHovered
                              ? 'w-8 h-8 border-dashed border-[#facc15]/85 scale-105'
                              : isUnlockedToday
                              ? 'w-7 h-7 border-[#facc15]/80'
                              : litCount > 0
                              ? 'w-6 h-6 border-dashed border-[#fef08a]/65'
                              : 'w-5 h-5 border-[#fef08a]/35'
                          }`}
                        />
                      )}
                    </span>
                  );
                })}

                {allDone && (
                  <div
                    style={{
                      left: `${Math.min(76, Math.max(4, anchorStar.xPct - 2))}%`,
                      top: `${anchorStar.yPct + 5.2}%`,
                    }}
                    className={`absolute max-w-[190px] bg-black/92 border px-2.5 py-1.5 transition-shadow duration-300 ${
                      isShining
                        ? 'border-[#fef9c3] shadow-[0_0_28px_rgba(254,240,138,0.6)]'
                        : 'border-[#facc15]/45 shadow-[0_0_16px_rgba(250,204,21,0.18)]'
                    }`}
                  >
                    <span className="block font-type text-[8px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                      ✦ {c.latinName}
                    </span>
                    <span className="block font-hand font-bold text-lg leading-none text-[#fffefa] mt-0.5">
                      {c.title}
                    </span>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Interactive Shooting Star Luminous Streaks */}
      {shootingStreaks.length > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[4] overflow-hidden"
        >
          {shootingStreaks.map((s) => (
            <div
              key={s.id}
              className="anim-shooting-star-streak absolute origin-left flex items-center"
              style={
                {
                  left: `${s.x}px`,
                  top: `${s.y}px`,
                  width: `${s.lenPx}px`,
                  height: '3px',
                  '--sdx': `${s.dx}px`,
                  '--sdy': `${s.dy}px`,
                  '--srot': `${s.rotDeg}deg`,
                } as React.CSSProperties
              }
            >
              <span className="block flex-1 h-[2px] bg-gradient-to-r from-transparent via-[#fef08a]/85 to-[#fffefa] rounded-full" />
              <span className="block w-2 h-2 rounded-full bg-[#fffefa] shadow-[0_0_12px_4px_rgba(250,204,21,0.95)] -ml-1" />
            </div>
          ))}
        </div>
      )}

      {/* Golden Cursor & Click Star-Trail Particles */}
      {trailParticles.length > 0 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[5] overflow-hidden"
        >
          {trailParticles.map((p) => (
            <svg
              key={p.id}
              viewBox="0 0 24 24"
              className={`absolute pointer-events-none ${
                p.kind === 'click-burst'
                  ? 'anim-click-star-trail'
                  : 'anim-cursor-star'
              }`}
              style={
                {
                  left: `${p.x}px`,
                  top: `${p.y}px`,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  filter: `drop-shadow(0 0 ${p.kind === 'click-burst' ? 7 : 5}px rgba(250, 204, 21, 0.9))`,
                  '--tx': `${p.tx}px`,
                  '--ty': `${p.ty}px`,
                  '--rot': `${p.rot}deg`,
                } as React.CSSProperties
              }
            >
              {p.pointsCount === 5 ? (
                <polygon
                  points="12,1.5 14.9,8.4 22.4,9.1 16.7,14.1 18.4,21.5 12,17.5 5.6,21.5 7.3,14.1 1.6,9.1 9.1,8.4"
                  fill={p.tint}
                />
              ) : (
                <path
                  d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
                  fill={p.tint}
                />
              )}
            </svg>
          ))}
        </div>
      )}

      {/* Subtle Bottom-Left Constellation Mini-Map Overlay, Discovery Status & Pop-up */}
      <div
        ref={hudRef}
        className={`fixed left-4 z-30 pointer-events-none flex flex-col items-start gap-2 max-w-[min(calc(100vw-2rem),276px)] transition-[bottom] duration-200 ${
          hasBottomBar
            ? 'bottom-[74px] sm:bottom-[56px]'
            : 'bottom-4'
        }`}
      >
        {zodiacBannerOpen && (
          <div className="pointer-events-auto bg-black/92 border-2 border-[#fef08a] px-3.5 py-2.5 text-left shadow-[0_0_28px_rgba(250,204,21,0.38)] anim-treat-pop">
            <span className="block font-type text-[9px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
              ✧ Sky-Stitch Complete · Zodiac Revealed
            </span>
            <p className="font-hand font-bold text-2xl leading-none text-[#fffefa] mt-1 m-0">
              The Astral Table Zodiac
            </p>
            <p className="font-type text-[11px] leading-snug text-[#d4d4d4] mt-1.5 m-0">
              Your stitched golden constellation threads have unveiled the hidden celestial figure above the desk.
            </p>
          </div>
        )}

        {lockedStarNotice && (() => {
          const waitCount = Math.max(1, daysLeft - lockedStarNotice.unlockDaysLeft);
          return (
            <div className="pointer-events-auto bg-black/92 border-2 border-white/40 px-3.5 py-2.5 text-left shadow-[0_0_20px_rgba(0,0,0,0.85)] anim-treat-pop">
              <span className="block font-type text-[9px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                🔒 Dimmed Until {unitPrefix} {lockedStarNotice.unlockDaysLeft}
              </span>
              <p className="font-hand font-bold text-2xl leading-none text-[#fffefa] mt-1 m-0">
                {lockedStarNotice.title}
              </p>
              <p className="font-type text-[10.5px] leading-snug text-[#d4d4d4] mt-1 m-0">
                {countdownMode === '12-hour'
                  ? 'Stars wake every 3 hours (Hours 12 → 9 → 6 → 3).'
                  : 'Stars wake every 3 days (Days 12 → 9 → 6 → 3).'}{' '}
                {waitCount} {formatCountdownUnit(waitCount, countdownMode)} remaining.
              </p>
            </div>
          );
        })()}

        {justDiscovered && (
          <div className="pointer-events-auto bg-black/90 border-2 border-[#facc15] px-3.5 py-2.5 text-left shadow-[0_0_24px_rgba(250,204,21,0.3)] anim-treat-pop">
            <span className="block font-type text-[9px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
              ✦ Constellation Discovered · {justDiscovered.latinName}
            </span>
            <p className="font-hand font-bold text-2xl leading-none text-[#fffefa] mt-1 m-0">
              {justDiscovered.title}
            </p>
            <p className="font-type text-[11px] leading-snug text-[#d4d4d4] mt-1.5 m-0">
              {justDiscovered.whisper}
            </p>
          </div>
        )}

        {/* Compact Mini-Map Overlay with Faint Constellation Dots + Tap-to-Reveal Name & Lore */}
        {miniMapOpen && (
          <div className="pointer-events-auto w-[256px] sm:w-[272px] bg-[#040406]/96 border border-[#facc15]/45 p-2.5 text-left shadow-[0_0_24px_rgba(0,0,0,0.9)] anim-treat-pop">
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-white/10">
              <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                ⌖ Sky Mini-Map · Tap Dots
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setMiniMapOpen(false);
                }}
                aria-label="Minimize sky mini-map"
                className="bg-transparent border-0 text-[#a3a3a3] hover:text-[#fffefa] font-type text-[9px] uppercase cursor-pointer p-0 leading-none"
              >
                Hide ✕
              </button>
            </div>

            {/* Faint Constellation Dot Radar */}
            <div className="relative w-full h-[94px] bg-[#000000] border border-white/15 overflow-hidden">
              {/* Live viewport scroll altitude bar */}
              <div
                aria-hidden="true"
                style={{ top: `${Math.min(82, Math.max(4, scrollPct * 80))}%` }}
                className="pointer-events-none absolute inset-x-0 h-[16%] border-y border-[#facc15]/20 bg-[#facc15]/[0.04]"
              />

              {/* Faint constellation edge traces + tappable dot clusters */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {CONSTELLATIONS.map((c) => {
                  const isDiscovered = discoveredConstellations.some(
                    (dc) => dc.id === c.id
                  );
                  const isInspected = miniMapInspectedId === c.id;
                  return c.edges.map(([aIdx, bIdx]) => {
                    const sa = c.stars[aIdx];
                    const sb = c.stars[bIdx];
                    return (
                      <line
                        key={`mm-edge-${c.id}-${aIdx}-${bIdx}`}
                        x1={sa.xPct}
                        y1={sa.yPct}
                        x2={sb.xPct}
                        y2={sb.yPct}
                        stroke={
                          isInspected
                            ? '#fef08a'
                            : isDiscovered
                            ? 'rgba(250, 204, 21, 0.65)'
                            : 'rgba(255, 255, 255, 0.14)'
                        }
                        strokeWidth={isInspected ? 0.9 : 0.45}
                        strokeDasharray={isDiscovered ? undefined : '1 1.4'}
                      />
                    );
                  });
                })}
              </svg>

              {CONSTELLATIONS.map((c) => {
                const avgX =
                  c.stars.reduce((acc, s) => acc + s.xPct, 0) / c.stars.length;
                const avgY =
                  c.stars.reduce((acc, s) => acc + s.yPct, 0) / c.stars.length;
                const isDiscovered = discoveredConstellations.some(
                  (dc) => dc.id === c.id
                );
                const isInspected = miniMapInspectedId === c.id;

                return (
                  <button
                    key={`mm-dot-${c.id}`}
                    type="button"
                    onClick={() => {
                      soundEngine.playStarNote(isDiscovered ? 3 : 1);
                      setMiniMapInspectedId((cur) =>
                        cur === c.id ? null : c.id
                      );
                    }}
                    title={`Inspect ${c.title} (${c.latinName})`}
                    aria-label={`Inspect constellation dot ${c.title}`}
                    style={{
                      left: `${avgX}%`,
                      top: `${avgY}%`,
                    }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute w-7 h-7 rounded-full flex items-center justify-center bg-transparent border cursor-pointer transition-all ${
                      isInspected
                        ? 'border-[#facc15] bg-[#facc15]/15 scale-110'
                        : 'border-transparent hover:border-white/30'
                    }`}
                  >
                    {/* Small faint dot cluster */}
                    <span className="relative w-4 h-4 block">
                      {c.stars.map((s) => {
                        const dx = (s.xPct - avgX) * 0.9;
                        const dy = (s.yPct - avgY) * 0.9;
                        return (
                          <span
                            key={`mm-s-${s.id}`}
                            style={{
                              left: `calc(50% + ${dx.toFixed(1)}px)`,
                              top: `calc(50% + ${dy.toFixed(1)}px)`,
                            }}
                            className={`-translate-x-1/2 -translate-y-1/2 absolute rounded-full ${
                              isInspected
                                ? 'w-1.5 h-1.5 bg-[#fef9c3] shadow-[0_0_5px_#facc15]'
                                : isDiscovered
                                ? 'w-1.5 h-1.5 bg-[#facc15]'
                                : 'w-1 h-1 bg-[#fffefa]/45'
                            }`}
                          />
                        );
                      })}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tappable Constellation Dot Thumbnails Bar */}
            <div className="mt-2 grid grid-cols-4 gap-1">
              {CONSTELLATIONS.map((c, idx) => {
                const available =
                  hostUnlockAll || isConstellationAvailable(c, daysLeft);
                const isDiscovered = discoveredConstellations.some(
                  (dc) => dc.id === c.id
                );
                const isInspected = miniMapInspectedId === c.id;
                return (
                  <button
                    key={`mm-thumb-${c.id}`}
                    type="button"
                    onClick={() => {
                      soundEngine.playStarNote(idx);
                      setMiniMapInspectedId((cur) =>
                        cur === c.id ? null : c.id
                      );
                    }}
                    className={`py-1 px-1 border text-center cursor-pointer transition-colors ${
                      isInspected
                        ? 'bg-[#facc15]/20 border-[#facc15] text-[#fef9c3]'
                        : isDiscovered
                        ? 'bg-[#0a0a0f] border-[#facc15]/45 text-[#fef08a] hover:border-[#facc15]'
                        : available
                        ? 'bg-[#060609] border-white/25 text-[#e5e5e5] hover:text-[#fffefa] hover:border-white/55'
                        : 'bg-[#040406] border-white/10 text-white/45 hover:border-white/25'
                    }`}
                  >
                    <span className="block text-[9px] leading-none">
                      {!available ? '🔒' : isDiscovered ? '✦' : '·'}
                    </span>
                    <span className="block font-type text-[7.5px] uppercase tracking-wider truncate mt-0.5">
                      {available ? c.latinName.split(' ')[0] : `${unitPrefix} ${c.unlockDaysLeft}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Revealed Name & Lore when a Constellation Dot Thumbnail is Tapped */}
            {(() => {
              const target = CONSTELLATIONS.find(
                (c) => c.id === miniMapInspectedId
              );
              if (!target) {
                return (
                  <p className="font-type text-[9.5px] text-[#e5e5e5] mt-2 mb-0 leading-snug">
                    {countdownMode === '12-hour'
                      ? '1 star wakes every 3 hours (Hour 12 → 9 → 6 → 3).'
                      : '1 star wakes every 3 days (Day 12 → 9 → 6 → 3).'}{' '}
                    {availableConstellations.length}/4 open now.
                  </p>
                );
              }
              const available =
                hostUnlockAll || isConstellationAvailable(target, daysLeft);
              if (!available) {
                const waitCount = Math.max(1, daysLeft - target.unlockDaysLeft);
                return (
                  <div className="mt-2 pt-2 border-t border-white/15 space-y-1 anim-fortune-slip">
                    <span className="block font-type text-[8px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                      🔒 Sealed Constellation · {formatConstellationUnlockLabel(target, countdownMode)}
                    </span>
                    <p className="font-type text-[10px] leading-relaxed text-[#e5e5e5] m-0">
                      This star awakens at {unitPrefix} {target.unlockDaysLeft} ({waitCount} {formatCountdownUnit(waitCount, countdownMode)} remaining). All 4 shine from {unitPrefix} 3 onward.
                    </p>
                  </div>
                );
              }
              return (
                <div className="mt-2 pt-2 border-t border-white/15 space-y-1 anim-fortune-slip">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="block font-type text-[8px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                        {target.latinName} · {target.sector}
                      </span>
                      <span className="block font-hand font-bold text-xl leading-none text-[#fffefa] mt-0.5">
                        {target.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => jumpToConstellationInSky(target)}
                      className="shrink-0 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[8.5px] font-bold uppercase px-1.5 py-0.5 cursor-pointer"
                    >
                      Go →
                    </button>
                  </div>
                  <p className="font-type text-[10px] leading-relaxed text-[#f5f5f4] m-0">
                    {target.lore}
                  </p>
                </div>
              );
            })()}
          </div>
        )}

      </div>

      {/* Interactive Zoomed-Out Sky View Constellation Map Overlay */}
      {skyViewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sky View Constellation Observatory"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSkyViewOpen(false);
          }}
          className="fixed inset-0 z-50 bg-[#000000]/96 flex items-center justify-center p-3 sm:p-6 overflow-y-auto anim-modal-bg"
        >
          <div className="w-full max-w-[920px] bg-[#050507] border-2 border-[#facc15]/70 shadow-[0_0_50px_rgba(250,204,21,0.18)] p-4 sm:p-6 text-[#fffefa] relative">
            {/* Header Bar */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3 mb-4">
              <div>
                <span className="block font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#facc15]">
                  🔭 Celestial Observatory · Sky View
                </span>
                <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#fffefa] mt-1 mb-0">
                  Zoomed-Out Star Chart ({discoveredConstellations.length}/
                  {CONSTELLATIONS.length} Discovered)
                </h3>
                <p className="font-type text-[11px] text-[#e5e5e5] mt-1 mb-0">
                  Relative positions of your discovered constellations across the full night sky from zenith to horizon.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setSkyViewOpen(false);
                }}
                className="bg-[#171717] hover:bg-[#facc15] text-[#fffefa] hover:text-[#0a0a0a] border border-[#facc15]/60 font-type text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer"
              >
                Close Sky View ✕
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-4 items-stretch">
              {/* Interactive Zoomed-Out Night Sky Map */}
              <div className="relative bg-[#000000] border border-[#facc15]/35 aspect-[4/3] sm:aspect-[16/11] overflow-hidden select-none">
                {/* Compass & Horizon Markers */}
                <span className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 font-type text-[8.5px] uppercase tracking-[0.2em] text-[#fef08a]/90">
                  N · High Zenith (Top of Page)
                </span>
                <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 font-type text-[8.5px] uppercase tracking-[0.2em] text-[#fef08a]/90">
                  S · Southern Horizon (Guestbook)
                </span>
                <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 font-type text-[8.5px] uppercase tracking-[0.18em] text-[#fef08a]/80">
                  W
                </span>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-type text-[8.5px] uppercase tracking-[0.18em] text-[#fef08a]/80">
                  E
                </span>

                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                >
                  {/* Astronomical Grid Rings & Meridian Crosshairs */}
                  <circle
                    cx="50"
                    cy="50"
                    r="22"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="0.22"
                    strokeDasharray="0.8 0.9"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth="0.22"
                    strokeDasharray="0.8 0.9"
                  />
                  <line
                    x1="50"
                    y1="4"
                    x2="50"
                    y2="96"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="0.2"
                  />
                  <line
                    x1="4"
                    y1="50"
                    x2="96"
                    y2="50"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="0.2"
                  />

                  {/* Subtle Background Star Field */}
                  {DEEP_STARS.slice(0, 38).map((st) => (
                    <circle
                      key={`map-bg-${st.id}`}
                      cx={st.leftPct}
                      cy={st.topPct}
                      r={st.size * 0.14}
                      fill={st.tint}
                      fillOpacity="0.35"
                    />
                  ))}

                  {/* Relative Uncharted Coordinate Markers for Undiscovered Sectors */}
                  {CONSTELLATIONS.filter(
                    (c) =>
                      !discoveredConstellations.some((dc) => dc.id === c.id)
                  ).map((c) => {
                    const avgX =
                      c.stars.reduce((acc, s) => acc + s.xPct, 0) /
                      c.stars.length;
                    const avgY =
                      c.stars.reduce((acc, s) => acc + s.yPct, 0) /
                      c.stars.length;
                    return (
                      <g key={`uncharted-${c.id}`} opacity="0.26">
                        <circle
                          cx={avgX}
                          cy={avgY}
                          r="2.4"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="0.25"
                          strokeDasharray="0.5 0.5"
                        />
                        <circle cx={avgX} cy={avgY} r="0.45" fill="#ffffff" />
                      </g>
                    );
                  })}

                  {/* Discovered Constellations at Relative Sky Positions */}
                  {discoveredConstellations.map((c) => {
                    const isSelected = selectedSkyConstellationId === c.id;
                    const isHovered = hoveredSkyConstellationId === c.id;
                    const isActive = isSelected || isHovered;
                    const minX = Math.min(...c.stars.map((s) => s.xPct));
                    const maxX = Math.max(...c.stars.map((s) => s.xPct));
                    const minY = Math.min(...c.stars.map((s) => s.yPct));
                    const maxY = Math.max(...c.stars.map((s) => s.yPct));
                    const cx = (minX + maxX) / 2;
                    const cy = (minY + maxY) / 2;

                    return (
                      <g
                        key={`sky-map-${c.id}`}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredSkyConstellationId(c.id)}
                        onMouseLeave={() => setHoveredSkyConstellationId(null)}
                        onClick={() => {
                          soundEngine.playStarNote(2);
                          setSelectedSkyConstellationId(c.id);
                        }}
                      >
                        {/* Halo Ring around selected/hovered constellation */}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 8.5 : 6.2}
                          fill={
                            isActive
                              ? 'rgba(250, 204, 21, 0.14)'
                              : 'rgba(250, 204, 21, 0.05)'
                          }
                          stroke={
                            isActive
                              ? 'rgba(254, 240, 138, 0.85)'
                              : 'rgba(250, 204, 21, 0.25)'
                          }
                          strokeWidth={isActive ? 0.35 : 0.2}
                          strokeDasharray={isActive ? undefined : '0.6 0.6'}
                        />

                        {/* Connected Constellation Lines */}
                        {c.edges.map(([aIdx, bIdx]) => {
                          const sa = c.stars[aIdx];
                          const sb = c.stars[bIdx];
                          return (
                            <line
                              key={`sky-edge-${c.id}-${aIdx}-${bIdx}`}
                              x1={sa.xPct}
                              y1={sa.yPct}
                              x2={sb.xPct}
                              y2={sb.yPct}
                              stroke={isActive ? '#fef9c3' : '#facc15'}
                              strokeWidth={isActive ? 0.62 : 0.4}
                              strokeLinecap="round"
                            />
                          );
                        })}

                        {/* Star Nodes */}
                        {c.stars.map((s) => (
                          <g key={`sky-star-${s.id}`}>
                            <circle
                              cx={s.xPct}
                              cy={s.yPct}
                              r={isActive ? 1.45 : 1.0}
                              fill="rgba(254, 240, 138, 0.35)"
                            />
                            <circle
                              cx={s.xPct}
                              cy={s.yPct}
                              r={isActive ? 0.72 : 0.55}
                              fill="#fef9c3"
                            />
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </svg>

                {/* Crisp HTML Labels Positioned Over Discovered Constellations */}
                {discoveredConstellations.map((c) => {
                  const avgX =
                    c.stars.reduce((acc, s) => acc + s.xPct, 0) /
                    c.stars.length;
                  const maxY = Math.max(...c.stars.map((s) => s.yPct));
                  const isSelected = selectedSkyConstellationId === c.id;
                  return (
                    <button
                      key={`sky-label-${c.id}`}
                      type="button"
                      onMouseEnter={() => setHoveredSkyConstellationId(c.id)}
                      onMouseLeave={() => setHoveredSkyConstellationId(null)}
                      onClick={() => {
                        soundEngine.playStarNote(2);
                        setSelectedSkyConstellationId(c.id);
                      }}
                      style={{
                        left: `${Math.min(82, Math.max(18, avgX))}%`,
                        top: `${Math.min(90, maxY + 4.5)}%`,
                      }}
                      className={`-translate-x-1/2 absolute px-2 py-0.5 font-type text-[9px] uppercase tracking-wider border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#facc15] text-[#0a0a0a] border-[#fffefa] font-bold shadow-[0_0_12px_rgba(250,204,21,0.7)]'
                          : 'bg-black/85 text-[#fef08a] border-[#facc15]/55 hover:border-[#facc15]'
                      }`}
                    >
                      {c.title}
                    </button>
                  );
                })}

                {discoveredConstellations.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-black/55">
                    <span className="font-type text-xs uppercase tracking-[0.18em] text-[#facc15] mb-1.5">
                      No Constellations Mapped Yet
                    </span>
                    <p className="font-type text-xs text-[#d4d4d4] max-w-xs leading-relaxed m-0">
                      Close Sky View and click the faintly glowing stars in the dark night sky to connect constellations and chart them here.
                    </p>
                  </div>
                )}
              </div>

              {/* Inspector Panel for Selected Discovered Constellation */}
              <div className="bg-[#0b0b0f] border border-white/15 p-4 flex flex-col justify-between">
                {(() => {
                  const timestamps = loadDiscoveryTimestamps();
                  const selected =
                    discoveredConstellations.find(
                      (c) => c.id === selectedSkyConstellationId
                    ) ?? discoveredConstellations[0];

                  if (!selected) {
                    return (
                      <div className="my-auto text-center py-6">
                        <span className="font-type text-[10px] uppercase tracking-[0.18em] text-[#facc15]">
                          Astrolabe Standby
                        </span>
                        <p className="font-hand font-bold text-2xl text-[#fffefa] mt-2 mb-1">
                          4 secret constellations await
                        </p>
                        <p className="font-type text-[11px] text-[#e5e5e5] leading-relaxed">
                          Each discovered constellation locks onto its coordinates here in Sky View so you can admire the whole sky map at once.
                        </p>
                      </div>
                    );
                  }

                  const discoveredAt = timestamps[selected.id];

                  return (
                    <>
                      <div>
                        <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                          ✦ {selected.latinName}
                        </span>
                        <h4 className="font-hand font-bold text-3xl leading-none text-[#fffefa] mt-1 mb-0">
                          {selected.title}
                        </h4>
                        <span className="inline-block mt-2 font-type text-[9.5px] uppercase tracking-wider text-[#f5f5f4] border border-white/25 px-2 py-0.5">
                          {selected.sector}
                        </span>

                        {discoveredAt && (
                          <p className="font-type text-[10px] text-[#e5e5e5] mt-2 mb-0">
                            Discovered{' '}
                            {new Date(discoveredAt).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </p>
                        )}

                        <p className="font-hand font-bold text-xl leading-snug text-[#fef08a] mt-3 mb-2">
                          “{selected.whisper}”
                        </p>
                        <p className="font-type text-[11px] leading-relaxed text-[#f5f5f4] m-0">
                          {selected.lore}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/15 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => jumpToConstellationInSky(selected)}
                          className="w-full bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer"
                        >
                          ✦ Jump to Sky Area &amp; Shine →
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Discovered Constellation Thumbnails — Click Any Thumbnail to Jump to That Area of the Sky */}
            {discoveredConstellations.length > 0 && (
              <div className="mt-4 pt-4 border-t border-white/15">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                    ✦ Discovered Thumbnails · Click to Jump to Sky Region
                  </span>
                  <span className="font-type text-[9.5px] uppercase tracking-wider text-[#e5e5e5]">
                    Scrolls sky &amp; illuminates stars for 5s
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {discoveredConstellations.map((c) => {
                    const isSelected = selectedSkyConstellationId === c.id;
                    const minX = Math.min(...c.stars.map((s) => s.xPct));
                    const maxX = Math.max(...c.stars.map((s) => s.xPct));
                    const minY = Math.min(...c.stars.map((s) => s.yPct));
                    const maxY = Math.max(...c.stars.map((s) => s.yPct));
                    const span = Math.max(maxX - minX, maxY - minY, 6);
                    const pad = 16;
                    const norm = (x: number, y: number) => ({
                      nx: pad + ((x - minX) / span) * (100 - pad * 2),
                      ny: pad + ((y - minY) / span) * (100 - pad * 2),
                    });

                    return (
                      <button
                        key={`thumb-${c.id}`}
                        type="button"
                        onMouseEnter={() => setHoveredSkyConstellationId(c.id)}
                        onMouseLeave={() => setHoveredSkyConstellationId(null)}
                        onClick={() => jumpToConstellationInSky(c)}
                        className={`group text-left p-2.5 border cursor-pointer transition-all flex items-center gap-2.5 ${
                          isSelected
                            ? 'bg-[#18160d] border-[#facc15] shadow-[0_0_16px_rgba(250,204,21,0.28)]'
                            : 'bg-[#09090d] border-white/20 hover:border-[#facc15] hover:bg-[#14130c]'
                        }`}
                      >
                        <div className="w-11 h-11 shrink-0 bg-[#000000] border border-[#facc15]/40 p-1">
                          <svg
                            viewBox="0 0 100 100"
                            className="w-full h-full overflow-visible"
                            aria-hidden="true"
                          >
                            {c.edges.map(([aIdx, bIdx]) => {
                              const pa = norm(
                                c.stars[aIdx].xPct,
                                c.stars[aIdx].yPct
                              );
                              const pb = norm(
                                c.stars[bIdx].xPct,
                                c.stars[bIdx].yPct
                              );
                              return (
                                <line
                                  key={`t-edge-${c.id}-${aIdx}-${bIdx}`}
                                  x1={pa.nx}
                                  y1={pa.ny}
                                  x2={pb.nx}
                                  y2={pb.ny}
                                  stroke="#facc15"
                                  strokeWidth="4"
                                  strokeLinecap="round"
                                />
                              );
                            })}
                            {c.stars.map((s) => {
                              const p = norm(s.xPct, s.yPct);
                              return (
                                <circle
                                  key={`t-star-${s.id}`}
                                  cx={p.nx}
                                  cy={p.ny}
                                  r="6.5"
                                  fill="#fef9c3"
                                />
                              );
                            })}
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block font-type text-[8px] uppercase tracking-wider text-[#facc15] truncate">
                            {c.latinName}
                          </span>
                          <span className="block font-hand font-bold text-lg leading-tight text-[#fffefa] truncate">
                            {c.title}
                          </span>
                          <span className="block font-type text-[9px] uppercase tracking-wider text-[#a3a3a3] group-hover:text-[#fef08a] mt-0.5">
                            Jump to Sky →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen Semi-Transparent Navigational Compass Star Chart (All 12 Constellations) */}
      {compassOpen && selectedCompassEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigational Star Chart Compass Overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCompassOpen(false);
          }}
          className="fixed inset-0 z-50 bg-[#020308]/92 flex items-center justify-center p-3 sm:p-6 overflow-y-auto anim-modal-bg"
        >
          <div className="w-full max-w-[960px] bg-[#070811]/90 border-2 border-[#facc15]/75 shadow-[0_0_60px_rgba(250,204,21,0.22)] p-4 sm:p-6 text-[#fffefa] relative">
            {/* Header + 12-Constellation Progress Tracker */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3.5 mb-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
                    🧭 Celestial Compass · Navigational Star Chart
                  </span>
                  <span className="bg-[#facc15]/15 border border-[#facc15]/55 text-[#fef08a] font-type text-[9.5px] font-bold uppercase px-2 py-0.5">
                    {navigatedCompassCount} / 12 Constellations Charted
                  </span>
                </div>
                <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#fffefa] mt-1.5 mb-0">
                  360° Celestial Bearing Map
                </h3>
                <p className="font-type text-[11px] text-[#d4d4d4] mt-1 mb-0">
                  Tracks your complete 12-constellation passage across the four sky figures and eight moon-lit road stations.
                </p>
                <div className="mt-2.5 max-w-[380px]">
                  <div className="h-1.5 w-full bg-white/10 border border-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#facc15] transition-all duration-500"
                      style={{
                        width: `${Math.round((navigatedCompassCount / 12) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setCompassOpen(false);
                }}
                aria-label="Close Compass Star Chart"
                className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3 py-1.5 font-type text-[11px] font-bold uppercase tracking-wider cursor-pointer hover:bg-[#fef08a]"
              >
                ✕ Close
              </button>
            </div>

            {/* Interactive 360° Compass Chart + Selected Constellation Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)] gap-5 items-start">
              {/* Left: 360° Navigational Star Chart */}
              <div className="bg-[#03040a]/85 border border-[#facc15]/35 p-3 sm:p-4 relative">
                <svg
                  viewBox="-56 -56 112 112"
                  className="w-full max-w-[430px] mx-auto block overflow-visible"
                  role="img"
                  aria-label="360 degree navigational compass plotting 12 constellations"
                >
                  <defs>
                    <radialGradient id={`compass-glow-${compassUid}`} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="rgba(250, 204, 21, 0.16)" />
                      <stop offset="55%" stopColor="rgba(250, 204, 21, 0.04)" />
                      <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
                    </radialGradient>
                  </defs>

                  {/* Soft Celestial Chart Halo */}
                  <circle cx="0" cy="0" r="48" fill={`url(#compass-glow-${compassUid})`} />

                  {/* Concentric Bearing Altitude Rings */}
                  {[14, 26, 38, 46].map((r, idx) => (
                    <circle
                      key={`ring-${r}`}
                      cx="0"
                      cy="0"
                      r={r}
                      fill="none"
                      stroke={idx === 3 ? 'rgba(250,204,21,0.42)' : 'rgba(255,255,255,0.13)'}
                      strokeWidth={idx === 3 ? 0.55 : 0.35}
                      strokeDasharray={idx % 2 === 1 ? '1.4 1.6' : undefined}
                    />
                  ))}

                  {/* 12 Radial Bearing Lines + Degree Marks */}
                  {compassNodes.map(({ node }) => {
                    const rad = (node.bearingDeg * Math.PI) / 180;
                    const xOuter = Math.sin(rad) * 46;
                    const yOuter = -Math.cos(rad) * 46;
                    const xLabel = Math.sin(rad) * 51;
                    const yLabel = -Math.cos(rad) * 51;
                    return (
                      <g key={`bearing-${node.id}`}>
                        <line
                          x1="0"
                          y1="0"
                          x2={xOuter}
                          y2={yOuter}
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth="0.3"
                        />
                        <text
                          x={xLabel}
                          y={yLabel + 1.2}
                          textAnchor="middle"
                          fill="rgba(254,240,138,0.65)"
                          fontSize="2.7"
                          fontFamily="monospace"
                        >
                          {node.bearingDeg}°
                        </text>
                      </g>
                    );
                  })}

                  {/* Cardinal Compass Rose Labels */}
                  <text x="0" y="-47.5" textAnchor="middle" fill="#facc15" fontSize="3.6" fontWeight="700">
                    N
                  </text>
                  <text x="48.5" y="1.2" textAnchor="middle" fill="#facc15" fontSize="3.6" fontWeight="700">
                    E
                  </text>
                  <text x="0" y="50.5" textAnchor="middle" fill="#facc15" fontSize="3.6" fontWeight="700">
                    S
                  </text>
                  <text x="-48.5" y="1.2" textAnchor="middle" fill="#facc15" fontSize="3.6" fontWeight="700">
                    W
                  </text>

                  {/* Story Arc Connecting All 12 Nodes */}
                  <polygon
                    points={compassNodes
                      .map((entry) => `${entry.x.toFixed(2)},${entry.y.toFixed(2)}`)
                      .join(' ')}
                    fill="none"
                    stroke="rgba(250, 204, 21, 0.32)"
                    strokeWidth="0.45"
                    strokeDasharray="1.8 1.4"
                  />

                  {/* Central Brass Needle Aimed at Selected Bearing */}
                  <g
                    style={{
                      transform: `rotate(${selectedCompassEntry.node.bearingDeg}deg)`,
                      transformOrigin: '0px 0px',
                      transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <polygon points="0,-16 2.1,0 0,-2.4 -2.1,0" fill="#facc15" />
                    <polygon points="0,16 2.1,0 0,2.4 -2.1,0" fill="rgba(255,255,255,0.28)" />
                    <circle cx="0" cy="0" r="2.2" fill="#070811" stroke="#facc15" strokeWidth="0.7" />
                  </g>

                  {/* 12 Interactive Constellation Pins */}
                  {compassNodes.map(({ node, completed, x, y }) => {
                    const isSelected = selectedCompassEntry.node.id === node.id;
                    return (
                      <g
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Constellation ${node.index}: ${node.title} (${completed ? 'Charted' : 'Uncharted'})`}
                        onClick={() => {
                          soundEngine.playStarNote(completed ? 3 : 0);
                          setSelectedCompassId(node.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            soundEngine.playStarNote(completed ? 3 : 0);
                            setSelectedCompassId(node.id);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle
                            cx={x}
                            cy={y}
                            r="5.3"
                            fill="none"
                            stroke="#fef08a"
                            strokeWidth="0.55"
                            strokeDasharray="1.2 1.1"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 3.2 : completed ? 2.5 : 2.1}
                          fill={completed ? '#facc15' : '#0a0b14'}
                          stroke={completed ? '#fef9c3' : 'rgba(255,255,255,0.6)'}
                          strokeWidth={completed ? '0.65' : '0.55'}
                        />
                        <text
                          x={x}
                          y={y + 0.9}
                          textAnchor="middle"
                          fontSize="2.2"
                          fontWeight="700"
                          fill={completed ? '#0a0a0a' : '#e4e4e7'}
                        >
                          {node.index}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Right: Constellation Bearing Readout & 12-Node Matrix */}
              <div className="space-y-3.5">
                <div className="bg-[#0e101d]/90 border border-[#facc15]/55 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                      #{selectedCompassEntry.node.index} · {selectedCompassEntry.node.bearingDeg}° Bearing ·{' '}
                      {selectedCompassEntry.node.latinName}
                    </span>
                    <span
                      className={`font-type text-[9px] font-bold uppercase px-2 py-0.5 border ${
                        selectedCompassEntry.completed
                          ? 'bg-[#facc15] text-[#0a0a0a] border-[#0a0a0a]'
                          : 'bg-black/60 text-[#d4d4d4] border-white/25'
                      }`}
                    >
                      {selectedCompassEntry.completed ? 'Charted ✓' : 'Awaiting'}
                    </span>
                  </div>
                  <h4 className="font-hand font-bold text-3xl leading-none text-[#fffefa] m-0">
                    {selectedCompassEntry.node.title}
                  </h4>
                  <p className="font-type text-[11.5px] leading-relaxed text-[#e4e4e7] m-0">
                    {formatCompassCycleNote(selectedCompassEntry.node.cycleNote, countdownMode)}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigateFromCompassNode(selectedCompassEntry.node)
                      }
                      className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer hover:bg-[#fef08a]"
                    >
                      {selectedCompassEntry.node.skyConstellationId
                        ? 'Jump & Shine in Sky →'
                        : `Go to ${unitPrefix} ${selectedCompassEntry.node.roadDay} Road Card →`}
                    </button>
                  </div>
                </div>

                {/* All 12 Constellations Progress Grid */}
                <div>
                  <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#e5e5e5] mb-1.5">
                    All 12 Navigational Constellations
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {compassNodes.map(({ node, completed }) => {
                      const isSelected = selectedCompassEntry.node.id === node.id;
                      return (
                        <button
                          key={`grid-${node.id}`}
                          type="button"
                          onClick={() => {
                            soundEngine.playStarNote(completed ? 3 : 0);
                            setSelectedCompassId(node.id);
                          }}
                          className={`text-left p-2 border cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#facc15]/20 border-[#facc15] text-[#fef9c3]'
                              : completed
                              ? 'bg-[#0c0e18] border-[#facc15]/45 text-[#fffefa] hover:border-[#facc15]'
                              : 'bg-[#06070d] border-white/25 text-[#e5e5e5] hover:border-white/55 hover:text-[#fffefa]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-type text-[8.5px] uppercase tracking-wider">
                            <span className={completed ? 'text-[#facc15]' : 'text-[#d4d4d4]'}>
                              #{node.index} · {node.bearingDeg}°
                            </span>
                            <span>{completed ? '✦' : '○'}</span>
                          </div>
                          <span className="block font-hand font-bold text-base leading-tight truncate mt-0.5">
                            {node.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
