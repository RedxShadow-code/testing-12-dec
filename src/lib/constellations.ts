export const CONSTELLATION_STORAGE_KEY = 'tfy_constellations_v1';
export const CONSTELLATION_DISCOVERY_TIMES_KEY =
  'tfy_constellation_discovered_at_v1';
export const CONSTELLATION_MEMORIES_STORAGE_KEY =
  'tfy_constellation_memories_v1';
export const CONSTELLATIONS_UPDATED_EVENT = 'tfy:constellations-updated';
export const CONSTELLATION_SHINE_EVENT = 'tfy:constellation-shine';
export const CONSTELLATION_MEMORIES_UPDATED_EVENT =
  'tfy:constellation-memories-updated';

export interface ConstellationStar {
  id: string;
  xPct: number; // 0..100
  yPct: number; // 0..100 within the sky layer
}

export interface ConstellationDef {
  id: string;
  latinName: string;
  title: string;
  sector: string;
  unlockDaysLeft: number;
  unlockLabel: string;
  whisper: string;
  poem: string;
  lore: string;
  stars: ConstellationStar[];
  edges: Array<[number, number]>;
}

// 4 interactive birthday-themed constellations positioned in open starry sky zones across scroll depths
export const CONSTELLATIONS: ConstellationDef[] = [
  {
    id: 'crown',
    latinName: 'CORONA NATALIS',
    title: 'The Birthday Crown',
    sector: 'Sector I · High Zenith West',
    unlockDaysLeft: 12,
    unlockLabel: 'Hour 12 · First Star Awake',
    whisper: 'Woven in gold above Table No. 27 — tonight every hour belongs to you.',
    poem: 'Four silver pins upon midnight velvet,\nStitched by a quiet café moon;\nA paper crown that never tilts or fades\nWhen clocks strike your birthday tune.',
    lore: 'Old café astronomers wrote that whenever a table is held past midnight for someone worth celebrating, four quiet stars link arms at the top of the sky to forge a temporary crown. It appears only once a year, resting directly above the first handwritten note on the desk.',
    stars: [
      { id: 'crown-0', xPct: 6.5, yPct: 11.5 },
      { id: 'crown-1', xPct: 10.5, yPct: 7.5 },
      { id: 'crown-2', xPct: 14.5, yPct: 11.2 },
      { id: 'crown-3', xPct: 17.5, yPct: 7.2 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  {
    id: 'espresso',
    latinName: 'POCULUM NOCTIS',
    title: 'Midnight Espresso',
    sector: 'Sector II · East Promenade',
    unlockDaysLeft: 9,
    unlockLabel: 'Hour 9 · Opens After 3 Hours',
    whisper: 'Steam rises past Orion — two sugars and one quiet birthday wish.',
    poem: 'Four bright corners of porcelain light,\nBrewed with stardust and roast dark-night;\nStir once clockwise, make a wish true,\nWarmth on the saucer at Table for Two.',
    lore: 'Named for the late-shift cups poured when conversations refuse to end before dawn. Legend says the four corner stars trace a tiny porcelain cup left steaming on a dark slate table — warm enough to keep travelers company along the twelve-hour road.',
    stars: [
      { id: 'espresso-0', xPct: 83.5, yPct: 25.5 },
      { id: 'espresso-1', xPct: 90.5, yPct: 25.8 },
      { id: 'espresso-2', xPct: 89.2, yPct: 30.8 },
      { id: 'espresso-3', xPct: 84.8, yPct: 30.8 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  },
  {
    id: 'candle',
    latinName: 'CANDELA XXVII',
    title: 'The 27th Candle',
    sector: 'Sector III · Mid-Road Meridian',
    unlockDaysLeft: 6,
    unlockLabel: 'Hour 6 · Opens After 6 Hours',
    whisper: 'Count the sparks along the wick — the road glows brighter each mile.',
    poem: 'Wax of comet-dust, wick of gold,\nCounting the stories yet to unfold;\nOne stray ember leaps into the dark,\nKeeping your wish in every bright spark.',
    lore: 'A slender taper sketched into the margin of an old ledger by travelers counting down the hours to a birthday feast. Its three vertical stars hold the wax pillar upright while the offset spark marks the moment a wish catches flame before the midnight bell.',
    stars: [
      { id: 'candle-0', xPct: 10.2, yPct: 50.5 },
      { id: 'candle-1', xPct: 10.2, yPct: 54.5 },
      { id: 'candle-2', xPct: 10.2, yPct: 59.5 },
      { id: 'candle-3', xPct: 14.2, yPct: 56.5 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [1, 3],
    ],
  },
  {
    id: 'sunflower',
    latinName: 'HELIANTHUS',
    title: 'The Sunflower Star',
    sector: 'Sector IV · Southern Horizon',
    unlockDaysLeft: 3,
    unlockLabel: 'Hour 3 · Opens After 9 Hours',
    whisper: 'Even in pure midnight, golden petals turn toward your brightest year.',
    poem: 'Five pale lanterns in an ink-black field,\nTurning where morning’s promises yield;\nEven at midnight, petaled in gold,\nBlooming for every bright year you hold.',
    lore: 'Though sunflowers are famous for following the noon sun, the sky-keepers insist one blooms after dark as well. Five steady stars outline its crown, reminding anyone looking up from the guestbook that bright days always turn back toward you.',
    stars: [
      { id: 'sunflower-0', xPct: 87.5, yPct: 73.0 },
      { id: 'sunflower-1', xPct: 83.2, yPct: 76.2 },
      { id: 'sunflower-2', xPct: 91.8, yPct: 76.2 },
      { id: 'sunflower-3', xPct: 84.8, yPct: 81.2 },
      { id: 'sunflower-4', xPct: 90.2, yPct: 81.2 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 4],
    ],
  },
];

export function isConstellationAvailable(
  constellation: ConstellationDef,
  daysLeft: number
): boolean {
  return daysLeft <= constellation.unlockDaysLeft;
}

export function formatConstellationUnlockLabel(
  constellation: ConstellationDef,
  mode: '12-hour' | '12-day' = '12-hour'
): string {
  if (mode === '12-hour') return constellation.unlockLabel;
  return constellation.unlockLabel
    .replace(/\bHour (\d+)/g, 'Day $1')
    .replace(/\bHours\b/g, 'Days');
}

export function formatCompassCycleNote(
  note: string,
  mode: '12-hour' | '12-day' = '12-hour'
): string {
  if (mode === '12-hour') return note;
  return note
    .replace(/\bHours\b/g, 'Days')
    .replace(/\bHour (\d+)/g, 'Day $1')
    .replace(/twelve-hour/gi, 'twelve-night');
}

export function loadConnectedStarIds(): string[] {
  try {
    const raw = localStorage.getItem(CONSTELLATION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveConnectedStarIds(ids: string[]): void {
  try {
    localStorage.setItem(CONSTELLATION_STORAGE_KEY, JSON.stringify(ids));
    if (ids.length === 0) {
      localStorage.removeItem(CONSTELLATION_DISCOVERY_TIMES_KEY);
    }
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<string[]>(CONSTELLATIONS_UPDATED_EVENT, { detail: ids })
    );
  }
}

export function loadDiscoveryTimestamps(): Record<string, number> {
  try {
    const raw = localStorage.getItem(CONSTELLATION_DISCOVERY_TIMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function recordDiscoveryTimestamp(
  constellationId: string,
  timestamp = Date.now()
): Record<string, number> {
  const current = loadDiscoveryTimestamps();
  if (!current[constellationId]) {
    current[constellationId] = timestamp;
    try {
      localStorage.setItem(
        CONSTELLATION_DISCOVERY_TIMES_KEY,
        JSON.stringify(current)
      );
    } catch {
      // ignore storage errors
    }
  }
  return current;
}

export function triggerConstellationShine(
  constellationId: string | null
): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ constellationId: string | null; until: number }>(
        CONSTELLATION_SHINE_EVENT,
        {
          detail: {
            constellationId,
            until: constellationId ? Date.now() + 5000 : 0,
          },
        }
      )
    );
  }
}

export function getDiscoveredConstellations(
  connectedIds: string[]
): ConstellationDef[] {
  const set = new Set(connectedIds);
  return CONSTELLATIONS.filter((c) => c.stars.every((s) => set.has(s.id)));
}

export interface ConstellationMemory {
  note: string;
  dateLabel: string;
  dateIso: string;
  pinnedAt: number;
  updatedAt: number;
}

export function loadConstellationMemories(): Record<string, ConstellationMemory> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CONSTELLATION_MEMORIES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, ConstellationMemory> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Partial<ConstellationMemory>;
      if (
        typeof item.note === 'string' &&
        item.note.trim().length > 0 &&
        typeof item.dateLabel === 'string'
      ) {
        clean[key] = {
          note: item.note.trim().slice(0, 220),
          dateLabel: item.dateLabel.trim().slice(0, 40) || 'Starlight Night',
          dateIso:
            typeof item.dateIso === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(item.dateIso)
              ? item.dateIso
              : '',
          pinnedAt:
            typeof item.pinnedAt === 'number' && Number.isFinite(item.pinnedAt)
              ? item.pinnedAt
              : Date.now(),
          updatedAt:
            typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
              ? item.updatedAt
              : Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveConstellationMemory(
  constellationId: string,
  memory: ConstellationMemory | null
): Record<string, ConstellationMemory> {
  const current = loadConstellationMemories();
  if (memory === null) {
    delete current[constellationId];
  } else {
    current[constellationId] = {
      ...memory,
      note: memory.note.trim().slice(0, 220),
      dateLabel: memory.dateLabel.trim().slice(0, 40) || 'Starlight Night',
    };
  }
  try {
    localStorage.setItem(
      CONSTELLATION_MEMORIES_STORAGE_KEY,
      JSON.stringify(current)
    );
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<Record<string, ConstellationMemory>>(
        CONSTELLATION_MEMORIES_UPDATED_EVENT,
        { detail: current }
      )
    );
  }
  return current;
}

export const DEFAULT_NEBULA_COLOR = '#ffffff';

export interface NebulaPreset {
  id: string;
  name: string;
  hex: string;
  subtitle: string;
}

export const NEBULA_PRESETS: NebulaPreset[] = [
  {
    id: 'pearl',
    name: 'Starlight Pearl',
    hex: '#ffffff',
    subtitle: 'Neutral silver moonlight wisps over obsidian black',
  },
  {
    id: 'violet',
    name: 'Astral Violet',
    hex: '#8b5cf6',
    subtitle: 'Distant midnight amethyst cosmic dust',
  },
  {
    id: 'amber',
    name: 'Candlelight Amber',
    hex: '#d97706',
    subtitle: 'Warm birthday taper glow drifting in deep sky',
  },
  {
    id: 'crimson',
    name: 'Deep Crimson',
    hex: '#991b1b',
    subtitle: 'Velvet burgundy & red-giant nebula veil',
  },
  {
    id: 'rose',
    name: 'Rose Quartz',
    hex: '#e11d48',
    subtitle: 'Soft twilight blush star clouds',
  },
  {
    id: 'teal',
    name: 'Celestial Teal',
    hex: '#0d9488',
    subtitle: 'Quiet aurora jade mist along the horizon',
  },
];

export function applyNebulaColorCss(hex: string): void {
  if (typeof document === 'undefined') return;
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : DEFAULT_NEBULA_COLOR;
  document.documentElement.style.setProperty('--nebula-color', safeHex);
}

export interface CompassConstellationNode {
  id: string;
  index: number; // 1..12
  bearingDeg: number; // 0..330 in 30deg increments
  ringRadius: number; // radial distance 22..40 on compass viewBox
  latinName: string;
  title: string;
  cycleNote: string;
  skyConstellationId?: string;
  roadDay?: number;
}

/**
 * Complete 12-constellation navigational star chart catalog combining the 4 deep-sky
 * interactive constellations and 8 celestial road stations across the 360° compass rose.
 */
export const COMPASS_CONSTELLATIONS: CompassConstellationNode[] = [
  {
    id: 'nav-1',
    index: 1,
    bearingDeg: 15,
    ringRadius: 34,
    latinName: 'CORONA NATALIS',
    title: 'The Birthday Crown',
    cycleNote: 'High zenith crown lit by four sky stars above the desk.',
    skyConstellationId: 'crown',
  },
  {
    id: 'nav-2',
    index: 2,
    bearingDeg: 45,
    ringRadius: 27,
    latinName: 'PORTA SILENTII',
    title: 'The Quiet Gate',
    cycleNote: 'Hour 12 New Moon threshold where the twelve-hour drive begins.',
    roadDay: 12,
  },
  {
    id: 'nav-3',
    index: 3,
    bearingDeg: 75,
    ringRadius: 36,
    latinName: 'FALX ARGENTEA',
    title: 'The Silver Sliver',
    cycleNote: 'Hours 11–10 crescent arc ferrying the earliest secret letters.',
    roadDay: 11,
  },
  {
    id: 'nav-4',
    index: 4,
    bearingDeg: 105,
    ringRadius: 31,
    latinName: 'POCULUM NOCTIS',
    title: 'Midnight Espresso',
    cycleNote: 'East Promenade porcelain cup steaming beside the road.',
    skyConstellationId: 'espresso',
  },
  {
    id: 'nav-5',
    index: 5,
    bearingDeg: 135,
    ringRadius: 25,
    latinName: 'EPISTOLA VETUS',
    title: 'The Inkwell Letter',
    cycleNote: 'Hour 9 crescent night when old rhymes sharpen in fountain ink.',
    roadDay: 9,
  },
  {
    id: 'nav-6',
    index: 6,
    bearingDeg: 165,
    ringRadius: 38,
    latinName: 'CLAVIS AUREA',
    title: 'The Brass Compass',
    cycleNote: 'Hours 8–7 First Quarter midpoint splitting night and light cleanly.',
    roadDay: 7,
  },
  {
    id: 'nav-7',
    index: 7,
    bearingDeg: 195,
    ringRadius: 33,
    latinName: 'CANDELA XXVII',
    title: 'The 27th Candle',
    cycleNote: 'Mid-Road Meridian taper holding three vertical stars and an ember spark.',
    skyConstellationId: 'candle',
  },
  {
    id: 'nav-8',
    index: 8,
    bearingDeg: 225,
    ringRadius: 28,
    latinName: 'SIGILLUM RUBRUM',
    title: 'The Crimson Seal',
    cycleNote: 'Hours 6–5 rising gibbous tide tugging gently at wax-sealed cards.',
    roadDay: 6,
  },
  {
    id: 'nav-9',
    index: 9,
    bearingDeg: 255,
    ringRadius: 37,
    latinName: 'LANTERNA VIAE',
    title: 'The Street Lantern',
    cycleNote: 'Hours 4–3 lantern gibbous lighting cobbled miles toward midnight.',
    roadDay: 4,
  },
  {
    id: 'nav-10',
    index: 10,
    bearingDeg: 285,
    ringRadius: 30,
    latinName: 'HELIANTHUS',
    title: 'The Sunflower Star',
    cycleNote: 'Southern Horizon blossom turning golden petals toward your year.',
    skyConstellationId: 'sunflower',
  },
  {
    id: 'nav-11',
    index: 11,
    bearingDeg: 315,
    ringRadius: 24,
    latinName: 'VESPERA AUREA',
    title: 'Golden Eve Harp',
    cycleNote: 'Hour 2 Golden Eve Moon borrowing amber glow from birthday candles.',
    roadDay: 2,
  },
  {
    id: 'nav-12',
    index: 12,
    bearingDeg: 345,
    ringRadius: 39,
    latinName: 'LUNA PLENA XXVII',
    title: 'Table No. 27 Full Moon',
    cycleNote: 'Hour 1 → Hour 0 arrival halo where every star and lantern converges.',
    roadDay: 1,
  },
];

