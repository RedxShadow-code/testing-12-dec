import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CONSTELLATIONS,
  CONSTELLATIONS_UPDATED_EVENT,
  CONSTELLATION_DISCOVERY_TIMES_KEY,
  CONSTELLATION_MEMORIES_STORAGE_KEY,
  CONSTELLATION_MEMORIES_UPDATED_EVENT,
  CONSTELLATION_SHINE_EVENT,
  CONSTELLATION_STORAGE_KEY,
  formatConstellationUnlockLabel,
  isConstellationAvailable,
  loadConnectedStarIds,
  loadConstellationMemories,
  loadDiscoveryTimestamps,
  recordDiscoveryTimestamp,
  saveConnectedStarIds,
  saveConstellationMemory,
  triggerConstellationShine,
  type ConstellationDef,
  type ConstellationMemory,
} from '../lib/constellations';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCountdownUnit,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { PadlockSvg, PaperTearPadlockCard } from './PaperMotifs';
import type { StoryShareInput } from './SecretTelegramToast';

/**
 * Builds an organic, hand-sketched SVG vector path string (`d`) across all edges
 * of a constellation, using deterministic quadratic Bézier curves so lines look
 * hand-drawn in ink/chalk rather than rigid geometric rules.
 */
function buildHandDrawnVectorPath(
  edges: Array<[number, number]>,
  points: Array<{ cx: number; cy: number }>,
  variant: 'primary' | 'sketch'
): string {
  return edges
    .map(([aIdx, bIdx], idx) => {
      const a = points[aIdx];
      const b = points[bIdx];
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const sign = idx % 2 === 0 ? 1 : -1;
      const bow = (variant === 'primary' ? 3.2 : -2.6) * sign;
      const endJitter = variant === 'sketch' ? 1.1 * sign : 0;

      const qx = (a.cx + b.cx) / 2 + nx * bow;
      const qy = (a.cy + b.cy) / 2 + ny * bow;
      return `M ${(a.cx + endJitter).toFixed(2)} ${(a.cy - endJitter).toFixed(
        2
      )} Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${(b.cx - endJitter).toFixed(
        2
      )} ${(b.cy + endJitter).toFixed(2)}`;
    })
    .join(' ');
}

function formatDiscoveredTimestamp(ts: number): string {
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

function toLocalDateIso(ts: number): string {
  const dt = new Date(ts);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateIsoLabel(dateIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    return new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function buildSingleEdgePath(
  a: { cx: number; cy: number },
  b: { cx: number; cy: number },
  idx: number
): string {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const sign = idx % 2 === 0 ? 1 : -1;
  const qx = (a.cx + b.cx) / 2 + nx * 3.2 * sign;
  const qy = (a.cy + b.cy) / 2 + ny * 3.2 * sign;
  return `M ${a.cx.toFixed(2)} ${a.cy.toFixed(2)} Q ${qx.toFixed(
    2
  )} ${qy.toFixed(2)} ${b.cx.toFixed(2)} ${b.cy.toFixed(2)}`;
}

function MiniConstellationDiagram({
  constellation,
  connectedSet,
  unlocked,
  shining,
  onToggleStar,
}: {
  constellation: ConstellationDef;
  connectedSet: Set<string>;
  unlocked: boolean;
  shining: boolean;
  onToggleStar?: (starId: string, constellation: ConstellationDef) => void;
}) {
  const filterId = useId();
  const glowGradId = useId();
  const [hoveredStarId, setHoveredStarId] = useState<string | null>(null);

  const { points, primaryPath, sketchPath, edgePaths } = useMemo(() => {
    const xs = constellation.stars.map((s) => s.xPct);
    const ys = constellation.stars.map((s) => s.yPct);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);

    const pts = constellation.stars.map((s) => ({
      cx: 18 + ((s.xPct - minX) / spanX) * 64,
      cy: 18 + ((s.yPct - minY) / spanY) * 64,
    }));

    const ePaths = constellation.edges.map(([aIdx, bIdx], idx) => ({
      aIdx,
      bIdx,
      bothConnected:
        connectedSet.has(constellation.stars[aIdx].id) &&
        connectedSet.has(constellation.stars[bIdx].id),
      d: buildSingleEdgePath(pts[aIdx], pts[bIdx], idx),
    }));

    return {
      points: pts,
      primaryPath: buildHandDrawnVectorPath(constellation.edges, pts, 'primary'),
      sketchPath: buildHandDrawnVectorPath(constellation.edges, pts, 'sketch'),
      edgePaths: ePaths,
    };
  }, [constellation, connectedSet]);

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${constellation.title} star diagram`}
      className={`w-20 h-20 shrink-0 bg-[#050505] border-2 transition-shadow duration-300 ${
        shining
          ? 'border-[#facc15] shadow-[0_0_18px_rgba(250,204,21,0.7)]'
          : 'border-[#0a0a0a]'
      }`}
    >
      <defs>
        <filter id={filterId} x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.09"
            numOctaves="2"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="1.8"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <radialGradient id={glowGradId}>
          <stop offset="0%" stopColor="#fef9c3" stopOpacity="1" />
          <stop offset="45%" stopColor="#facc15" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Persistent hand-drawn vector path appears after all stars are connected, plus dashed proximity guide paths on partial / hover */}
      {unlocked ? (
        <g filter={`url(#${filterId})`}>
          <path
            d={sketchPath}
            fill="none"
            stroke={shining ? 'rgba(254, 240, 138, 0.55)' : 'rgba(250, 204, 21, 0.34)'}
            strokeWidth={shining ? '2.4' : '1.6'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={primaryPath}
            fill="none"
            stroke={shining ? '#fef9c3' : '#facc15'}
            strokeWidth={shining ? '3.1' : '2.45'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <g>
          {edgePaths.map((edge, idx) => {
            const sa = constellation.stars[edge.aIdx];
            const sb = constellation.stars[edge.bIdx];
            const isGuideEdge =
              hoveredStarId === sa.id ||
              hoveredStarId === sb.id ||
              connectedSet.has(sa.id) ||
              connectedSet.has(sb.id);
            if (edge.bothConnected) {
              return (
                <path
                  key={`lit-edge-${idx}`}
                  d={edge.d}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              );
            }
            if (!isGuideEdge && !shining) return null;
            return (
              <path
                key={`guide-edge-${idx}`}
                d={edge.d}
                fill="none"
                stroke={
                  hoveredStarId === sa.id || hoveredStarId === sb.id
                    ? '#fef08a'
                    : 'rgba(250, 204, 21, 0.58)'
                }
                strokeWidth={hoveredStarId ? '1.8' : '1.3'}
                strokeDasharray="4 3"
                strokeLinecap="round"
                className="anim-guide-dash"
              />
            );
          })}
        </g>
      )}

      {/* Golden Stardust Trail Animation Sequence between connected stars when Shine is toggled */}
      {shining &&
        edgePaths.map((edge, idx) => {
          if (!unlocked && !edge.bothConnected) return null;
          const startDelay = idx * 0.38;
          return (
            <g key={`stardust-${constellation.id}-${idx}`}>
              {/* Traveling golden ribbon shimmer along edge */}
              <path
                d={edge.d}
                fill="none"
                stroke="#fef9c3"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeOpacity="0.85"
                pathLength={100}
                strokeDasharray="24 76"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="100"
                  to="-100"
                  dur="1.7s"
                  begin={`${startDelay}s`}
                  repeatCount="indefinite"
                />
              </path>

              {/* Soft outer stardust halo gliding from star A to star B */}
              <circle r="6.8" fill={`url(#${glowGradId})`} opacity="0">
                <animateMotion
                  dur="1.7s"
                  begin={`${startDelay}s`}
                  repeatCount="indefinite"
                  path={edge.d}
                />
                <animate
                  attributeName="opacity"
                  values="0;0.95;0.95;0"
                  keyTimes="0;0.15;0.85;1"
                  dur="1.7s"
                  begin={`${startDelay}s`}
                  repeatCount="indefinite"
                />
              </circle>

              {/* Leading bright stardust comet core */}
              <circle r="2.5" fill="#fef9c3" opacity="0">
                <animateMotion
                  dur="1.7s"
                  begin={`${startDelay}s`}
                  repeatCount="indefinite"
                  path={edge.d}
                />
                <animate
                  attributeName="opacity"
                  values="0;1;1;0"
                  keyTimes="0;0.12;0.88;1"
                  dur="1.7s"
                  begin={`${startDelay}s`}
                  repeatCount="indefinite"
                />
              </circle>

              {/* Trailing golden ember speck */}
              <circle r="1.45" fill="#facc15" opacity="0">
                <animateMotion
                  dur="1.7s"
                  begin={`${(startDelay + 0.14).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={edge.d}
                />
                <animate
                  attributeName="opacity"
                  values="0;0.85;0.7;0"
                  keyTimes="0;0.18;0.82;1"
                  dur="1.7s"
                  begin={`${(startDelay + 0.14).toFixed(2)}s`}
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          );
        })}

      {/* Interactive Star nodes with generous hit area, hover-scaling & neighbor guide rings */}
      {constellation.stars.map((s, idx) => {
        const { cx, cy } = points[idx];
        const lit = connectedSet.has(s.id);
        const isHovered = hoveredStarId === s.id;
        const isNeighborTarget =
          hoveredStarId !== null &&
          !lit &&
          constellation.edges.some(([a, b]) => {
            const sa = constellation.stars[a];
            const sb = constellation.stars[b];
            return (
              (sa.id === hoveredStarId && sb.id === s.id) ||
              (sb.id === hoveredStarId && sa.id === s.id)
            );
          });
        return (
          <g
            key={s.id}
            onPointerEnter={() => setHoveredStarId(s.id)}
            onPointerLeave={() =>
              setHoveredStarId((cur) => (cur === s.id ? null : cur))
            }
            onClick={(e) => {
              if (!onToggleStar) return;
              e.stopPropagation();
              onToggleStar(s.id, constellation);
            }}
            style={{
              transformBox: 'fill-box',
              transformOrigin: 'center',
              transform: isHovered
                ? 'scale(1.36)'
                : isNeighborTarget
                ? 'scale(1.18)'
                : 'scale(1)',
              transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={onToggleStar ? 'cursor-pointer' : undefined}
          >
            {/* Expanded invisible SVG hit-detection circle */}
            <circle cx={cx} cy={cy} r={11.5} fill="transparent" />
            {(unlocked || shining || isHovered || isNeighborTarget) && (
              <circle
                cx={cx}
                cy={cy}
                r={shining ? 10.5 : isHovered ? 9 : 7}
                fill={
                  shining || isHovered
                    ? 'rgba(254, 240, 138, 0.42)'
                    : 'rgba(250, 204, 21, 0.2)'
                }
                stroke={isNeighborTarget ? '#fef08a' : undefined}
                strokeWidth={isNeighborTarget ? '1.1' : undefined}
                strokeDasharray={isNeighborTarget ? '2.5 2' : undefined}
              >
                {shining && (
                  <animate
                    attributeName="r"
                    values="8;13;8"
                    dur="1.5s"
                    begin={`${idx * 0.25}s`}
                    repeatCount="indefinite"
                  />
                )}
              </circle>
            )}
            <circle
              cx={cx}
              cy={cy}
              r={shining ? 5.2 : isHovered ? 4.6 : unlocked ? 4.1 : lit ? 3.5 : 2.6}
              fill={
                shining || isHovered
                  ? '#fef9c3'
                  : unlocked
                  ? '#fef08a'
                  : lit
                  ? '#facc15'
                  : 'rgba(255, 255, 255, 0.72)'
              }
            />
          </g>
        );
      })}
    </svg>
  );
}

export function ConstellationJournal({
  locked = true,
  daysLeft = 12,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  hostUnlockAll = false,
  hostActuallySealed = false,
  onShareToStory,
}: {
  locked?: boolean;
  daysLeft?: number;
  countdownMode?: CountdownMode;
  hostUnlockAll?: boolean;
  hostActuallySealed?: boolean;
  onShareToStory?: (payload: StoryShareInput) => void;
}) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const effectiveLocked = hostUnlockAll ? false : locked;
  const { ref: stageRef, entered } = useSceneReveal<HTMLElement>(0.06);
  const [connectedIds, setConnectedIds] = useState<string[]>(() =>
    loadConnectedStarIds()
  );
  const [discoveryTimes, setDiscoveryTimes] = useState<Record<string, number>>(
    () => loadDiscoveryTimestamps()
  );
  const [openLoreIds, setOpenLoreIds] = useState<Record<string, boolean>>({});
  const [memories, setMemories] = useState<Record<string, ConstellationMemory>>(
    () => loadConstellationMemories()
  );
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [memoryNoteDrafts, setMemoryNoteDrafts] = useState<Record<string, string>>(
    {}
  );
  const [memoryDateDrafts, setMemoryDateDrafts] = useState<Record<string, string>>(
    {}
  );
  const [starChartOpen, setStarChartOpen] = useState(false);
  const [chartHoveredStarId, setChartHoveredStarId] = useState<string | null>(null);
  const [shiningId, setShiningId] = useState<string | null>(null);
  const shineTimeoutRef = useRef<number | null>(null);
  const chartFilterId = useId();

  // Backfill exact timestamp once if a constellation was already completed prior to tracking
  useEffect(() => {
    const set = new Set(connectedIds);
    let updated: Record<string, number> | null = null;
    for (const c of CONSTELLATIONS) {
      if (c.stars.every((s) => set.has(s.id)) && !discoveryTimes[c.id]) {
        updated = recordDiscoveryTimestamp(c.id, Date.now());
      }
    }
    if (updated) {
      setDiscoveryTimes({ ...updated });
    }
  }, [connectedIds, discoveryTimes]);

  useEffect(() => {
    const syncFromEvent = (e: Event) => {
      const custom = e as CustomEvent<string[]>;
      const next = Array.isArray(custom.detail)
        ? custom.detail
        : loadConnectedStarIds();
      setConnectedIds(next);
      setDiscoveryTimes(loadDiscoveryTimestamps());
    };
    const syncMemoriesFromEvent = (e: Event) => {
      const custom = e as CustomEvent<Record<string, ConstellationMemory>>;
      if (custom.detail && typeof custom.detail === 'object') {
        setMemories({ ...custom.detail });
      } else {
        setMemories(loadConstellationMemories());
      }
    };
    const syncFromStorage = (e: StorageEvent) => {
      if (
        e.key === CONSTELLATION_STORAGE_KEY ||
        e.key === CONSTELLATION_DISCOVERY_TIMES_KEY
      ) {
        setConnectedIds(loadConnectedStarIds());
        setDiscoveryTimes(loadDiscoveryTimestamps());
      }
      if (e.key === CONSTELLATION_MEMORIES_STORAGE_KEY) {
        setMemories(loadConstellationMemories());
      }
    };
    const syncShine = (e: Event) => {
      const detail = (
        e as CustomEvent<{ constellationId: string | null; until: number }>
      ).detail;
      if (shineTimeoutRef.current !== null) {
        window.clearTimeout(shineTimeoutRef.current);
        shineTimeoutRef.current = null;
      }
      const nextId = detail?.constellationId ?? null;
      setShiningId(nextId);
      if (nextId) {
        shineTimeoutRef.current = window.setTimeout(() => {
          setShiningId((cur) => (cur === nextId ? null : cur));
          shineTimeoutRef.current = null;
        }, 5000);
      }
    };

    window.addEventListener(CONSTELLATIONS_UPDATED_EVENT, syncFromEvent);
    window.addEventListener(
      CONSTELLATION_MEMORIES_UPDATED_EVENT,
      syncMemoriesFromEvent
    );
    window.addEventListener('storage', syncFromStorage);
    window.addEventListener(CONSTELLATION_SHINE_EVENT, syncShine);
    return () => {
      window.removeEventListener(CONSTELLATIONS_UPDATED_EVENT, syncFromEvent);
      window.removeEventListener(
        CONSTELLATION_MEMORIES_UPDATED_EVENT,
        syncMemoriesFromEvent
      );
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener(CONSTELLATION_SHINE_EVENT, syncShine);
      if (shineTimeoutRef.current !== null) {
        window.clearTimeout(shineTimeoutRef.current);
      }
    };
  }, []);

  const connectedSet = useMemo(() => new Set(connectedIds), [connectedIds]);

  const availableCount = useMemo(
    () =>
      CONSTELLATIONS.filter(
        (c) => hostUnlockAll || isConstellationAvailable(c, daysLeft)
      ).length,
    [daysLeft, hostUnlockAll]
  );

  const discoveredCount = useMemo(
    () =>
      CONSTELLATIONS.filter(
        (c) =>
          (hostUnlockAll || isConstellationAvailable(c, daysLeft)) &&
          c.stars.every((s) => connectedSet.has(s.id))
      ).length,
    [connectedSet, daysLeft, hostUnlockAll]
  );

  const toggleLore = (id: string) => {
    soundEngine.playPaperTap();
    setOpenLoreIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleShine = (id: string) => {
    if (shiningId === id) {
      soundEngine.playPaperTap();
      triggerConstellationShine(null);
    } else {
      soundEngine.playCelestialChime();
      triggerConstellationShine(id);
    }
  };

  const handleToggleStar = (starId: string, constellation: ConstellationDef) => {
    if (!hostUnlockAll && !isConstellationAvailable(constellation, daysLeft)) {
      soundEngine.playLockRattle();
      return;
    }
    if (connectedSet.has(starId)) {
      soundEngine.playStarNote(2);
      return;
    }
    const next = [...connectedIds, starId];
    setConnectedIds(next);
    const litCount = constellation.stars.filter((s) =>
      next.includes(s.id)
    ).length;
    if (litCount === constellation.stars.length) {
      const nowTs = Date.now();
      const updatedTimes = recordDiscoveryTimestamp(constellation.id, nowTs);
      setDiscoveryTimes({ ...updatedTimes });
      setMemoryDateDrafts((prev) => ({
        ...prev,
        [constellation.id]: prev[constellation.id] || toLocalDateIso(nowTs),
      }));
      soundEngine.playCelestialChime();
      triggerConstellationShine(constellation.id);
    } else {
      soundEngine.playStarNote(litCount - 1);
    }
    saveConnectedStarIds(next);
  };

  const openMemoryEditor = (constellationId: string, discoveredAt?: number) => {
    soundEngine.playPaperTap();
    const existing = memories[constellationId];
    const defaultDateIso =
      existing?.dateIso || toLocalDateIso(discoveredAt ?? Date.now());
    setMemoryNoteDrafts((prev) => ({
      ...prev,
      [constellationId]: existing?.note ?? prev[constellationId] ?? '',
    }));
    setMemoryDateDrafts((prev) => ({
      ...prev,
      [constellationId]: prev[constellationId] || defaultDateIso,
    }));
    setEditingMemoryId(constellationId);
  };

  const handleSaveMemory = (
    e: React.FormEvent,
    constellationId: string,
    discoveredAt?: number
  ) => {
    e.preventDefault();
    const rawNote = (memoryNoteDrafts[constellationId] ?? '').trim();
    if (!rawNote) return;
    const dateIso =
      memoryDateDrafts[constellationId] ||
      toLocalDateIso(discoveredAt ?? Date.now());
    const existing = memories[constellationId];
    const now = Date.now();
    const nextMap = saveConstellationMemory(constellationId, {
      note: rawNote.slice(0, 220),
      dateIso,
      dateLabel: formatDateIsoLabel(dateIso),
      pinnedAt: existing?.pinnedAt ?? now,
      updatedAt: now,
    });
    soundEngine.playInkThump();
    setMemories({ ...nextMap });
    setEditingMemoryId(null);
  };

  const handleUnpinMemory = (constellationId: string) => {
    soundEngine.playPaperTap();
    const nextMap = saveConstellationMemory(constellationId, null);
    setMemories({ ...nextMap });
    setEditingMemoryId((cur) => (cur === constellationId ? null : cur));
  };

  return (
    <section
      ref={stageRef}
      aria-label="Constellation Journal"
      className={`scene-stage ${
        entered ? 'is-entered' : ''
      } relative z-10 max-w-[960px] mx-auto px-5 pt-2 pb-12`}
    >
      {effectiveLocked ? (
        <PaperTearPadlockCard
          eyebrow="Observatory Ledger · Sealed by Host"
          title="Constellation Journal Is Sealed"
          description="Star charts, back-stories, and pinned constellation memories are tucked behind a brass padlock. Only the host can lift this seal from the Admin Panel."
          sealLabel="Padlock Active · Host Controlled"
          secondaryMeta={
            countdownMode === '12-hour'
              ? '3-Hour Sky Schedule: Hours 12 → 9 → 6 → 3'
              : '3-Day Sky Schedule: Days 12 → 9 → 6 → 3'
          }
          onRattle={() => soundEngine.playLockRattle()}
        />
      ) : (
        <div className="paper-card-strong border-[3px] border-[#0a0a0a] p-5 sm:p-7 text-left text-[#0a0a0a] relative">
          <i className="paper-tape" />

          {hostUnlockAll && (
            <div className="mb-4 bg-[#fef08a] border-2 border-[#0a0a0a] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-type text-[10.5px] font-bold text-[#0a0a0a]">
              <span>✦ HOST WORK MODE · ALL 4 CONSTELLATIONS &amp; MEMORY PINS OPEN</span>
              {hostActuallySealed && (
                <span className="bg-[#0a0a0a] text-[#facc15] px-2 py-0.5 text-[9px] uppercase">
                  Visitors See Padlock 🔒
                </span>
              )}
            </div>
          )}

        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-2 border-dashed border-[#0a0a0a]/25">
          <div>
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.22em] text-[#991b1b]">
              Night Sky Field Notes · Observatory Ledger
            </span>
            <h2 className="font-hand font-bold text-[clamp(2.3rem,7vw,3.5rem)] leading-none text-[#0a0a0a] mt-1 m-0">
              Constellation Journal
            </h2>
            <p className="font-hand font-bold text-xl text-[#262626] mt-1 m-0">
              Click the pulsing stars in the open black sky above to record each pattern, inspect its Lore, or trigger Shine to spotlight its stars.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 bg-[#0a0a0a] text-[#fef08a] px-3 py-1.5 font-type text-[11px] font-bold uppercase tracking-wider">
              <span>✦</span>
              <span>
                {discoveredCount} / {CONSTELLATIONS.length} Charted
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setStarChartOpen((v) => !v);
              }}
              aria-expanded={starChartOpen}
              className={`border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer transition-colors ${
                starChartOpen
                  ? 'bg-[#facc15] text-[#0a0a0a]'
                  : 'bg-[#fefce8] text-[#0a0a0a] hover:bg-[#facc15]'
              }`}
            >
              {starChartOpen ? '✧ Close Star Chart' : '✧ Star Chart'}
            </button>
            {connectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setOpenLoreIds({});
                  triggerConstellationShine(null);
                  saveConnectedStarIds([]);
                }}
                className="bg-white border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer hover:bg-[#fef2f2]"
              >
                Clear Sky
              </button>
            )}
          </div>
        </div>

        {/* Light Hand-Drawn Vector Star Chart Story Arc Overlay */}
        {starChartOpen && (
          <div className="mt-5 bg-[#fcf8ec] border-2 border-[#0a0a0a] p-4 sm:p-5 relative shadow-[4px_4px_0_#0a0a0a] anim-treat-pop">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-dashed border-[#0a0a0a]/25">
              <div>
                <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
                  Celestial Story Arc · Hand-Drawn Vector Atlas
                </span>
                <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] m-0">
                  How the four birthday constellations weave one midnight journey
                </p>
              </div>
              <span className="font-type text-[9.5px] font-bold uppercase tracking-wider text-[#171717]">
                Hover stars for dashed guide paths · Click stars to connect
              </span>
            </div>

            <div className="relative w-full aspect-[16/9] sm:aspect-[2/1] bg-[#fffefa] border border-[#0a0a0a]/30 overflow-hidden">
              <svg
                viewBox="0 0 800 400"
                className="w-full h-full block"
                aria-label="Hand-drawn celestial story arc vector map"
              >
                <defs>
                  <filter
                    id={chartFilterId}
                    x="-10%"
                    y="-10%"
                    width="120%"
                    height="120%"
                  >
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.035"
                      numOctaves="2"
                      result="sketchNoise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="sketchNoise"
                      scale="2.1"
                    />
                  </filter>
                </defs>

                {/* Faint parchment latitude / meridian drafting lines */}
                <g stroke="rgba(10,10,10,0.08)" strokeWidth="1" fill="none">
                  <ellipse cx="400" cy="200" rx="330" ry="155" strokeDasharray="5 6" />
                  <ellipse cx="400" cy="200" rx="210" ry="98" strokeDasharray="3 5" />
                  <line x1="40" y1="200" x2="760" y2="200" />
                  <line x1="400" y1="25" x2="400" y2="375" />
                </g>

                {/* Sweeping Hand-Drawn Story Arc connecting Chapters I -> II -> III -> IV */}
                <g filter={`url(#${chartFilterId})`}>
                  <path
                    d="M 110 290 Q 210 155, 315 165 T 505 245 T 690 115"
                    fill="none"
                    stroke="rgba(153, 27, 27, 0.35)"
                    strokeWidth="2.5"
                    strokeDasharray="7 6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 110 293 Q 212 160, 315 168 T 505 248 T 690 118"
                    fill="none"
                    stroke="rgba(202, 138, 4, 0.45)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>

                {/* Hand-drawn Constellation Figures along the Celestial Story Arc */}
                {(() => {
                  const anchors = [
                    { cx: 110, cy: 290, ch: 'I · Crown Above the Table' },
                    { cx: 315, cy: 165, ch: 'II · Warmth in the Cup' },
                    { cx: 505, cy: 245, ch: 'III · Counting the Flame' },
                    { cx: 690, cy: 115, ch: 'IV · Sunflower Turning Home' },
                  ];

                  return CONSTELLATIONS.map((c, idx) => {
                    const anchor = anchors[idx] || anchors[0];
                    const litCount = c.stars.filter((s) =>
                      connectedSet.has(s.id)
                    ).length;
                    const unlocked = litCount === c.stars.length;
                    const isShining = shiningId === c.id;

                    const xs = c.stars.map((s) => s.xPct);
                    const ys = c.stars.map((s) => s.yPct);
                    const minX = Math.min(...xs);
                    const maxX = Math.max(...xs);
                    const minY = Math.min(...ys);
                    const maxY = Math.max(...ys);
                    const span = Math.max(maxX - minX, maxY - minY, 4);

                    const pts = c.stars.map((s) => ({
                      x: anchor.cx + ((s.xPct - (minX + maxX) / 2) / span) * 62,
                      y: anchor.cy + ((s.yPct - (minY + maxY) / 2) / span) * 52,
                    }));

                    return (
                      <g
                        key={`sc-${c.id}`}
                        className="cursor-pointer"
                        onClick={() => toggleShine(c.id)}
                      >
                        <circle
                          cx={anchor.cx}
                          cy={anchor.cy}
                          r={isShining ? 48 : 40}
                          fill={
                            isShining
                              ? 'rgba(250, 204, 21, 0.25)'
                              : unlocked
                              ? 'rgba(254, 240, 138, 0.28)'
                              : 'rgba(10, 10, 10, 0.03)'
                          }
                          stroke={
                            isShining
                              ? '#dc2626'
                              : unlocked
                              ? '#ca8a04'
                              : 'rgba(10, 10, 10, 0.22)'
                          }
                          strokeWidth={isShining ? '2' : '1.2'}
                          strokeDasharray={unlocked ? undefined : '4 4'}
                        />

                        <g filter={`url(#${chartFilterId})`}>
                          {c.edges.map(([aIdx, bIdx], eIdx) => {
                            const sa = c.stars[aIdx];
                            const sb = c.stars[bIdx];
                            const aLit = connectedSet.has(sa.id);
                            const bLit = connectedSet.has(sb.id);
                            const edgeDone = aLit && bLit;
                            const isGuideActive =
                              !edgeDone &&
                              (chartHoveredStarId === sa.id ||
                                chartHoveredStarId === sb.id ||
                                aLit ||
                                bLit);
                            const isHoverGuide =
                              !edgeDone &&
                              (chartHoveredStarId === sa.id ||
                                chartHoveredStarId === sb.id);
                            return (
                              <line
                                key={`sc-e-${c.id}-${eIdx}`}
                                x1={pts[aIdx].x}
                                y1={pts[aIdx].y}
                                x2={pts[bIdx].x}
                                y2={pts[bIdx].y}
                                stroke={
                                  edgeDone
                                    ? '#991b1b'
                                    : isHoverGuide
                                    ? '#dc2626'
                                    : isGuideActive
                                    ? 'rgba(153, 27, 27, 0.55)'
                                    : 'rgba(10, 10, 10, 0.25)'
                                }
                                strokeWidth={
                                  edgeDone
                                    ? '2.5'
                                    : isHoverGuide
                                    ? '2.2'
                                    : isGuideActive
                                    ? '1.7'
                                    : '1.3'
                                }
                                strokeDasharray={
                                  edgeDone
                                    ? undefined
                                    : isGuideActive
                                    ? '4 3'
                                    : '3 3'
                                }
                                strokeLinecap="round"
                                className={
                                  isGuideActive ? 'anim-guide-dash' : undefined
                                }
                              />
                            );
                          })}
                        </g>

                        {pts.map((pt, pIdx) => {
                          const star = c.stars[pIdx];
                          const starLit = connectedSet.has(star.id);
                          const isHovered = chartHoveredStarId === star.id;
                          const isNeighborTarget =
                            chartHoveredStarId !== null &&
                            !starLit &&
                            c.edges.some(([a, b]) => {
                              const sa = c.stars[a];
                              const sb = c.stars[b];
                              return (
                                (sa.id === chartHoveredStarId &&
                                  sb.id === star.id) ||
                                (sb.id === chartHoveredStarId &&
                                  sa.id === star.id)
                              );
                            });

                          return (
                            <g
                              key={`sc-p-${c.id}-${pIdx}`}
                              onPointerEnter={() =>
                                setChartHoveredStarId(star.id)
                              }
                              onPointerLeave={() =>
                                setChartHoveredStarId((cur) =>
                                  cur === star.id ? null : cur
                                )
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleStar(star.id, c);
                              }}
                              style={{
                                transformBox: 'fill-box',
                                transformOrigin: 'center',
                                transform: isHovered
                                  ? 'scale(1.42)'
                                  : isNeighborTarget
                                  ? 'scale(1.22)'
                                  : 'scale(1)',
                                transition:
                                  'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                              }}
                              className="cursor-pointer"
                            >
                              {/* Expanded invisible hit-detection area */}
                              <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                              {(isHovered || isNeighborTarget) && (
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r={9.5}
                                  fill="rgba(250, 204, 21, 0.28)"
                                  stroke="#dc2626"
                                  strokeWidth="1.2"
                                  strokeDasharray={
                                    isNeighborTarget ? '2.5 2' : undefined
                                  }
                                />
                              )}
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={
                                  isHovered
                                    ? 5.2
                                    : unlocked || starLit
                                    ? 4.4
                                    : 3.3
                                }
                                fill={
                                  isHovered
                                    ? '#fef08a'
                                    : starLit
                                    ? '#facc15'
                                    : '#e5e5e5'
                                }
                                stroke="#0a0a0a"
                                strokeWidth="1.35"
                              />
                            </g>
                          );
                        })}

                        <text
                          x={anchor.cx}
                          y={anchor.cy + 58}
                          textAnchor="middle"
                          fill="#991b1b"
                          fontFamily="Courier Prime, monospace"
                          fontSize="10"
                          fontWeight="bold"
                        >
                          {anchor.ch}
                        </text>
                        <text
                          x={anchor.cx}
                          y={anchor.cy + 74}
                          textAnchor="middle"
                          fill="#0a0a0a"
                          fontFamily="Caveat, cursive"
                          fontSize="19"
                          fontWeight="bold"
                        >
                          {c.title}
                        </text>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>
          </div>
        )}

        {/* 3-Unit Star Release Schedule Strip */}
        <div className="mt-4 bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              ✦ {countdownMode === '12-hour'
                ? '3-Hour Celestial Release · 1 Star Every 3 Hours'
                : '3-Day Celestial Release · 1 Star Every 3 Days'}{' '}
              ({availableCount}/4 Awake)
            </span>
            <span className="font-type text-[9.5px] font-bold uppercase text-[#262626]">
              {countdownMode === '12-hour' ? 'Hours 12 → 9 → 6 → 3' : 'Days 12 → 9 → 6 → 3'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CONSTELLATIONS.map((c, idx) => {
              const awake = hostUnlockAll || isConstellationAvailable(c, daysLeft);
              const done = awake && c.stars.every((s) => connectedSet.has(s.id));
              return (
                <div
                  key={`sched-${c.id}`}
                  className={`border px-2.5 py-1.5 font-type text-[10px] flex items-center justify-between gap-1.5 ${
                    done
                      ? 'bg-[#facc15] border-[#0a0a0a] text-[#0a0a0a] font-bold'
                      : awake
                      ? 'bg-white border-[#0a0a0a] text-[#0a0a0a]'
                      : 'bg-[#f5f3ec] border-[#0a0a0a]/30 text-[#525252]'
                  }`}
                >
                  <span className="truncate">
                    {done ? '✦' : awake ? '✧' : '🔒'} Star {idx + 1}
                  </span>
                  <span className="text-[9px] font-bold uppercase shrink-0">
                    {unitPrefix} {c.unlockDaysLeft}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* All-Charted Celebration Strip */}
        {discoveredCount === CONSTELLATIONS.length && (
          <div className="mt-4 bg-[#fefce8] border-2 border-[#0a0a0a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-hand font-bold text-2xl text-[#0a0a0a]">
              ✦ Every midnight constellation above Table No. 27 is now charted in your journal.
            </span>
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              Complete Sky Map
            </span>
          </div>
        )}

        {/* Grid of Journal Entries */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
          {CONSTELLATIONS.map((c, idx) => {
            const available =
              hostUnlockAll || isConstellationAvailable(c, daysLeft);
            const litCount = available
              ? c.stars.filter((s) => connectedSet.has(s.id)).length
              : 0;
            const unlocked = available && litCount === c.stars.length;
            const loreOpen = available && Boolean(openLoreIds[c.id]);
            const isShining = available && shiningId === c.id;
            const discoveredAt = discoveryTimes[c.id];
            const waitDays = Math.max(0, daysLeft - c.unlockDaysLeft);

            return (
              <article
                key={c.id}
                style={{
                  transform: `rotate(${idx % 2 === 0 ? '-0.45deg' : '0.45deg'})`,
                }}
                className={`border-2 border-[#0a0a0a] p-4 flex flex-col justify-between gap-3 transition-all ${
                  isShining
                    ? 'bg-[#fefce8] shadow-[4px_4px_0_#facc15]'
                    : unlocked
                    ? 'bg-[#fffefa] shadow-[3px_3px_0_#0a0a0a]'
                    : 'bg-[#f7f5ee]/80 border-dashed opacity-90'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <MiniConstellationDiagram
                    constellation={c}
                    connectedSet={available ? connectedSet : new Set()}
                    unlocked={unlocked}
                    shining={isShining}
                    onToggleStar={available ? handleToggleStar : undefined}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#404040]">
                        {c.sector}
                      </span>
                      {!available ? (
                        <span className="inline-flex items-center gap-1 font-type text-[9.5px] font-bold uppercase tracking-wider text-[#991b1b]">
                          <span className="inline-block w-3.5 h-3.5">
                            <PadlockSvg unlocked={false} rattle={false} />
                          </span>
                          <span>Opens {unitPrefix} {c.unlockDaysLeft}</span>
                        </span>
                      ) : unlocked ? (
                        <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                          ✦ Charted
                        </span>
                      ) : (
                        <span className="bg-white border border-[#0a0a0a]/55 px-1.5 py-0.5 font-type text-[9px] font-bold uppercase tracking-wider text-[#262626]">
                          {litCount}/{c.stars.length} Stars Lit
                        </span>
                      )}
                    </div>

                    {!available ? (
                      <>
                        <span className="block font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#525252] mt-1">
                          Scheduled Constellation · {formatConstellationUnlockLabel(c, countdownMode)}
                        </span>
                        <h3 className="font-hand font-bold text-2xl leading-tight text-[#262626] mt-0.5 m-0">
                          Awakens in {waitDays} {formatCountdownUnit(waitDays, countdownMode)}…
                        </h3>
                      </>
                    ) : unlocked ? (
                      <>
                        <span className="block font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] mt-1">
                          {c.latinName}
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5 m-0">
                          {c.title}
                        </h3>
                        {discoveredAt && (
                          <span className="block font-type text-[10px] text-[#262626] mt-1">
                            Discovered on {formatDiscoveredTimestamp(discoveredAt)}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="block font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#404040] mt-1">
                          Uncharted Pattern
                        </span>
                        <h3 className="font-hand font-bold text-2xl leading-tight text-[#262626] mt-0.5 m-0">
                          {litCount > 0
                            ? `${c.stars.length - litCount} more star${
                                c.stars.length - litCount === 1 ? '' : 's'
                              } to reveal its path…`
                            : 'Waiting to be connected in the sky…'}
                        </h3>
                      </>
                    )}
                  </div>
                </div>

                {unlocked ? (
                  <div className="pt-2.5 border-t border-dashed border-[#0a0a0a]/20 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-hand font-bold text-xl leading-snug text-[#0a0a0a] m-0 flex-1 min-w-[160px]">
                        “{c.whisper}”
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleShine(c.id)}
                          aria-pressed={isShining}
                          title="Glow these stars intensely in the sky for 5 seconds"
                          className={`border-2 border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all ${
                            isShining
                              ? 'bg-[#facc15] text-[#0a0a0a] shadow-[0_0_12px_rgba(250,204,21,0.8)]'
                              : 'bg-white text-[#0a0a0a] hover:bg-[#fef08a]'
                          }`}
                        >
                          {isShining ? '✧ Shining 5s' : '✧ Shine'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLore(c.id)}
                          aria-expanded={loreOpen}
                          className={`border-2 border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                            loreOpen
                              ? 'bg-[#0a0a0a] text-[#fef08a]'
                              : 'bg-[#fefce8] text-[#0a0a0a] hover:bg-[#facc15]'
                          }`}
                        >
                          {loreOpen ? '▾ Hide Lore' : '✦ Lore'}
                        </button>
                        {onShareToStory && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPaperTap();
                              const pinned = memories[c.id];
                              const quoteParts = [
                                pinned?.note?.trim() || c.whisper,
                                !pinned?.note && c.poem ? c.poem : '',
                              ].filter(Boolean);
                              onShareToStory({
                                title: `${c.title} (${c.latinName})`,
                                quote: quoteParts.join('\n\n'),
                                sender: 'Night Sky Observatory',
                                badge: 'CONSTELLATION JOURNAL',
                                dateLabel:
                                  pinned?.dateLabel ||
                                  (discoveredAt
                                    ? formatDateIsoLabel(toLocalDateIso(discoveredAt))
                                    : undefined),
                              });
                            }}
                            title="Export this constellation journal entry as an Instagram Story card"
                            className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            ↗ Share to Story
                          </button>
                        )}
                      </div>
                    </div>

                    {loreOpen && (
                      <div className="bg-[#fefce8] border-l-[3px] border-[#991b1b] border-y border-r border-[#0a0a0a]/20 p-3 space-y-2 anim-fortune-slip">
                        <span className="block font-type text-[9px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
                          Star System Verse &amp; Back-Story
                        </span>
                        <p className="font-hand font-bold text-[1.22rem] leading-snug text-[#0a0a0a] whitespace-pre-line italic m-0">
                          {c.poem}
                        </p>
                        <p className="font-type text-[11px] leading-relaxed text-[#404040] pt-1.5 border-t border-dashed border-[#0a0a0a]/20 m-0">
                          {c.lore}
                        </p>
                      </div>
                    )}

                    {/* Constellation Memory: Handwritten pinned note linked to the connected date */}
                    {(() => {
                      const pinned = memories[c.id];
                      const isEditing = editingMemoryId === c.id;
                      const defaultDate =
                        memoryDateDrafts[c.id] ||
                        pinned?.dateIso ||
                        toLocalDateIso(discoveredAt ?? Date.now());
                      const draftText = memoryNoteDrafts[c.id] ?? pinned?.note ?? '';

                      if (isEditing) {
                        return (
                          <form
                            onSubmit={(e) => handleSaveMemory(e, c.id, discoveredAt)}
                            className="bg-[#fffbeb] border-2 border-[#0a0a0a] p-3 space-y-2 shadow-[2px_3px_0_#0a0a0a] anim-fortune-slip"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#991b1b]">
                                📌 Pin Constellation Memory
                              </span>
                              <input
                                type="date"
                                value={defaultDate}
                                onChange={(e) =>
                                  setMemoryDateDrafts((prev) => ({
                                    ...prev,
                                    [c.id]: e.target.value,
                                  }))
                                }
                                aria-label={`Memory date for ${c.title}`}
                                className="bg-white border border-[#0a0a0a] px-2 py-0.5 font-type text-[10px] font-bold text-[#0a0a0a]"
                              />
                            </div>
                            <textarea
                              rows={2}
                              maxLength={220}
                              value={draftText}
                              onChange={(e) =>
                                setMemoryNoteDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              placeholder="Write a small handwritten memory for the night you connected these stars..."
                              className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-hand font-bold text-xl leading-snug text-[#0a0a0a]"
                              required
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-type text-[9px] text-[#525252]">
                                {draftText.length}/220 · Saved for {formatDateIsoLabel(defaultDate)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playPaperTap();
                                    setEditingMemoryId(null);
                                  }}
                                  className="bg-white border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer hover:bg-[#f5f5f5]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1 cursor-pointer"
                                >
                                  Pin Memory Note
                                </button>
                              </div>
                            </div>
                          </form>
                        );
                      }

                      if (pinned) {
                        return (
                          <div
                            style={{ transform: 'rotate(-0.45deg)' }}
                            className="relative bg-[#fef9c3] border-2 border-[#0a0a0a] px-3.5 py-2.5 shadow-[2px_3px_0_#0a0a0a] mt-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-1 mb-1.5">
                              <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                                📌 Pinned Memory · {pinned.dateLabel}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {onShareToStory && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEngine.playPaperTap();
                                      onShareToStory({
                                        title: `${c.title} · Journal Memory`,
                                        quote: pinned.note,
                                        sender: c.latinName,
                                        badge: 'CONSTELLATION THOUGHT',
                                        dateLabel: pinned.dateLabel,
                                      });
                                    }}
                                    className="bg-[#facc15] hover:bg-[#fde047] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-0.5 cursor-pointer text-[#0a0a0a]"
                                  >
                                    ↗ Share to Story
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openMemoryEditor(c.id, discoveredAt)}
                                  className="bg-white/90 hover:bg-white border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-0.5 cursor-pointer text-[#0a0a0a]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUnpinMemory(c.id)}
                                  className="bg-white/90 hover:bg-[#fef2f2] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-0.5 cursor-pointer text-[#991b1b]"
                                >
                                  Unpin
                                </button>
                              </div>
                            </div>
                            <p className="font-hand font-bold text-[1.32rem] leading-snug text-[#0a0a0a] m-0 whitespace-pre-wrap">
                              {pinned.note}
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={() => openMemoryEditor(c.id, discoveredAt)}
                            className="w-full sm:w-auto bg-[#fefce8] hover:bg-[#facc15] text-[#0a0a0a] border border-dashed border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer transition-colors"
                          >
                            ＋ Pin Constellation Memory ({formatDateIsoLabel(toLocalDateIso(discoveredAt ?? Date.now()))})
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                ) : !available ? (
                  <div className="pt-2 border-t border-dashed border-[#0a0a0a]/15 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-type text-[10px] text-[#525252]">
                      {countdownMode === '12-hour'
                        ? `Stars wake one by one every 3 hours (${formatConstellationUnlockLabel(c, countdownMode)}). On the last hour, all 4 constellations shine in the sky.`
                        : `Stars wake one by one every 3 days (${c.unlockLabel}). On the last day, all 4 constellations shine in the sky.`}
                    </span>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-dashed border-[#0a0a0a]/15 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-type text-[10px] text-[#262626] flex-1 min-w-[160px]">
                      Connect all {c.stars.length} stars in the night sky above to draw its chart path and record when it was discovered.
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleShine(c.id)}
                        aria-pressed={isShining}
                        title="Highlight these stars intensely in the sky for 5 seconds"
                        className={`border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-1 cursor-pointer transition-all ${
                          isShining
                            ? 'bg-[#facc15] text-[#0a0a0a] shadow-[0_0_10px_rgba(250,204,21,0.7)]'
                            : 'bg-white text-[#0a0a0a] hover:bg-[#fef08a]'
                        }`}
                      >
                        {isShining ? '✧ Shining' : '✧ Shine'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPaperTap();
                          const targetRatio =
                            c.id === 'crown'
                              ? 0.02
                              : c.id === 'espresso'
                              ? 0.24
                              : c.id === 'candle'
                              ? 0.52
                              : 0.78;
                          const maxScroll = Math.max(
                            0,
                            document.documentElement.scrollHeight - window.innerHeight
                          );
                          window.scrollTo({
                            top: Math.round(maxScroll * targetRatio),
                            behavior: 'smooth',
                          });
                        }}
                        className="bg-white border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-2 py-1 cursor-pointer hover:bg-[#fefce8]"
                      >
                        Find in Sky ↑
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        </div>
      )}
    </section>
  );
}
