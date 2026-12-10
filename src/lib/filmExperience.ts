export type FilmSceneId =
  | 'hero'
  | 'prologue'
  | 'ch1'
  | 'ch2'
  | 'ch3'
  | 'ch4'
  | 'flythrough'
  | 'ch5'
  | 'ch6'
  | 'ch7'
  | 'ch8'
  | 'credits';

export type KeepsakeChapterKey =
  | 'ch1'
  | 'ch2'
  | 'ch3'
  | 'ch4'
  | 'ch5'
  | 'ch6'
  | 'ch7';

export interface FilmSceneMeta {
  id: FilmSceneId;
  roman: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  anchorId: string;
}

export const ALL_FILM_SCENES: readonly FilmSceneMeta[] = [
  {
    id: 'hero',
    roman: 'Curtain Up',
    shortLabel: 'Table Map',
    title: 'Curtain Up',
    subtitle: 'Opening Polaroid & Table No. 27 Map',
    anchorId: 'film-scene-hero',
  },
  {
    id: 'prologue',
    roman: 'Overture',
    shortLabel: 'Pinned Reel',
    title: 'Paper Reel Overture',
    subtitle: 'Pinned 4-Beat Table No. 27 Storyboard',
    anchorId: 'film-scene-prologue',
  },
  {
    id: 'ch1',
    roman: 'Corner Booth',
    shortLabel: 'Café & Menu',
    title: 'Morning Coffee & Kitchen',
    subtitle: 'Turntable, Menu Wishes & Kitchen Clips',
    anchorId: 'film-scene-ch1',
  },
  {
    id: 'ch2',
    roman: 'Tabletop',
    shortLabel: 'Photo Table',
    title: 'Memories Spread on the Table',
    subtitle: 'Draggable Polaroids & Butterfly Notes',
    anchorId: 'film-scene-ch2',
  },
  {
    id: 'ch3',
    roman: 'Desk Drawer',
    shortLabel: 'Scrapbook',
    title: 'Scrapbook Years & Exhibits',
    subtitle: 'Memory Timeline & Law Locker',
    anchorId: 'film-scene-ch3',
  },
  {
    id: 'ch4',
    roman: 'Side B Tape',
    shortLabel: 'Ask Her',
    title: 'In Her Own Words',
    subtitle: 'Cross-Examination Desk & Witness Stamps',
    anchorId: 'film-scene-ch4',
  },
  {
    id: 'flythrough',
    roman: '3D Rail',
    shortLabel: 'Fly-Through',
    title: 'Memory Corridor · 3D Rail',
    subtitle: 'Scroll-Driven Camera Gliding Past Framed Keepsakes',
    anchorId: 'film-scene-flythrough',
  },
  {
    id: 'ch5',
    roman: 'Darkroom',
    shortLabel: 'Frame Room',
    title: 'The Frame Room & Print Issue',
    subtitle: '35mm Feed, Hardcover Issue & Album',
    anchorId: 'film-scene-ch5',
  },
  {
    id: 'ch6',
    roman: 'Chambers',
    shortLabel: 'Chambers',
    title: 'Counsel’s Library & Docket',
    subtitle: 'Five Bound Volumes & Formal Grievances',
    anchorId: 'film-scene-ch6',
  },
  {
    id: 'ch7',
    roman: '11:55 PM',
    shortLabel: 'Foodie & Drive',
    title: 'Kitchen Reels & Midnight Drive',
    subtitle: 'Snack Inhaler, Cake Prep & Night Ride',
    anchorId: 'film-scene-ch7',
  },
  {
    id: 'ch8',
    roman: 'Midnight Wish',
    shortLabel: 'Cake & Wish',
    title: 'The Final Toast',
    subtitle: 'Thread of Keepsakes & Birthday Candle',
    anchorId: 'film-scene-ch8',
  },
  {
    id: 'credits',
    roman: 'Fin',
    shortLabel: 'Credits',
    title: 'Closing Credits & Postcard',
    subtitle: 'Playbill & Handwritten Epilogue',
    anchorId: 'film-scene-credits',
  },
] as const;

export interface KeepsakeCharmDef {
  key: KeepsakeChapterKey;
  roman: string;
  label: string;
  symbol: string;
  accent: string;
  defaultNote: string;
}

export const THREAD_CHARMS: readonly KeepsakeCharmDef[] = [
  {
    key: 'ch1',
    roman: 'I',
    label: 'Café Order',
    symbol: '☕',
    accent: '#991b1b',
    defaultNote: 'Warm morning pour at Table No. 27',
  },
  {
    key: 'ch2',
    roman: 'II',
    label: 'Table Snapshot',
    symbol: '🦋',
    accent: '#ca8a04',
    defaultNote: 'A drifting butterfly note caught on the table',
  },
  {
    key: 'ch3',
    roman: 'III',
    label: 'Locker Key',
    symbol: '🗝️',
    accent: '#0a0a0a',
    defaultNote: 'An unlocked exhibit from her early chapters',
  },
  {
    key: 'ch4',
    roman: 'IV',
    label: 'Witness Quote',
    symbol: '🎙️',
    accent: '#b45309',
    defaultNote: 'A favorite answer stamped into the record',
  },
  {
    key: 'ch5',
    roman: 'V',
    label: '35mm Frame',
    symbol: '🎞️',
    accent: '#dc2626',
    defaultNote: 'Bound inside the print issue & gallery',
  },
  {
    key: 'ch6',
    roman: 'VI',
    label: 'Chambers Seal',
    symbol: '⚖️',
    accent: '#7f1d1d',
    defaultNote: 'Signed & sealed in Counsel’s Library',
  },
  {
    key: 'ch7',
    roman: 'VII',
    label: 'Midnight Ride',
    symbol: '🚘',
    accent: '#1f2937',
    defaultNote: 'Craving puffed & dashboard tuned for midnight',
  },
] as const;

export interface ChapterHighlightMap {
  ch1?: string;
  ch2?: string;
  ch3?: string;
  ch4?: string;
  ch5?: string;
  ch6?: string;
  ch7?: string;
  ch8?: string;
}

const STORAGE_KEPT_KEY = 'tfy-kept-chapters-v1';
const STORAGE_VISITED_KEY = 'tfy-film-visited-scenes-v1';
const STORAGE_HIGHLIGHTS_KEY = 'tfy-film-highlights-v1';
const STORAGE_LAST_SCENE_KEY = 'tfy-film-last-scene-v1';

export function loadKeptChapters(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEPT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage failure
  }
  return {};
}

export function saveKeptChapters(next: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEPT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failure
  }
}

export function loadVisitedScenes(): Record<string, boolean> {
  if (typeof window === 'undefined') return { hero: true };
  try {
    const raw = window.localStorage.getItem(STORAGE_VISITED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      if (parsed && typeof parsed === 'object') {
        return { hero: true, ...parsed };
      }
    }
  } catch {
    // Ignore storage failure
  }
  return { hero: true };
}

export function saveVisitedScenes(next: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_VISITED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failure
  }
}

export function loadChapterHighlights(): ChapterHighlightMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_HIGHLIGHTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChapterHighlightMap;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage failure
  }
  return {};
}

export function saveChapterHighlights(next: ChapterHighlightMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_HIGHLIGHTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failure
  }
}

export function loadLastFilmScene(): FilmSceneId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_LAST_SCENE_KEY);
    if (
      raw &&
      ALL_FILM_SCENES.some((s) => s.id === raw)
    ) {
      return raw as FilmSceneId;
    }
  } catch {
    // Ignore storage failure
  }
  return null;
}

export function saveLastFilmScene(sceneId: FilmSceneId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_LAST_SCENE_KEY, sceneId);
  } catch {
    // Ignore storage failure
  }
}
