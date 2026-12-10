import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { adminFetch } from '../lib/adminAuth';
import { isVerifiedHostFirebaseUser } from '../lib/firebase';
import {
  deleteInsideMediaFromFirestore,
  saveInsideMediaToFirestore,
  savePublicSiteConfigToFirestore,
} from '../lib/firestoreStore';
import {
  compressInsidePhotoImage,
  customEntryToSlotMeta,
  getCustomTargetBySlotId,
  INSIDE_CUSTOM_SECTION_TARGETS,
  INSIDE_MEDIA_CATEGORY_LABELS,
  INSIDE_MEDIA_SLOTS,
  insideMediaListToMap,
  isCustomInsideSlotId,
  MAIN_SECTION_VISIBILITY_KEYS,
  resolveHostAlbumPhotos,
  resolveSiteBehaviorSettings,
  serializeSiteBehaviorExtra,
  type InsideMediaCategory,
  type InsideMediaEntry,
  type InsideMediaKind,
  type InsideMediaSlotMeta,
  type SiteBehaviorSettings,
} from '../lib/insideMedia';
import type { GlobalMediaAsset } from '../lib/mediaLibrary';
import type { InspectFocusRequest } from '../lib/adminInspect';
import { soundEngine } from '../lib/sound';
import { uploadCheckpointVideo } from './AdminCheckpointStudio';
import { GlobalMediaPickerModal } from './GlobalMediaPickerModal';

export type FilterMode = 'all' | 'uploaded' | 'custom' | 'missing' | InsideMediaCategory;

interface AdminInsideMediaStudioProps {
  authenticated: boolean;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  sessionToken: string | null;
  insideMedia: Record<string, InsideMediaEntry>;
  openingPhotoUrl?: string | null;
  mediaLibrary?: GlobalMediaAsset[];
  mainFilmUnlocked?: boolean;
  mainFilmLockBusy?: boolean;
  onToggleMainFilmLock?: () => void;
  onInsideMediaUpdated: (
    nextMap: Record<string, InsideMediaEntry>,
    nextOpeningPhotoUrl?: string | null
  ) => void;
  onBanner: (msg: string) => void;
  onOpenFilmPreview?: () => void;
  onClearAdminSession?: () => void;
  inspectFocusRequest?: InspectFocusRequest | null;
  activeCategoryFilter?: InsideMediaCategory | 'all' | null;
  activeCategorySeq?: number;
  onCategoryFilterSync?: (mode: FilterMode) => void;
}

interface SlotDraftState {
  kind: InsideMediaKind;
  mediaUrl: string;
  tag: string;
  title: string;
  caption: string;
  extra: string;
}

function resolveInitialDraft(
  slot: InsideMediaSlotMeta,
  saved?: InsideMediaEntry,
  openingPhotoUrl?: string | null
): SlotDraftState {
  const fallbackUrl =
    slot.slotId === 'opening-polaroid' && !saved?.mediaUrl && openingPhotoUrl
      ? openingPhotoUrl
      : slot.defaultMediaUrl;
  return {
    kind: saved?.kind ?? slot.kind,
    mediaUrl: saved?.mediaUrl ?? fallbackUrl ?? '',
    tag: saved?.tag ?? slot.defaultTag ?? '',
    title: saved?.title ?? slot.defaultTitle ?? '',
    caption: saved?.caption ?? slot.defaultCaption ?? '',
    extra: saved?.extra ?? slot.defaultExtra ?? '',
  };
}

function updateSiteSettingFlag(rawExtra: string, key: string, nextValue: boolean): string {
  const lines = rawExtra
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const regex = new RegExp(`^${key}\\s*=`, 'i');
  const nextLine = `${key}=${nextValue ? 'true' : 'false'}`;
  const idx = lines.findIndex((l) => regex.test(l));
  if (idx >= 0) {
    lines[idx] = nextLine;
  } else {
    lines.push(nextLine);
  }
  return lines.join('\n');
}

function parseSiteSettingFlag(rawExtra: string, key: string, fallback: boolean): boolean {
  const match = rawExtra.match(new RegExp(`${key}\\s*=\\s*(true|false)`, 'i'));
  if (!match) return fallback;
  return match[1].toLowerCase() === 'true';
}

interface InsideSlotEditorCardProps {
  slot: InsideMediaSlotMeta;
  saved?: InsideMediaEntry;
  openingPhotoUrl?: string | null;
  mediaLibrary: GlobalMediaAsset[];
  authenticated: boolean;
  hasServerAuth: boolean;
  cloudReady: boolean;
  firebaseUser?: User | null;
  sessionToken: string | null;
  onSaveEntry: (entry: InsideMediaEntry) => Promise<void>;
  onResetSlot: (slot: InsideMediaSlotMeta) => Promise<void>;
  onBanner: (msg: string) => void;
  isInspected?: boolean;
}

function InsideSlotEditorCard({
  slot,
  saved,
  openingPhotoUrl,
  mediaLibrary,
  authenticated,
  hasServerAuth,
  sessionToken,
  onSaveEntry,
  onResetSlot,
  onBanner,
  isInspected = false,
}: InsideSlotEditorCardProps) {
  const [draft, setDraft] = useState<SlotDraftState>(() =>
    resolveInitialDraft(slot, saved, openingPhotoUrl)
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [slotError, setSlotError] = useState('');

  useEffect(() => {
    if (dirty) return;
    setDraft(resolveInitialDraft(slot, saved, openingPhotoUrl));
  }, [slot, saved, openingPhotoUrl, dirty]);

  const isCustomItem = isCustomInsideSlotId(slot.slotId);
  const customTarget = isCustomItem
    ? getCustomTargetBySlotId(slot.slotId)
    : undefined;
  const allowedKinds = customTarget?.allowedKinds ?? [slot.kind];

  const isCustomized = Boolean(
    saved ||
      (slot.slotId === 'opening-polaroid' &&
        openingPhotoUrl &&
        openingPhotoUrl.trim())
  );
  const hasMedia = Boolean(draft.mediaUrl.trim());

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlotError('');
    setUploadingMedia(true);
    try {
      const dataUrl = await compressInsidePhotoImage(file);
      setDraft((prev) => ({ ...prev, mediaUrl: dataUrl }));
      setDirty(true);
      soundEngine.playPaperTap();
      onBanner(`Photo compressed for "${slot.slotLabel}" — click Save Slot to publish.`);
    } catch (err) {
      setSlotError(
        err instanceof Error ? err.message : 'Could not process image file.'
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlotError('');
    setUploadingMedia(true);
    try {
      const uploaded = await uploadCheckpointVideo(file, sessionToken);
      setDraft((prev) => ({ ...prev, mediaUrl: uploaded.mediaUrl }));
      setDirty(true);
      soundEngine.playUnlockChime();
      onBanner(`Video uploaded for "${slot.slotLabel}" — click Save Slot to publish.`);
    } catch (err) {
      setSlotError(
        err instanceof Error ? err.message : 'Could not upload video clip.'
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || saving) return;
    setSlotError('');
    setSaving(true);
    try {
      const entry: InsideMediaEntry = {
        slotId: slot.slotId,
        category: slot.category,
        kind: draft.kind,
        mediaUrl: draft.kind === 'text' ? '' : draft.mediaUrl.trim(),
        ...(slot.tagFieldLabel !== undefined || isCustomItem || draft.tag.trim()
          ? { tag: draft.tag.trim().slice(0, 120) }
          : {}),
        ...(slot.titleFieldLabel !== undefined || isCustomItem || draft.title.trim()
          ? { title: draft.title.trim().slice(0, 180) }
          : {}),
        ...(slot.captionFieldLabel !== undefined || isCustomItem || draft.caption.trim()
          ? { caption: draft.caption.trim().slice(0, 2000) }
          : {}),
        ...(slot.extraFieldLabel !== undefined || draft.extra.trim()
          ? { extra: draft.extra.trim().slice(0, 3000) }
          : {}),
        isPublic: true,
        updatedAt: Date.now(),
      };
      await onSaveEntry(entry);
      setDirty(false);
      soundEngine.playUnlockChime();
    } catch (err) {
      setSlotError(err instanceof Error ? err.message : 'Could not save slot.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!authenticated || saving) return;
    setSlotError('');
    setSaving(true);
    try {
      await onResetSlot(slot);
      setDirty(false);
      setDraft(resolveInitialDraft(slot, undefined, null));
      soundEngine.playPaperTap();
    } catch (err) {
      setSlotError(
        err instanceof Error
          ? err.message
          : isCustomItem
          ? 'Could not delete item.'
          : 'Could not reset slot.'
      );
    } finally {
      setSaving(false);
    }
  };

  const multilineExtra =
    slot.slotId === 'recipient-profile' ||
    slot.slotId === 'site-settings' ||
    slot.category === 'cafe_menu' ||
    slot.category === 'legal_fir';
  const multilineCaption =
    slot.category === 'magazine' ||
    slot.category === 'chambers' ||
    slot.category === 'timeline' ||
    slot.category === 'cafe_menu' ||
    slot.category === 'qa_notes' ||
    slot.category === 'legal_fir';

  const showFamilyPhotosToggle = parseSiteSettingFlag(
    draft.extra,
    'showFamilyPhotos',
    true
  );
  const showCoffeeInviteToggle = parseSiteSettingFlag(
    draft.extra,
    'includeCoffeeInvite',
    true
  );

  return (
    <form
      onSubmit={handleSave}
      data-inside-slot-card={slot.slotId}
      className={`bg-[#fffefa] p-3.5 sm:p-4 space-y-3 transition-shadow ${
        isInspected
          ? 'border-2 border-[#0a0a0a] ring-4 ring-[#facc15] shadow-[0_0_0_4px_#0a0a0a]'
          : 'border-2 border-[#0a0a0a] shadow-[3px_4px_0_rgba(0,0,0,0.16)]'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            {isInspected && (
              <span className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5">
                ⌖ Inspected Item
              </span>
            )}
            <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5">
              {slot.sectionLabel}
            </span>
            <span className="border border-[#0a0a0a] bg-[#f5f3ed] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
              {draft.kind.toUpperCase()}
            </span>
            {draft.tag.trim() && (
              <span className="bg-[#fef08a] border border-[#0a0a0a] text-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
                #{draft.tag.trim()}
              </span>
            )}
            {isCustomItem ? (
              <span className="bg-[#ede9fe] border border-[#5b21b6] text-[#4c1d95] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
                ★ Custom Added
              </span>
            ) : isCustomized ? (
              <span className="bg-[#dcfce7] border border-[#166534] text-[#14532d] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
                ✓ Saved Live
              </span>
            ) : (
              <span className="bg-[#fefce8] border border-[#a16207]/50 text-[#713f12] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
                Default Slot
              </span>
            )}
            {dirty && (
              <span className="bg-[#dc2626] text-white font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5">
                Unsaved Edit
              </span>
            )}
          </div>
          <h4 className="font-hand font-bold text-2xl sm:text-[1.7rem] leading-none text-[#0a0a0a] m-0">
            {draft.title.trim() || slot.slotLabel}
          </h4>
          <p className="font-type text-[10.5px] text-[#525252] mt-1 mb-0">
            {slot.helperText}
          </p>
        </div>

        <code className="font-type text-[9.5px] text-[#737373] bg-[#f5f3ed] border border-[#0a0a0a]/20 px-1.5 py-0.5 shrink-0">
          {slot.slotId}
        </code>
      </div>

      {/* Main Grid: Preview + Form Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
        {/* Preview Column */}
        <div className="sm:col-span-4 space-y-2">
          {draft.kind === 'photo' ? (
            <div className="border-2 border-[#0a0a0a] bg-[#e4e2dd] aspect-[4/3] overflow-hidden flex items-center justify-center relative">
              {hasMedia ? (
                <img
                  src={draft.mediaUrl}
                  alt={slot.slotLabel}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-3 text-center font-type text-[10px] uppercase tracking-wider text-[#525252]">
                  No photo uploaded yet
                </div>
              )}
            </div>
          ) : draft.kind === 'video' ? (
            <div className="border-2 border-[#0a0a0a] bg-[#0a0a0a] aspect-[4/3] overflow-hidden flex items-center justify-center relative text-white">
              {hasMedia ? (
                <video
                  src={draft.mediaUrl}
                  controls
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-3 text-center font-type text-[10px] uppercase tracking-wider text-[#fef08a]">
                  No video clip linked yet
                </div>
              )}
            </div>
          ) : (
            <div className="border-2 border-[#0a0a0a] bg-[#fefce8] ruled-paper p-3 min-h-[120px] flex flex-col justify-between text-left">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-type text-[9.5px] font-bold uppercase tracking-wider text-[#dc2626]">
                  Text / Story Card
                </span>
                {draft.tag.trim() && (
                  <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase">
                    {draft.tag.trim()}
                  </span>
                )}
              </div>
              <p className="font-hand font-bold text-xl leading-tight text-[#0a0a0a] mt-1 mb-1">
                {draft.title || slot.slotLabel}
              </p>
              <p className="font-type text-[10px] text-[#525252] line-clamp-3 m-0">
                {draft.caption || draft.extra}
              </p>
            </div>
          )}

          {isCustomItem && allowedKinds.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {allowedKinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setDraft((prev) => ({ ...prev, kind: k }));
                    setDirty(true);
                  }}
                  className={`flex-1 font-type text-[9.5px] font-bold uppercase px-2 py-1 border border-[#0a0a0a] cursor-pointer ${
                    draft.kind === k
                      ? 'bg-[#0a0a0a] text-[#facc15]'
                      : 'bg-white text-[#0a0a0a] hover:bg-[#f5f3ed]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Inputs Column */}
        <div className="sm:col-span-8 space-y-2.5">
          {draft.kind === 'photo' && (
            <div className="space-y-2 bg-[#f5f3ed] border border-[#0a0a0a]/30 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 cursor-pointer">
                    <span>{uploadingMedia ? 'Compressing...' : '↑ Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingMedia || saving}
                      onChange={handlePhotoFile}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setPickerOpen(true);
                    }}
                    className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                  >
                    ⊞ Pick from Library ({mediaLibrary.length})
                  </button>
                </div>
                {hasMedia && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setDraft((prev) => ({ ...prev, mediaUrl: '' }));
                      setDirty(true);
                    }}
                    className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                  >
                    Clear Image
                  </button>
                )}
              </div>

              <label className="block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] block mb-0.5">
                  Or Paste Photo URL
                </span>
                <input
                  type="text"
                  value={draft.mediaUrl.startsWith('data:') ? '' : draft.mediaUrl}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, mediaUrl: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder={
                    draft.mediaUrl.startsWith('data:')
                      ? 'Uploaded image stored (paste https://... URL to replace)'
                      : 'https://...'
                  }
                  className="w-full bg-white border border-[#0a0a0a] px-2 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              </label>
            </div>
          )}

          {draft.kind === 'video' && (
            <div className="space-y-2 bg-[#f5f3ed] border border-[#0a0a0a]/30 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {hasServerAuth ? (
                    <label className="inline-flex items-center gap-2 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 cursor-pointer">
                      <span>
                        {uploadingMedia ? 'Uploading Clip...' : '↑ Upload Video (MP4/WebM)'}
                      </span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        disabled={uploadingMedia || saving}
                        onChange={handleVideoFile}
                        className="sr-only"
                      />
                    </label>
                  ) : (
                    <span className="font-type text-[10px] text-[#713f12] bg-[#fefce8] border border-[#a16207]/40 px-2 py-1">
                      Paste a direct MP4/WebM URL below (or sign in with Host Passcode to upload video files).
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setPickerOpen(true);
                    }}
                    className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                  >
                    ⊞ Pick Video ({mediaLibrary.length})
                  </button>
                </div>
                {hasMedia && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setDraft((prev) => ({ ...prev, mediaUrl: '' }));
                      setDirty(true);
                    }}
                    className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                  >
                    Clear Clip
                  </button>
                )}
              </div>

              <label className="block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252] block mb-0.5">
                  Video URL (.mp4 / .webm / /api/media/...)
                </span>
                <input
                  type="text"
                  value={draft.mediaUrl}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, mediaUrl: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="https://... or upload MP4 above"
                  className="w-full bg-white border border-[#0a0a0a] px-2 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              </label>
            </div>
          )}

          {/* Tag / Badge Field (editable across slots & custom additions) */}
          <label className="block">
            <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
              {slot.tagFieldLabel || 'Tag / Badge Label (Optional)'}
            </span>
            <input
              type="text"
              value={draft.tag}
              maxLength={120}
              placeholder="e.g. Childhood, First Light, EXHIBIT A..."
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, tag: e.target.value }));
                setDirty(true);
              }}
              className="w-full bg-[#fefce8] border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs font-bold text-[#0a0a0a]"
            />
          </label>

          {slot.titleFieldLabel && (
            <label className="block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                {slot.titleFieldLabel}
              </span>
              <input
                type="text"
                value={draft.title}
                maxLength={180}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, title: e.target.value }));
                  setDirty(true);
                }}
                className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-hand font-bold text-xl text-[#0a0a0a]"
              />
            </label>
          )}

          {slot.captionFieldLabel && (
            <label className="block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                {slot.captionFieldLabel}
              </span>
              {multilineCaption ? (
                <textarea
                  rows={2}
                  value={draft.caption}
                  maxLength={2000}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, caption: e.target.value }));
                    setDirty(true);
                  }}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              ) : (
                <input
                  type="text"
                  value={draft.caption}
                  maxLength={2000}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, caption: e.target.value }));
                    setDirty(true);
                  }}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              )}
            </label>
          )}

          {slot.slotId === 'site-settings' && (
            <div className="flex flex-wrap gap-2 bg-[#f5f3ed] border border-[#0a0a0a]/30 p-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setDraft((prev) => ({
                    ...prev,
                    extra: updateSiteSettingFlag(
                      prev.extra,
                      'showFamilyPhotos',
                      !showFamilyPhotosToggle
                    ),
                  }));
                  setDirty(true);
                }}
                className={`border-2 border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold uppercase cursor-pointer ${
                  showFamilyPhotosToggle
                    ? 'bg-[#dcfce7] text-[#14532d]'
                    : 'bg-[#fee2e2] text-[#991b1b]'
                }`}
              >
                Family Photo Table: {showFamilyPhotosToggle ? 'SHOWN' : 'HIDDEN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setDraft((prev) => ({
                    ...prev,
                    extra: updateSiteSettingFlag(
                      prev.extra,
                      'includeCoffeeInvite',
                      !showCoffeeInviteToggle
                    ),
                  }));
                  setDirty(true);
                }}
                className={`border-2 border-[#0a0a0a] px-2.5 py-1 font-type text-[10px] font-bold uppercase cursor-pointer ${
                  showCoffeeInviteToggle
                    ? 'bg-[#dcfce7] text-[#14532d]'
                    : 'bg-[#fee2e2] text-[#991b1b]'
                }`}
              >
                Coffee Invite (Scene 09): {showCoffeeInviteToggle ? 'ON' : 'OFF'}
              </button>
            </div>
          )}

          {slot.extraFieldLabel && (
            <label className="block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                {slot.extraFieldLabel}
              </span>
              {multilineExtra || multilineCaption ? (
                <textarea
                  rows={slot.slotId === 'recipient-profile' ? 4 : 2}
                  value={draft.extra}
                  maxLength={3000}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, extra: e.target.value }));
                    setDirty(true);
                  }}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              ) : (
                <input
                  type="text"
                  value={draft.extra}
                  maxLength={3000}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, extra: e.target.value }));
                    setDirty(true);
                  }}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs text-[#0a0a0a]"
                />
              )}
            </label>
          )}

          {slotError && (
            <p className="font-type text-[11px] font-bold text-[#dc2626] m-0">
              {slotError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="submit"
              disabled={!authenticated || saving || uploadingMedia}
              className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : isCustomItem ? 'Save Changes →' : 'Save Slot →'}
            </button>

            {(saved || isCustomItem) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReset()}
                className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-2 cursor-pointer disabled:opacity-50"
              >
                {isCustomItem ? 'Delete Custom Item' : 'Reset to Default'}
              </button>
            )}
          </div>
        </div>
      </div>

      <GlobalMediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        assets={mediaLibrary}
        allowedKinds={draft.kind === 'video' ? ['video'] : ['photo']}
        defaultUsageFilter="Birthday Film"
        heading={`Select ${draft.kind === 'video' ? 'Video' : 'Photo'} for ${slot.slotLabel}`}
        onSelectAsset={(asset) => {
          setDraft((prev) => ({ ...prev, mediaUrl: asset.mediaUrl }));
          setDirty(true);
          onBanner(`Selected "${asset.title}" for "${slot.slotLabel}" — click Save Slot to publish.`);
        }}
      />
    </form>
  );
}

export function AdminInsideMediaStudio({
  authenticated,
  hasServerAuth = false,
  firebaseUser = null,
  sessionToken,
  insideMedia,
  openingPhotoUrl = null,
  mediaLibrary = [],
  mainFilmUnlocked = false,
  mainFilmLockBusy = false,
  onToggleMainFilmLock,
  onInsideMediaUpdated,
  onBanner,
  onOpenFilmPreview,
  onClearAdminSession,
  inspectFocusRequest = null,
  activeCategoryFilter = null,
  activeCategorySeq = 0,
  onCategoryFilterSync,
}: AdminInsideMediaStudioProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>(
    activeCategoryFilter ?? 'all'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedSlotId, setHighlightedSlotId] = useState<string | null>(null);
  const [newLibraryPickerOpen, setNewLibraryPickerOpen] = useState(false);

  const applyFilterMode = (nextMode: FilterMode) => {
    setFilterMode(nextMode);
    onCategoryFilterSync?.(nextMode);
  };

  useEffect(() => {
    if (!activeCategorySeq || !activeCategoryFilter) return;
    setFilterMode(activeCategoryFilter);
    setSearchTerm('');
    setHighlightedSlotId(null);
  }, [activeCategorySeq, activeCategoryFilter]);

  useEffect(() => {
    if (!inspectFocusRequest || inspectFocusRequest.tab !== 'inside') return;
    const targetCategory = inspectFocusRequest.insideCategory;
    const targetSlot = inspectFocusRequest.insideSlotId || null;

    applyFilterMode(targetCategory ?? 'all');
    setSearchTerm('');
    setHighlightedSlotId(targetSlot);

    if (!targetSlot) return;

    const findCard = () => {
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(targetSlot)
          : targetSlot.replace(/"/g, '\\"');
      return document.querySelector<HTMLElement>(
        `[data-inside-slot-card="${escaped}"]`
      );
    };

    const t1 = window.setTimeout(() => {
      const el = findCard();
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        applyFilterMode('all');
        window.setTimeout(() => {
          findCard()?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
      }
    }, 80);

    return () => window.clearTimeout(t1);
  }, [inspectFocusRequest]);

  // Main Part section visibility switchboard state
  const resolvedSiteSettings = useMemo(
    () => resolveSiteBehaviorSettings(insideMedia),
    [insideMedia]
  );
  const [visibilityDraft, setVisibilityDraft] = useState<SiteBehaviorSettings>(
    resolvedSiteSettings
  );
  const [visibilityDirty, setVisibilityDirty] = useState(false);
  const [visibilitySaving, setVisibilitySaving] = useState(false);

  useEffect(() => {
    if (!visibilityDirty) {
      setVisibilityDraft(resolvedSiteSettings);
    }
  }, [resolvedSiteSettings, visibilityDirty]);

  // Custom item creator state
  const [creatorOpen, setCreatorOpen] = useState(true);
  const [targetId, setTargetId] = useState(INSIDE_CUSTOM_SECTION_TARGETS[0].id);
  const selectedTarget = useMemo(
    () =>
      INSIDE_CUSTOM_SECTION_TARGETS.find((t) => t.id === targetId) ??
      INSIDE_CUSTOM_SECTION_TARGETS[0],
    [targetId]
  );
  const [newKind, setNewKind] = useState<InsideMediaKind>(
    INSIDE_CUSTOM_SECTION_TARGETS[0].defaultKind
  );

  // Sync the custom item creator's target when switching Main Page sections
  useEffect(() => {
    if (
      filterMode === 'all' ||
      filterMode === 'uploaded' ||
      filterMode === 'custom' ||
      filterMode === 'missing'
    ) {
      return;
    }
    const matchingTarget = INSIDE_CUSTOM_SECTION_TARGETS.find(
      (t) => t.category === filterMode
    );
    if (matchingTarget && selectedTarget.category !== filterMode) {
      setTargetId(matchingTarget.id);
      setNewKind(matchingTarget.defaultKind);
    }
  }, [filterMode, selectedTarget.category]);
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newExtra, setNewExtra] = useState('');
  const [newUploading, setNewUploading] = useState(false);
  const [newSaving, setNewSaving] = useState(false);
  const [newError, setNewError] = useState('');

  // Shared Interactive Album bulk uploader state
  const [albumTag, setAlbumTag] = useState('');
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumCaption, setAlbumCaption] = useState('');
  const [albumBusy, setAlbumBusy] = useState(false);
  const [albumError, setAlbumError] = useState('');

  const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);

  const albumPhotos = useMemo(
    () => resolveHostAlbumPhotos(insideMedia),
    [insideMedia]
  );

  const customSlotMetas = useMemo(() => {
    return Object.values(insideMedia)
      .filter((entry) => isCustomInsideSlotId(entry.slotId))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => customEntryToSlotMeta(entry));
  }, [insideMedia]);

  const customizedCount = useMemo(() => {
    let count = 0;
    for (const slot of INSIDE_MEDIA_SLOTS) {
      if (
        insideMedia[slot.slotId] ||
        (slot.slotId === 'opening-polaroid' &&
          openingPhotoUrl &&
          openingPhotoUrl.trim())
      ) {
        count += 1;
      }
    }
    return count;
  }, [insideMedia, openingPhotoUrl]);

  const filteredSlots = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const combinedSlots: InsideMediaSlotMeta[] = [
      ...customSlotMetas,
      ...INSIDE_MEDIA_SLOTS,
    ];

    return combinedSlots.filter((slot) => {
      const savedEntry = insideMedia[slot.slotId];
      const isCustom = isCustomInsideSlotId(slot.slotId);
      const hasSaved = Boolean(
        savedEntry ||
          (slot.slotId === 'opening-polaroid' &&
            openingPhotoUrl &&
            openingPhotoUrl.trim())
      );

      if (filterMode === 'uploaded' && !hasSaved) return false;
      if (filterMode === 'custom' && !isCustom) return false;
      if (filterMode === 'missing' && (hasSaved || isCustom)) return false;
      if (
        filterMode !== 'all' &&
        filterMode !== 'uploaded' &&
        filterMode !== 'custom' &&
        filterMode !== 'missing' &&
        slot.category !== filterMode
      ) {
        return false;
      }

      if (!q) return true;
      return (
        slot.slotLabel.toLowerCase().includes(q) ||
        slot.sectionLabel.toLowerCase().includes(q) ||
        slot.helperText.toLowerCase().includes(q) ||
        slot.slotId.toLowerCase().includes(q) ||
        (savedEntry?.tag || slot.defaultTag || '').toLowerCase().includes(q) ||
        (savedEntry?.title || slot.defaultTitle || '').toLowerCase().includes(q) ||
        (savedEntry?.caption || slot.defaultCaption || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [filterMode, searchTerm, insideMedia, openingPhotoUrl, customSlotMetas]);

  const persistEntry = async (entry: InsideMediaEntry): Promise<void> => {
    let nextMap: Record<string, InsideMediaEntry> = {
      ...insideMedia,
      [entry.slotId]: entry,
    };
    let nextOpening: string | null | undefined =
      entry.slotId === 'opening-polaroid' ? entry.mediaUrl || null : undefined;

    if (hasServerAuth || !cloudReady) {
      const res = await adminFetch(
        `/api/admin/inside-media/${encodeURIComponent(entry.slotId)}`,
        sessionToken,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: entry.category,
            kind: entry.kind,
            mediaUrl: entry.mediaUrl,
            tag: entry.tag ?? '',
            title: entry.title ?? '',
            caption: entry.caption ?? '',
            extra: entry.extra ?? '',
          }),
        }
      );

      if (res.status === 401 && hasServerAuth) {
        onClearAdminSession?.();
      }
      if (!res.ok) {
        if (!cloudReady || res.status !== 401) {
          const errData = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errData.error || 'Could not save to server.');
        }
      } else {
        const data = (await res.json()) as {
          item?: InsideMediaEntry;
          insideMedia?: InsideMediaEntry[];
          openingPhotoUrl?: string | null;
        };
        if (Array.isArray(data.insideMedia)) {
          nextMap = {
            ...nextMap,
            ...insideMediaListToMap(data.insideMedia),
          };
        }
        if ('openingPhotoUrl' in data) {
          nextOpening = data.openingPhotoUrl ?? null;
        }
      }
    }

    if (cloudReady) {
      await saveInsideMediaToFirestore(firebaseUser, entry);
      if (entry.slotId === 'opening-polaroid') {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          openingPhotoUrl: entry.mediaUrl || null,
        });
      }
    }

    onInsideMediaUpdated(nextMap, nextOpening);
    onBanner(
      cloudReady
        ? `Saved "${entry.title || entry.slotId}" live & synced to Cloud DB!`
        : `Saved "${entry.title || entry.slotId}" to server!`
    );
  };

  const resetEntry = async (slot: InsideMediaSlotMeta): Promise<void> => {
    const isCustom = isCustomInsideSlotId(slot.slotId);
    let nextMap: Record<string, InsideMediaEntry> = { ...insideMedia };
    delete nextMap[slot.slotId];
    let nextOpening: string | null | undefined =
      slot.slotId === 'opening-polaroid' ? null : undefined;

    if (hasServerAuth || !cloudReady) {
      const res = await adminFetch(
        `/api/admin/inside-media/${encodeURIComponent(slot.slotId)}`,
        sessionToken,
        { method: 'DELETE' }
      );
      if (res.status === 401 && hasServerAuth) {
        onClearAdminSession?.();
      }
      if (res.ok) {
        const data = (await res.json()) as {
          insideMedia?: InsideMediaEntry[];
          openingPhotoUrl?: string | null;
        };
        if (Array.isArray(data.insideMedia)) {
          nextMap = insideMediaListToMap(data.insideMedia);
        }
        if ('openingPhotoUrl' in data) {
          nextOpening = data.openingPhotoUrl ?? null;
        }
      } else if (!cloudReady || res.status !== 401) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            (isCustom ? 'Could not delete item.' : 'Could not reset slot.')
        );
      }
    }

    if (cloudReady) {
      await deleteInsideMediaFromFirestore(firebaseUser, slot.slotId);
      if (slot.slotId === 'opening-polaroid') {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          openingPhotoUrl: null,
        });
      }
    }

    onInsideMediaUpdated(nextMap, nextOpening);
    onBanner(
      isCustom
        ? `Deleted custom item "${slot.slotLabel}".`
        : `Reset "${slot.slotLabel}" back to default.`
    );
  };

  const handleSelectTarget = (nextTargetId: string) => {
    setTargetId(nextTargetId);
    const nextTarget =
      INSIDE_CUSTOM_SECTION_TARGETS.find((t) => t.id === nextTargetId) ??
      INSIDE_CUSTOM_SECTION_TARGETS[0];
    setNewKind(nextTarget.defaultKind);
    setNewError('');
    soundEngine.playPaperTap();
  };

  const handleNewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewError('');
    setNewUploading(true);
    try {
      const dataUrl = await compressInsidePhotoImage(file);
      setNewMediaUrl(dataUrl);
      soundEngine.playPaperTap();
    } catch (err) {
      setNewError(
        err instanceof Error ? err.message : 'Could not compress photo.'
      );
    } finally {
      setNewUploading(false);
    }
  };

  const handleNewVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewError('');
    setNewUploading(true);
    try {
      const uploaded = await uploadCheckpointVideo(file, sessionToken);
      setNewMediaUrl(uploaded.mediaUrl);
      soundEngine.playUnlockChime();
    } catch (err) {
      setNewError(
        err instanceof Error ? err.message : 'Could not upload video clip.'
      );
    } finally {
      setNewUploading(false);
    }
  };

  const handleCreateCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || newSaving || newUploading) return;

    const cleanMedia = newKind === 'text' ? '' : newMediaUrl.trim();
    const cleanTag = newTag.trim().slice(0, 120);
    const cleanTitle = newTitle.trim().slice(0, 180);
    const cleanCaption = newCaption.trim().slice(0, 2000);
    const cleanExtra = newExtra.trim().slice(0, 3000);

    if (newKind === 'photo' && !cleanMedia) {
      setNewError('Upload a photo or paste an image URL first.');
      return;
    }
    if (newKind === 'video' && !cleanMedia) {
      setNewError('Upload an MP4/WebM clip or paste a video URL first.');
      return;
    }
    if (
      newKind === 'text' &&
      !cleanTitle &&
      !cleanCaption &&
      !cleanTag &&
      !cleanExtra
    ) {
      setNewError('Add a title, tag, or message text before publishing.');
      return;
    }

    setNewError('');
    setNewSaving(true);
    try {
      const rand = Math.random().toString(36).slice(2, 7);
      const slotId = `${selectedTarget.prefix}${Date.now()}-${rand}`;
      const entry: InsideMediaEntry = {
        slotId,
        category: selectedTarget.category,
        kind: newKind,
        mediaUrl: cleanMedia,
        ...(cleanTag ? { tag: cleanTag } : {}),
        ...(cleanTitle ? { title: cleanTitle } : {}),
        ...(cleanCaption ? { caption: cleanCaption } : {}),
        ...(cleanExtra ? { extra: cleanExtra } : {}),
        isPublic: true,
        updatedAt: Date.now(),
      };
      await persistEntry(entry);
      setNewMediaUrl('');
      setNewTag('');
      setNewTitle('');
      setNewCaption('');
      setNewExtra('');
      setSearchTerm('');
      if (filterMode === 'missing') {
        setFilterMode('all');
      }
      soundEngine.playUnlockChime();
    } catch (err) {
      setNewError(
        err instanceof Error ? err.message : 'Could not publish new item.'
      );
    } finally {
      setNewSaving(false);
    }
  };

  const handleBulkAlbumUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files ? Array.from(e.target.files).slice(0, 8) : [];
    e.target.value = '';
    if (files.length === 0 || !authenticated) return;

    setAlbumError('');
    setAlbumBusy(true);
    let workingMap = { ...insideMedia };
    let uploadedCount = 0;

    try {
      for (const file of files) {
        const dataUrl = await compressInsidePhotoImage(file);
        const rand = Math.random().toString(36).slice(2, 7);
        const slotId = `album-${Date.now()}-${rand}`;
        const label =
          albumTitle.trim() ||
          file.name.replace(/\.[^/.]+$/, '').slice(0, 32) ||
          'Shared Memory';
        const caption =
          albumCaption.trim() || 'Added by host to the keepsake wall';
        const tag = albumTag.trim().slice(0, 120);

        const entry: InsideMediaEntry = {
          slotId,
          category: 'carousel',
          kind: 'photo',
          mediaUrl: dataUrl,
          ...(tag ? { tag } : {}),
          title: label.slice(0, 180),
          caption: caption.slice(0, 2000),
          isPublic: true,
          updatedAt: Date.now(),
        };

        if (hasServerAuth || !cloudReady) {
          const res = await adminFetch(
            `/api/admin/inside-media/${encodeURIComponent(slotId)}`,
            sessionToken,
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                category: entry.category,
                kind: entry.kind,
                mediaUrl: entry.mediaUrl,
                tag: entry.tag ?? '',
                title: entry.title,
                caption: entry.caption,
              }),
            }
          );
          if (!res.ok && (!cloudReady || res.status !== 401)) {
            const errData = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            throw new Error(errData.error || 'Could not upload album photo.');
          }
        }

        if (cloudReady) {
          await saveInsideMediaToFirestore(firebaseUser, entry);
        }

        workingMap[slotId] = entry;
        uploadedCount += 1;
      }

      onInsideMediaUpdated(workingMap);
      setAlbumTag('');
      setAlbumTitle('');
      setAlbumCaption('');
      soundEngine.playUnlockChime();
      onBanner(
        `Uploaded ${uploadedCount} shared ${
          uploadedCount === 1 ? 'photo' : 'photos'
        } to the Interactive Album & Carousel!`
      );
    } catch (err) {
      if (uploadedCount > 0) {
        onInsideMediaUpdated(workingMap);
      }
      setAlbumError(
        err instanceof Error ? err.message : 'Bulk album upload failed.'
      );
    } finally {
      setAlbumBusy(false);
    }
  };

  const handleDeleteAlbumPhoto = async (slotId: string) => {
    if (!authenticated || albumBusy) return;
    setAlbumBusy(true);
    setAlbumError('');
    try {
      const nextMap = { ...insideMedia };
      delete nextMap[slotId];

      if (hasServerAuth || !cloudReady) {
        await adminFetch(
          `/api/admin/inside-media/${encodeURIComponent(slotId)}`,
          sessionToken,
          { method: 'DELETE' }
        ).catch(() => {});
      }
      if (cloudReady) {
        await deleteInsideMediaFromFirestore(firebaseUser, slotId);
      }
      onInsideMediaUpdated(nextMap);
      soundEngine.playPaperTap();
      onBanner('Removed photo from Shared Interactive Album.');
    } catch (err) {
      setAlbumError(
        err instanceof Error ? err.message : 'Could not delete album photo.'
      );
    } finally {
      setAlbumBusy(false);
    }
  };

  const showAlbumSection =
    filterMode === 'all' ||
    filterMode === 'uploaded' ||
    filterMode === 'custom' ||
    filterMode === 'carousel';

  const isFocusedCategory =
    filterMode !== 'all' &&
    filterMode !== 'uploaded' &&
    filterMode !== 'custom' &&
    filterMode !== 'missing';

  const focusedCategoryInfo = isFocusedCategory
    ? INSIDE_MEDIA_CATEGORY_LABELS[filterMode]
    : null;

  return (
    <div className="space-y-4">
      {/* Studio Hero Header OR Focused Main-Page Section Header */}
      {isFocusedCategory && focusedCategoryInfo ? (
        <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#facc15]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
                Main Page · {focusedCategoryInfo.badge}
              </span>
              <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5 m-0">
                {focusedCategoryInfo.label}
              </h3>
              <p className="font-type text-[11px] text-[#e5e5e5] mt-1.5 mb-0 leading-relaxed">
                {focusedCategoryInfo.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  applyFilterMode('all');
                }}
                className="bg-[#171717] hover:bg-[#262626] text-[#fef08a] border border-white/40 font-type text-[10px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer whitespace-nowrap"
              >
                ← Access &amp; Visibility Switches
              </button>
              {onOpenFilmPreview && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUnlockChime();
                    onOpenFilmPreview();
                  }}
                  className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-2 cursor-pointer whitespace-nowrap"
                >
                  Open Film →
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#facc15]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
                  Main Page (&quot;Birthday Film&quot;) · Access Gate &amp; All Chapters
                </span>
                <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5 m-0">
                  Control Access, Visibility &amp; Every Chapter Inside
                </h3>
                <p className="font-type text-[11px] text-[#e5e5e5] mt-1.5 mb-0 leading-relaxed">
                  Unlock the Main Birthday Film early or keep it sealed until countdown reaches zero, toggle which sections appear, or pick any chapter from the left sidebar to edit only that section.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="bg-[#171717] border border-[#facc15]/60 px-3 py-1.5 text-center">
                  <span className="block font-type text-[9px] uppercase text-[#fef08a]">
                    Preset · Custom
                  </span>
                  <span className="font-hand font-bold text-2xl text-[#facc15] leading-none tabular-nums">
                    {customizedCount}/{INSIDE_MEDIA_SLOTS.length} · +{customSlotMetas.length}
                  </span>
                </div>
                {onOpenFilmPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUnlockChime();
                      onOpenFilmPreview();
                    }}
                    className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3.5 py-2.5 cursor-pointer whitespace-nowrap"
                  >
                    Open Birthday Film →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Main Part ("Inside") Visitor Access & Section Visibility Switchboard */}
          <div className="bg-[#fffefa] border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[3px_4px_0_#0a0a0a]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#0a0a0a]/25 pb-3">
          <div className="min-w-0 flex-1">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
              Main Section Controls · Access &amp; Chapter Visibility
            </span>
            <h4 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-[#0a0a0a] m-0 mt-0.5">
              {mainFilmUnlocked
                ? 'Main Birthday Film Unlocked for Visitors ✦'
                : 'Main Birthday Film Locked Until Birthday 🔒'}
            </h4>
            <p className="font-type text-[10.5px] text-[#525252] mt-1 mb-0">
              Unlock the Main Inside experience early for all visitors, or keep it sealed until the countdown finishes while choosing which chapters appear inside.
            </p>
          </div>
          {onToggleMainFilmLock && (
            <button
              type="button"
              disabled={!authenticated || mainFilmLockBusy}
              onClick={onToggleMainFilmLock}
              className={`border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[42px] disabled:opacity-50 ${
                mainFilmUnlocked
                  ? 'bg-[#0a0a0a] text-[#facc15] hover:bg-[#262626]'
                  : 'bg-[#dc2626] text-white hover:bg-[#b91c1c] shadow-[2px_3px_0_#0a0a0a]'
              }`}
            >
              {mainFilmLockBusy
                ? 'Updating...'
                : mainFilmUnlocked
                ? 'Re-Lock Until Birthday 🔒'
                : 'Unlock Main Film Early →'}
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a]">
              Chapters &amp; Sections Shown Inside ({MAIN_SECTION_VISIBILITY_KEYS.filter(({ key }) => visibilityDraft[key]).length}/{MAIN_SECTION_VISIBILITY_KEYS.length})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setVisibilityDraft((prev) => {
                    const next = { ...prev };
                    for (const { key } of MAIN_SECTION_VISIBILITY_KEYS) {
                      next[key] = true;
                    }
                    return next;
                  });
                  setVisibilityDirty(true);
                }}
                className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-2 py-1 cursor-pointer"
              >
                Show All Sections
              </button>
              <button
                type="button"
                disabled={!authenticated || visibilitySaving || !visibilityDirty}
                onClick={async () => {
                  if (!authenticated || visibilitySaving) return;
                  setVisibilitySaving(true);
                  try {
                    const existingSite = insideMedia['site-settings'];
                    await persistEntry({
                      slotId: 'site-settings',
                      category: 'hero_clips',
                      kind: 'text',
                      mediaUrl: '',
                      tag: existingSite?.tag ?? 'SETTINGS',
                      title: visibilityDraft.coffeeInviteLine,
                      caption: visibilityDraft.noPressureLine,
                      extra: serializeSiteBehaviorExtra(visibilityDraft),
                      isPublic: true,
                      updatedAt: Date.now(),
                    });
                    setVisibilityDirty(false);
                    soundEngine.playUnlockChime();
                  } catch (err) {
                    onBanner(
                      err instanceof Error
                        ? err.message
                        : 'Could not save section visibility.'
                    );
                  } finally {
                    setVisibilitySaving(false);
                  }
                }}
                className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1 cursor-pointer disabled:opacity-50"
              >
                {visibilitySaving
                  ? 'Saving...'
                  : visibilityDirty
                  ? 'Save Visibility Switches →'
                  : '✓ Visibility Saved'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            <label className="flex items-center gap-2 bg-[#fefce8] border border-[#0a0a0a]/40 px-2.5 py-1.5 font-type text-[10.5px] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={visibilityDraft.showFamilyPhotos}
                onChange={(e) => {
                  setVisibilityDraft((prev) => ({
                    ...prev,
                    showFamilyPhotos: e.target.checked,
                  }));
                  setVisibilityDirty(true);
                }}
                className="accent-[#dc2626]"
              />
              <span>Show Family Table Photos</span>
            </label>
            <label className="flex items-center gap-2 bg-[#fefce8] border border-[#0a0a0a]/40 px-2.5 py-1.5 font-type text-[10.5px] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={visibilityDraft.includeCoffeeInvite}
                onChange={(e) => {
                  setVisibilityDraft((prev) => ({
                    ...prev,
                    includeCoffeeInvite: e.target.checked,
                  }));
                  setVisibilityDirty(true);
                }}
                className="accent-[#dc2626]"
              />
              <span>Include Coffee Invite Card</span>
            </label>
            {MAIN_SECTION_VISIBILITY_KEYS.map(({ key, label }) => (
              <label
                key={key}
                className={`flex items-center gap-2 border px-2.5 py-1.5 font-type text-[10.5px] font-bold cursor-pointer ${
                  visibilityDraft[key]
                    ? 'bg-white border-[#0a0a0a]/50 text-[#0a0a0a]'
                    : 'bg-[#fee2e2]/60 border-[#991b1b]/50 text-[#991b1b]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={visibilityDraft[key]}
                  onChange={(e) => {
                    setVisibilityDraft((prev) => ({
                      ...prev,
                      [key]: e.target.checked,
                    }));
                    setVisibilityDirty(true);
                  }}
                  className="accent-[#dc2626]"
                />
                <span className="truncate">{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Add New Custom Photo, Tag, Text, or Video Creator */}
      <div className="bg-[#fffefa] border-2 border-[#0a0a0a] shadow-[4px_5px_0_#facc15]">
        <div className="bg-[#facc15] border-b-2 border-[#0a0a0a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#0a0a0a] block">
              Create &amp; Publish Anywhere Inside
            </span>
            <h4 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-[#0a0a0a] m-0">
              ＋ Add New Picture, Tag, Text, or Video
            </h4>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setCreatorOpen((prev) => !prev);
            }}
            className="bg-[#0a0a0a] text-[#fffefa] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer"
          >
            {creatorOpen ? 'Collapse Creator −' : 'Open Creator ＋'}
          </button>
        </div>

        {creatorOpen && (
          <form onSubmit={handleCreateCustomItem} className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <label className="sm:col-span-8 block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-1">
                  1. Choose Where This Appears
                </span>
                <select
                  value={targetId}
                  onChange={(e) => handleSelectTarget(e.target.value)}
                  className="w-full bg-[#fefce8] border-2 border-[#0a0a0a] px-3 py-2 font-type text-xs font-bold text-[#0a0a0a]"
                >
                  {INSIDE_CUSTOM_SECTION_TARGETS.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="sm:col-span-4">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-1">
                  2. Item Format
                </span>
                <div className="flex gap-1.5">
                  {selectedTarget.allowedKinds.map((kindOption) => (
                    <button
                      key={kindOption}
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        setNewKind(kindOption);
                      }}
                      className={`flex-1 border-2 border-[#0a0a0a] py-1.5 font-type text-[10px] font-bold uppercase cursor-pointer ${
                        newKind === kindOption
                          ? 'bg-[#0a0a0a] text-[#facc15]'
                          : 'bg-white text-[#0a0a0a] hover:bg-[#f5f3ed]'
                      }`}
                    >
                      {kindOption}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="font-type text-[10.5px] text-[#525252] m-0 bg-[#f5f3ed] border border-[#0a0a0a]/20 px-2.5 py-1.5">
              {selectedTarget.helperText}
            </p>

            {/* Media Uploader / URL (when photo or video) */}
            {newKind === 'photo' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#f5f3ed] border border-[#0a0a0a]/30 p-3 items-center">
                <div className="sm:col-span-3 aspect-[4/3] border-2 border-[#0a0a0a] bg-[#e4e2dd] overflow-hidden flex items-center justify-center">
                  {newMediaUrl.trim() ? (
                    <img
                      src={newMediaUrl}
                      alt="New custom upload preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-type text-[9.5px] text-[#525252] text-center px-2 uppercase">
                      Photo Preview
                    </span>
                  )}
                </div>
                <div className="sm:col-span-9 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 cursor-pointer">
                      <span>{newUploading ? 'Compressing...' : '↑ Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={!authenticated || newUploading || newSaving}
                        onChange={handleNewPhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        setNewLibraryPickerOpen(true);
                      }}
                      className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                    >
                      ⊞ Pick from Library ({mediaLibrary.length})
                    </button>
                    {newMediaUrl.trim() && (
                      <button
                        type="button"
                        onClick={() => setNewMediaUrl('')}
                        className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                      >
                        Clear Photo
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={newMediaUrl.startsWith('data:') ? '' : newMediaUrl}
                    onChange={(e) => setNewMediaUrl(e.target.value)}
                    placeholder={
                      newMediaUrl.startsWith('data:')
                        ? 'Uploaded image ready (or paste https:// URL to replace)'
                        : 'Or paste photo URL (https://...)'
                    }
                    className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                  />
                </div>
              </div>
            )}

            {newKind === 'video' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#f5f3ed] border border-[#0a0a0a]/30 p-3 items-center">
                <div className="sm:col-span-4 aspect-[4/3] border-2 border-[#0a0a0a] bg-[#0a0a0a] overflow-hidden flex items-center justify-center text-white">
                  {newMediaUrl.trim() ? (
                    <video
                      src={newMediaUrl}
                      controls
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-type text-[9.5px] text-[#fef08a] text-center px-2 uppercase">
                      Video Clip Preview
                    </span>
                  )}
                </div>
                <div className="sm:col-span-8 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {hasServerAuth ? (
                      <label className="inline-flex items-center gap-2 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 cursor-pointer">
                        <span>
                          {newUploading
                            ? 'Uploading Video...'
                            : '↑ Upload Video (MP4/WebM)'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          disabled={!authenticated || newUploading || newSaving}
                          onChange={handleNewVideoUpload}
                          className="sr-only"
                        />
                      </label>
                    ) : (
                      <p className="font-type text-[10px] text-[#713f12] bg-[#fefce8] border border-[#a16207]/40 px-2 py-1 m-0">
                        Paste a direct MP4/WebM URL below (or sign in with Host Passcode to upload video files).
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        setNewLibraryPickerOpen(true);
                      }}
                      className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                    >
                      ⊞ Pick Video ({mediaLibrary.length})
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newMediaUrl}
                    onChange={(e) => setNewMediaUrl(e.target.value)}
                    placeholder="https://... or upload MP4 above"
                    className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                  {selectedTarget.tagLabel}
                </span>
                <input
                  type="text"
                  value={newTag}
                  maxLength={120}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder={selectedTarget.tagPlaceholder}
                  className="w-full bg-[#fefce8] border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs font-bold"
                />
              </label>

              <label className="block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                  {selectedTarget.titleLabel}
                </span>
                <input
                  type="text"
                  value={newTitle}
                  maxLength={180}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={selectedTarget.titlePlaceholder}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-hand font-bold text-xl"
                />
              </label>
            </div>

            <label className="block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                {selectedTarget.captionLabel}
              </span>
              <textarea
                rows={2}
                value={newCaption}
                maxLength={2000}
                onChange={(e) => setNewCaption(e.target.value)}
                placeholder={selectedTarget.captionPlaceholder}
                className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
              />
            </label>

            {selectedTarget.extraLabel && (
              <label className="block">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block mb-0.5">
                  {selectedTarget.extraLabel}
                </span>
                <textarea
                  rows={2}
                  value={newExtra}
                  maxLength={3000}
                  onChange={(e) => setNewExtra(e.target.value)}
                  placeholder={selectedTarget.extraPlaceholder || ''}
                  className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                />
              </label>
            )}

            {newError && (
              <p className="font-type text-[11px] font-bold text-[#dc2626] m-0">
                {newError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="submit"
                disabled={!authenticated || newSaving || newUploading}
                className="bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 cursor-pointer shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
              >
                {newSaving
                  ? 'Publishing Live...'
                  : `＋ Publish to ${selectedTarget.label.split('(')[0].trim()} →`}
              </button>
              <span className="font-type text-[10px] text-[#525252]">
                Instantly appears inside the Birthday Film and editable below.
              </span>
            </div>
          </form>
        )}
      </div>

      {/* Category Filters & Search */}
      <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              id: 'all' as const,
              label: `All (${INSIDE_MEDIA_SLOTS.length + customSlotMetas.length})`,
            },
            {
              id: 'custom' as const,
              label: `★ Custom Added (${customSlotMetas.length})`,
            },
            {
              id: 'uploaded' as const,
              label: `Saved (${customizedCount + customSlotMetas.length})`,
            },
            {
              id: 'missing' as const,
              label: `Default (${INSIDE_MEDIA_SLOTS.length - customizedCount})`,
            },
            ...(Object.entries(INSIDE_MEDIA_CATEGORY_LABELS) as Array<
              [InsideMediaCategory, { label: string }]
            >).map(([key, info]) => ({
              id: key,
              label: info.label,
            })),
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                applyFilterMode(btn.id);
              }}
              className={`font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 border-2 border-[#0a0a0a] cursor-pointer ${
                filterMode === btn.id
                  ? 'bg-[#facc15] text-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                  : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search slot name, tag, text, scene, or ID (e.g. Childhood, Café, Q&A, F.I.R., Locker)..."
          className="w-full bg-white border-2 border-[#0a0a0a] px-3 py-2 font-type text-xs text-[#0a0a0a]"
        />
      </div>

      {/* Shared Interactive Album Bulk Multi-Uploader */}
      {showAlbumSection && (
        <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[3px_3px_0_#0a0a0a]">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2">
            <div>
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
                Chapter V · Pin Your Own Memories + Snapshots Carousel
              </span>
              <h4 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] m-0 mt-0.5">
                Shared Interactive Album ({albumPhotos.length} uploaded)
              </h4>
              <p className="font-type text-[10.5px] text-[#525252] mt-1 mb-0">
                Bulk-upload up to 8 photos at once — every print here appears live across all shared devices in the Interactive Photo Album and Snapshot Carousel.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <label className="sm:col-span-3 block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider block mb-1">
                Tag (Optional)
              </span>
              <input
                type="text"
                value={albumTag}
                onChange={(e) => setAlbumTag(e.target.value)}
                placeholder="e.g. 35mm Print"
                maxLength={60}
                className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
              />
            </label>
            <label className="sm:col-span-3 block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider block mb-1">
                Polaroid Title (Optional)
              </span>
              <input
                type="text"
                value={albumTitle}
                onChange={(e) => setAlbumTitle(e.target.value)}
                placeholder="e.g. Coffee Run Memory"
                maxLength={60}
                className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-hand font-bold text-xl"
              />
            </label>
            <label className="sm:col-span-3 block">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider block mb-1">
                Caption Note (Optional)
              </span>
              <input
                type="text"
                value={albumCaption}
                onChange={(e) => setAlbumCaption(e.target.value)}
                placeholder="Added to our birthday album"
                maxLength={140}
                className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
              />
            </label>
            <div className="sm:col-span-3">
              <label className="w-full inline-flex items-center justify-center gap-2 bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer shadow-[2px_3px_0_#0a0a0a]">
                <span>{albumBusy ? 'Uploading...' : '+ Upload Photos'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  disabled={!authenticated || albumBusy}
                  onChange={handleBulkAlbumUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {albumError && (
            <p className="font-type text-xs font-bold text-[#dc2626] m-0">
              {albumError}
            </p>
          )}

          {albumPhotos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {albumPhotos.map((ph) => {
                const isInspectedAlbum = highlightedSlotId === ph.id;
                return (
                <div
                  key={ph.id}
                  data-inside-slot-card={ph.id}
                  className={`bg-white border-2 border-[#0a0a0a] p-1.5 relative group flex flex-col justify-between ${
                    isInspectedAlbum
                      ? 'ring-4 ring-[#facc15] shadow-[0_0_0_4px_#0a0a0a]'
                      : ''
                  }`}
                >
                  <div className="aspect-square bg-[#e4e2dd] overflow-hidden border border-[#0a0a0a]/20 relative">
                    <img
                      src={ph.imageUrl}
                      alt={ph.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {ph.tag && (
                      <span className="absolute top-1 left-1 bg-[#facc15] border border-[#0a0a0a] font-type text-[8px] font-bold uppercase px-1 py-0.5">
                        {ph.tag}
                      </span>
                    )}
                  </div>
                  <p className="font-hand font-bold text-lg leading-tight text-[#0a0a0a] truncate mt-1 mb-0">
                    {ph.label}
                  </p>
                  <button
                    type="button"
                    disabled={albumBusy}
                    onClick={() => void handleDeleteAlbumPhoto(ph.id)}
                    aria-label={`Remove ${ph.label}`}
                    className="mt-1 bg-[#fee2e2] hover:bg-[#dc2626] hover:text-white text-[#991b1b] border border-[#0a0a0a] font-type text-[9px] font-bold uppercase py-0.5 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Individual & Custom Slots */}
      {filteredSlots.length === 0 ? (
        <div className="bg-[#fffefa] border-2 border-dashed border-[#0a0a0a]/40 p-8 text-center font-type text-xs text-[#525252]">
          No slots match your current filter or search.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSlots.map((slot) => (
            <InsideSlotEditorCard
              key={slot.slotId}
              slot={slot}
              saved={insideMedia[slot.slotId]}
              openingPhotoUrl={openingPhotoUrl}
              mediaLibrary={mediaLibrary}
              authenticated={authenticated}
              hasServerAuth={hasServerAuth}
              cloudReady={cloudReady}
              firebaseUser={firebaseUser}
              sessionToken={sessionToken}
              onSaveEntry={persistEntry}
              onResetSlot={resetEntry}
              onBanner={onBanner}
              isInspected={highlightedSlotId === slot.slotId}
            />
          ))}
        </div>
      )}

      <GlobalMediaPickerModal
        open={newLibraryPickerOpen}
        onClose={() => setNewLibraryPickerOpen(false)}
        assets={mediaLibrary}
        allowedKinds={newKind === 'video' ? ['video'] : ['photo']}
        defaultUsageFilter="Birthday Film"
        heading={`Select ${newKind === 'video' ? 'Video' : 'Photo'} for ${selectedTarget.label}`}
        onSelectAsset={(asset) => {
          setNewMediaUrl(asset.mediaUrl);
          if (!newTitle.trim() && asset.title) {
            setNewTitle(asset.title);
          }
          onBanner(`Selected "${asset.title}" from Global Media Library!`);
        }}
      />
    </div>
  );
}
