import type { MysteryPayload } from './crypto';
import type { HostCheckpointDraft } from './firestoreStore';
import {
  INSIDE_MEDIA_SLOTS,
  type InsideMediaCategory,
  type InsideMediaEntry,
} from './insideMedia';

export const MEDIA_USAGE_TAGS = [
  'Road Day',
  'Birthday Film',
  'General Gallery',
] as const;

export type MediaUsageTag = (typeof MEDIA_USAGE_TAGS)[number];

export type MediaAssetKind = 'photo' | 'video';

export interface GlobalMediaAsset {
  id: string;
  kind: MediaAssetKind;
  mediaUrl: string;
  title: string;
  usageTags: MediaUsageTag[];
  customTag?: string;
  notes?: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: number;
  updatedAt: number;
}

export type BatchTagEditMode = 'add' | 'replace' | 'remove';

export interface InUseMediaReference {
  key: string;
  mediaUrl: string;
  kind: MediaAssetKind;
  title: string;
  sourceLabel: string;
  suggestedTag: MediaUsageTag;
  slotOrDay: string;
}

const INSIDE_CATEGORY_TAG: Record<InsideMediaCategory, MediaUsageTag> = {
  hero_clips: 'Birthday Film',
  photo_table: 'Birthday Film',
  timeline: 'Birthday Film',
  carousel: 'General Gallery',
  magazine: 'Birthday Film',
  chambers: 'Birthday Film',
  foodie: 'Birthday Film',
  cafe_menu: 'Birthday Film',
  qa_notes: 'Birthday Film',
  legal_fir: 'Birthday Film',
};

export function inferMediaKindFromUrl(url: string): MediaAssetKind {
  const clean = url.trim().toLowerCase();
  if (
    clean.startsWith('data:video/') ||
    /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(clean) ||
    clean.startsWith('/api/media/')
  ) {
    return 'video';
  }
  return 'photo';
}

export function normalizeUsageTags(raw: unknown): MediaUsageTag[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(MEDIA_USAGE_TAGS);
  const out: MediaUsageTag[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (validSet.has(trimmed) && !out.includes(trimmed as MediaUsageTag)) {
      out.push(trimmed as MediaUsageTag);
    }
  }
  return out;
}

export function applyBatchTagEdit(
  existingTags: MediaUsageTag[],
  targetTags: MediaUsageTag[],
  mode: BatchTagEditMode
): MediaUsageTag[] {
  const existing = normalizeUsageTags(existingTags);
  const incoming = normalizeUsageTags(targetTags);
  if (mode === 'replace') {
    return incoming;
  }
  if (mode === 'remove') {
    const removeSet = new Set(incoming);
    return existing.filter((t) => !removeSet.has(t));
  }
  // mode === 'add'
  const merged = [...existing];
  for (const t of incoming) {
    if (!merged.includes(t)) merged.push(t);
  }
  return merged;
}

export function createGlobalAssetId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `gml-${Date.now()}-${rand}`;
}

export function collectAppMediaUsage(params: {
  openingPhotoUrl?: string | null;
  insideMedia?: Record<string, InsideMediaEntry>;
  hostDrafts?: Record<number, HostCheckpointDraft>;
  day12Public?: MysteryPayload | null;
  finalVaultMediaUrl?: string | null;
  finalVaultTitle?: string | null;
}): InUseMediaReference[] {
  const refs: InUseMediaReference[] = [];
  const seenKey = new Set<string>();

  const pushRef = (ref: InUseMediaReference) => {
    const cleanUrl = ref.mediaUrl.trim();
    if (!cleanUrl) return;
    if (seenKey.has(ref.key)) return;
    seenKey.add(ref.key);
    refs.push({ ...ref, mediaUrl: cleanUrl });
  };

  if (params.openingPhotoUrl?.trim()) {
    pushRef({
      key: 'opening-polaroid',
      mediaUrl: params.openingPhotoUrl.trim(),
      kind: inferMediaKindFromUrl(params.openingPhotoUrl),
      title: 'Opening Desk Polaroid',
      sourceLabel: 'Landing · Desk Polaroid',
      suggestedTag: 'General Gallery',
      slotOrDay: 'Opening Polaroid',
    });
  }

  // Scan host checkpoint drafts (Days 1-12)
  if (params.hostDrafts) {
    const sortedDays = Object.keys(params.hostDrafts)
      .map(Number)
      .filter((d) => Number.isInteger(d) && d >= 1 && d <= 12)
      .sort((a, b) => b - a);
    for (const day of sortedDays) {
      const draft = params.hostDrafts[day];
      if (!draft?.mediaUrl?.trim()) continue;
      pushRef({
        key: `checkpoint-${day}`,
        mediaUrl: draft.mediaUrl.trim(),
        kind:
          draft.type === 'reel' || draft.type === 'trailer'
            ? 'video'
            : inferMediaKindFromUrl(draft.mediaUrl),
        title: draft.title || `Checkpoint ${day}`,
        sourceLabel: `Road · Door ${day}`,
        suggestedTag: 'Road Day',
        slotOrDay: `Door ${day}`,
      });
    }
  }

  if (params.day12Public?.mediaUrl?.trim()) {
    pushRef({
      key: 'day12-public',
      mediaUrl: params.day12Public.mediaUrl.trim(),
      kind:
        params.day12Public.type === 'reel' || params.day12Public.type === 'trailer'
          ? 'video'
          : inferMediaKindFromUrl(params.day12Public.mediaUrl),
      title: params.day12Public.title || 'Opening Door 12',
      sourceLabel: 'Road · Door 12 (Public)',
      suggestedTag: 'Road Day',
      slotOrDay: 'Door 12',
    });
  }

  if (params.finalVaultMediaUrl?.trim()) {
    pushRef({
      key: 'final-vault-reward',
      mediaUrl: params.finalVaultMediaUrl.trim(),
      kind: inferMediaKindFromUrl(params.finalVaultMediaUrl),
      title: params.finalVaultTitle?.trim() || 'Hour 0 Final Vault Reward',
      sourceLabel: 'Road · Hour 0 Final Vault',
      suggestedTag: 'Road Day',
      slotOrDay: 'Final Vault',
    });
  }

  // Scan Main Inside Media (saved entries first, plus built-in defaults with URLs)
  const slotMetaById = new Map(
    INSIDE_MEDIA_SLOTS.map((s) => [s.slotId, s])
  );
  if (params.insideMedia) {
    for (const entry of Object.values(params.insideMedia)) {
      if (!entry?.mediaUrl?.trim()) continue;
      if (entry.kind === 'text') continue;
      const meta = slotMetaById.get(entry.slotId);
      pushRef({
        key: `inside-${entry.slotId}`,
        mediaUrl: entry.mediaUrl.trim(),
        kind: entry.kind === 'video' ? 'video' : inferMediaKindFromUrl(entry.mediaUrl),
        title: entry.title || meta?.slotLabel || entry.slotId,
        sourceLabel: `Main Inside · ${meta?.slotLabel || meta?.sectionLabel || entry.category}`,
        suggestedTag: INSIDE_CATEGORY_TAG[entry.category] ?? 'Birthday Film',
        slotOrDay: entry.slotId,
      });
    }
  }

  for (const slot of INSIDE_MEDIA_SLOTS) {
    if (slot.kind === 'text' || !slot.defaultMediaUrl?.trim()) continue;
    const overridden = params.insideMedia?.[slot.slotId];
    if (overridden) continue;
    pushRef({
      key: `inside-default-${slot.slotId}`,
      mediaUrl: slot.defaultMediaUrl.trim(),
      kind: slot.kind === 'video' ? 'video' : 'photo',
      title: slot.defaultTitle || slot.slotLabel,
      sourceLabel: `Default Inside · ${slot.slotLabel}`,
      suggestedTag: INSIDE_CATEGORY_TAG[slot.category] ?? 'Birthday Film',
      slotOrDay: slot.slotId,
    });
  }

  return refs;
}
