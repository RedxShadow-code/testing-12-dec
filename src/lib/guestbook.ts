export interface GuestbookNote {
  id: string;
  author: string;
  note: string;
  signatureDataUrl: string;
  inkColor: string;
  createdAt: number;
  seenByHost?: boolean;
  hostSeenAt?: number | null;
}

export type GuestbookSortMode = 'newest' | 'oldest' | 'unread';

export function mergeGuestbookNotes(
  primary: GuestbookNote[],
  secondary: GuestbookNote[]
): GuestbookNote[] {
  const byId = new Map<string, GuestbookNote>();
  const ingest = (list: GuestbookNote[]) => {
    for (const item of list) {
      if (!item || typeof item.id !== 'string') continue;
      const existing = byId.get(item.id);
      if (!existing) {
        byId.set(item.id, {
          ...item,
          seenByHost: Boolean(item.seenByHost),
          hostSeenAt:
            typeof item.hostSeenAt === 'number' && Number.isFinite(item.hostSeenAt)
              ? item.hostSeenAt
              : null,
        });
        continue;
      }
      const nextSeenByHost =
        Boolean(existing.seenByHost) || Boolean(item.seenByHost);
      const existingTs =
        typeof existing.hostSeenAt === 'number' && existing.hostSeenAt > 0
          ? existing.hostSeenAt
          : null;
      const itemTs =
        typeof item.hostSeenAt === 'number' && item.hostSeenAt > 0
          ? item.hostSeenAt
          : null;
      const nextHostSeenAt =
        existingTs && itemTs
          ? Math.min(existingTs, itemTs)
          : existingTs ?? itemTs;
      byId.set(item.id, {
        ...existing,
        seenByHost: nextSeenByHost,
        hostSeenAt: nextHostSeenAt,
      });
    }
  };
  ingest(primary);
  ingest(secondary);
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export interface GuestbookActivityRecord {
  noteId: string;
  author: string;
  seenByVisitor: boolean;
  firstSeenAt: number;
  lastSeenAt: number;
  viewCount: number;
  updatedAt: number;
}

export interface InkWellPreset {
  id: string;
  name: string;
  subtitle: string;
  hex: string;
}

export const DEFAULT_CUSTOM_INK_COLOR = '#0a0a0a';

export const INKWELL_PRESETS: InkWellPreset[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Quill',
    subtitle: 'Classic fountain-pen black',
    hex: '#0a0a0a',
  },
  {
    id: 'sepia',
    name: 'Sepia Walnut',
    subtitle: 'Warm espresso & walnut gall ink',
    hex: '#5c3317',
  },
  {
    id: 'cobalt',
    name: 'Royal Sapphire',
    subtitle: 'Vintage Parker cobalt blue',
    hex: '#1d4ed8',
  },
  {
    id: 'carmine',
    name: 'Carmine Wax',
    subtitle: 'Deep crimson notary ink',
    hex: '#991b1b',
  },
  {
    id: 'forest',
    name: 'Botanical Pine',
    subtitle: 'Pressed-leaf dark pine green',
    hex: '#166534',
  },
  {
    id: 'plum',
    name: 'Mulberry Plum',
    subtitle: 'Midnight calligraphy plum',
    hex: '#6b21a8',
  },
  {
    id: 'harbor',
    name: 'Harbor Teal',
    subtitle: 'Deep maritime fountain ink',
    hex: '#0f766e',
  },
];

export function isValidHexInk(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

export function applyCustomInkCss(inkColor?: string | null): string {
  const resolved = isValidHexInk(inkColor) ? inkColor.trim() : DEFAULT_CUSTOM_INK_COLOR;
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--custom-ink-color', resolved);
    if (resolved.toLowerCase() !== DEFAULT_CUSTOM_INK_COLOR) {
      document.documentElement.setAttribute('data-custom-ink', 'on');
    } else {
      document.documentElement.removeAttribute('data-custom-ink');
    }
  }
  return resolved;
}

const SEEN_GUESTBOOK_STORAGE_KEY = 'tfy-seen-guestbook-notes-v1';
const SEEN_GUESTBOOK_TIMESTAMPS_KEY = 'tfy-seen-guestbook-map-v1';
const LAST_OPENED_GUESTBOOK_STORAGE_KEY = 'tfy-guestbook-last-opened-v1';

export interface GuestbookOpenMeta {
  lastOpenedAt: number | null;
  previousOpenedAt: number | null;
}

export function loadSeenGuestbookIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_GUESTBOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 250)
      : [];
  } catch {
    return [];
  }
}

export function loadSeenGuestbookMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  const map: Record<string, number> = {};
  try {
    const rawMap = window.localStorage.getItem(SEEN_GUESTBOOK_TIMESTAMPS_KEY);
    if (rawMap) {
      const parsed = JSON.parse(rawMap) as unknown;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v) && v > 0) {
            map[k] = v;
          }
        }
      }
    }
  } catch {
    // Ignore parse error
  }
  const ids = loadSeenGuestbookIds();
  const fallbackNow = Date.now();
  for (const id of ids) {
    if (!(id in map)) {
      map[id] = fallbackNow;
    }
  }
  return map;
}

export function markGuestbookIdsSeen(ids: string[]): string[] {
  const cleanIds = ids.filter((id) => typeof id === 'string' && id.trim());
  const existing = loadSeenGuestbookIds();
  const next = Array.from(new Set([...cleanIds, ...existing])).slice(0, 250);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SEEN_GUESTBOOK_STORAGE_KEY, JSON.stringify(next));
      const existingMap = loadSeenGuestbookMap();
      const now = Date.now();
      for (const id of cleanIds) {
        if (!existingMap[id]) {
          existingMap[id] = now;
        }
      }
      const trimmedMap: Record<string, number> = {};
      for (const id of next) {
        trimmedMap[id] = existingMap[id] || now;
      }
      window.localStorage.setItem(
        SEEN_GUESTBOOK_TIMESTAMPS_KEY,
        JSON.stringify(trimmedMap)
      );
    } catch {
      // Ignore storage failure
    }
  }
  return next;
}

export function loadGuestbookOpenMeta(): GuestbookOpenMeta {
  if (typeof window === 'undefined') {
    return { lastOpenedAt: null, previousOpenedAt: null };
  }
  try {
    const raw = window.localStorage.getItem(LAST_OPENED_GUESTBOOK_STORAGE_KEY);
    if (!raw) return { lastOpenedAt: null, previousOpenedAt: null };
    const parsed = JSON.parse(raw) as Partial<GuestbookOpenMeta> | null;
    const lastOpenedAt =
      typeof parsed?.lastOpenedAt === 'number' &&
      Number.isFinite(parsed.lastOpenedAt) &&
      parsed.lastOpenedAt > 0
        ? parsed.lastOpenedAt
        : null;
    const previousOpenedAt =
      typeof parsed?.previousOpenedAt === 'number' &&
      Number.isFinite(parsed.previousOpenedAt) &&
      parsed.previousOpenedAt > 0
        ? parsed.previousOpenedAt
        : null;
    return { lastOpenedAt, previousOpenedAt };
  } catch {
    return { lastOpenedAt: null, previousOpenedAt: null };
  }
}

export function recordGuestbookOpened(): GuestbookOpenMeta {
  const prev = loadGuestbookOpenMeta();
  const now = Date.now();
  const next: GuestbookOpenMeta = {
    lastOpenedAt: now,
    previousOpenedAt:
      prev.lastOpenedAt && now - prev.lastOpenedAt > 1500
        ? prev.lastOpenedAt
        : prev.previousOpenedAt,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        LAST_OPENED_GUESTBOOK_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage failure
    }
  }
  return next;
}

export function formatGuestbookOpenedTime(ts: number | null | undefined): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return '';
  const dt = new Date(ts);
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  const timeStr = dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) {
    return `Today, ${timeStr}`;
  }
  const dateStr = dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr}, ${timeStr}`;
}

export function getInkNameByHex(hex?: string | null): string {
  const clean = typeof hex === 'string' ? hex.trim().toLowerCase() : '';
  const match = INKWELL_PRESETS.find((p) => p.hex.toLowerCase() === clean);
  if (match) return match.name;
  return clean ? `Custom Ink (${clean.toUpperCase()})` : 'Obsidian Quill';
}

export interface GuestbookEntryReadEstimate {
  id: string;
  author: string;
  ledgerNumber: number;
  wordCount: number;
  noteCharCount: number;
  seconds: number;
  formattedTime: string;
  inkColor: string;
  previewText: string;
}

export interface GuestbookReadTimeSummary {
  entryCount: number;
  totalWords: number;
  totalSeconds: number;
  shortLabel: string;
  totalFormatted: string;
  entries: GuestbookEntryReadEstimate[];
}

export function formatDurationSeconds(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  if (s < 60) return `~${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `~${mins}m` : `~${mins}m ${rem}s`;
}

export function computeGuestbookReadTimeSummary(
  notes: GuestbookNote[],
  locked = false
): GuestbookReadTimeSummary {
  if (locked) {
    return {
      entryCount: notes.length,
      totalWords: 0,
      totalSeconds: 0,
      shortLabel: 'Ledger Sealed · Opens Final Hour',
      totalFormatted: 'Sealed',
      entries: [],
    };
  }

  const ordered = [...notes].sort((a, b) => b.createdAt - a.createdAt);
  const count = ordered.length;

  if (count === 0) {
    return {
      entryCount: 0,
      totalWords: 0,
      totalSeconds: 0,
      shortLabel: 'Read Time · < 1 min · Fresh Ledger',
      totalFormatted: '< 1 min',
      entries: [],
    };
  }

  const entries: GuestbookEntryReadEstimate[] = ordered.map((item, idx) => {
    const trimmedNote = (item.note || '').trim();
    const authorText = (item.author || 'A Friend at Table 27').trim();
    const words = `${authorText} ${trimmedNote}`
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    // ~180 wpm reading pace + ~4s glance at handwritten ink signature
    const seconds = Math.max(4, Math.round((words / 180) * 60) + 4);
    const previewText = trimmedNote
      ? trimmedNote.length > 48
        ? `${trimmedNote.slice(0, 48).trimEnd()}…`
        : trimmedNote
      : 'Handwritten signature card';
    return {
      id: item.id,
      author: authorText,
      ledgerNumber: count - idx,
      wordCount: words,
      noteCharCount: trimmedNote.length,
      seconds,
      formattedTime: formatDurationSeconds(seconds),
      inkColor: item.inkColor || DEFAULT_CUSTOM_INK_COLOR,
      previewText,
    };
  });

  const totalWords = entries.reduce((sum, e) => sum + e.wordCount, 0);
  const totalSeconds = entries.reduce((sum, e) => sum + e.seconds, 0);
  const entryWord = count === 1 ? 'entry' : 'entries';
  const shortLabel =
    totalSeconds < 60
      ? `Read Time · < 1 min · ${count} ${entryWord}`
      : `Read Time · ~${Math.max(1, Math.round(totalSeconds / 60))} min · ${count} ${entryWord}`;

  return {
    entryCount: count,
    totalWords,
    totalSeconds,
    shortLabel,
    totalFormatted: formatDurationSeconds(totalSeconds),
    entries,
  };
}
