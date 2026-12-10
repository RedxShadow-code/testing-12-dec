import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckSquare,
  Copy,
  Film,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Square,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { soundEngine } from '../lib/sound';
import { adminFetch } from '../lib/adminAuth';
import { isVerifiedHostFirebaseUser } from '../lib/firebase';
import {
  batchUpdateMediaLibraryTagsInFirestore,
  deleteMediaLibraryAssetFromFirestore,
  saveMediaLibraryAssetToFirestore,
  type HostCheckpointDraft,
} from '../lib/firestoreStore';
import { compressInsidePhotoImage, type InsideMediaEntry } from '../lib/insideMedia';
import type { MysteryPayload } from '../lib/crypto';
import { uploadCheckpointVideo } from './AdminCheckpointStudio';
import {
  applyBatchTagEdit,
  collectAppMediaUsage,
  createGlobalAssetId,
  inferMediaKindFromUrl,
  MEDIA_USAGE_TAGS,
  type BatchTagEditMode,
  type GlobalMediaAsset,
  type InUseMediaReference,
  type MediaAssetKind,
  type MediaUsageTag,
} from '../lib/mediaLibrary';

interface AdminMediaLibraryTabProps {
  authenticated: boolean;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  sessionToken: string | null;
  mediaLibrary: GlobalMediaAsset[];
  onMediaLibraryChange: (next: GlobalMediaAsset[]) => void;
  onClearAdminSession: () => void;
  onShowBanner: (msg: string) => void;
  // Context for scanning currently active media across the site
  openingPhotoUrl?: string | null;
  insideMedia?: Record<string, InsideMediaEntry>;
  hostDrafts?: Record<number, HostCheckpointDraft>;
  day12Public?: MysteryPayload | null;
  finalVaultMediaUrl?: string | null;
  finalVaultTitle?: string | null;
}

export function AdminMediaLibraryTab({
  authenticated,
  hasServerAuth = false,
  firebaseUser = null,
  sessionToken,
  mediaLibrary,
  onMediaLibraryChange,
  onClearAdminSession,
  onShowBanner,
  openingPhotoUrl = null,
  insideMedia = {},
  hostDrafts = {},
  day12Public = null,
  finalVaultMediaUrl = null,
  finalVaultTitle = null,
}: AdminMediaLibraryTabProps) {
  const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);

  const [viewMode, setViewMode] = useState<'library' | 'inuse'>('library');
  const [usageFilter, setUsageFilter] = useState<MediaUsageTag | 'ALL' | 'UNTAGGED'>('ALL');
  const [kindFilter, setKindFilter] = useState<'all' | MediaAssetKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Uploader form state
  const [uploadKind, setUploadKind] = useState<MediaAssetKind>('photo');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploadCustomTag, setUploadCustomTag] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadTags, setUploadTags] = useState<MediaUsageTag[]>(['General Gallery']);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Batch selection & batch tag editor state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchMode, setBatchMode] = useState<BatchTagEditMode>('add');
  const [batchTags, setBatchTags] = useState<MediaUsageTag[]>(['Road Day']);
  const [batchCustomTag, setBatchCustomTag] = useState('');
  const [batchApplyCustomTag, setBatchApplyCustomTag] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);

  // Per-item delete confirm & busy state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);

  const inUseRefs = useMemo(
    () =>
      collectAppMediaUsage({
        openingPhotoUrl,
        insideMedia,
        hostDrafts,
        day12Public,
        finalVaultMediaUrl,
        finalVaultTitle,
      }),
    [openingPhotoUrl, insideMedia, hostDrafts, day12Public, finalVaultMediaUrl, finalVaultTitle]
  );

  // Build map from normalized URL -> list of places it is actively used
  const whereUsedByUrl = useMemo(() => {
    const map = new Map<string, InUseMediaReference[]>();
    for (const ref of inUseRefs) {
      const arr = map.get(ref.mediaUrl) ?? [];
      arr.push(ref);
      map.set(ref.mediaUrl, arr);
    }
    return map;
  }, [inUseRefs]);

  const libraryUrlSet = useMemo(
    () => new Set(mediaLibrary.map((a) => a.mediaUrl.trim())),
    [mediaLibrary]
  );

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaLibrary.filter((asset) => {
      if (kindFilter !== 'all' && asset.kind !== kindFilter) return false;
      if (usageFilter === 'UNTAGGED' && asset.usageTags.length > 0) return false;
      if (
        usageFilter !== 'ALL' &&
        usageFilter !== 'UNTAGGED' &&
        !asset.usageTags.includes(usageFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const whereStr = (whereUsedByUrl.get(asset.mediaUrl) ?? [])
        .map((r) => r.sourceLabel)
        .join(' ');
      const hay = `${asset.title} ${asset.customTag || ''} ${asset.notes || ''} ${asset.usageTags.join(' ')} ${whereStr}`.toLowerCase();
      return hay.includes(q);
    });
  }, [mediaLibrary, kindFilter, usageFilter, searchQuery, whereUsedByUrl]);

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: mediaLibrary.length,
      UNTAGGED: 0,
    };
    for (const tag of MEDIA_USAGE_TAGS) counts[tag] = 0;
    for (const a of mediaLibrary) {
      if (a.usageTags.length === 0) counts.UNTAGGED += 1;
      for (const t of a.usageTags) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return counts;
  }, [mediaLibrary]);

  const toggleUploadTag = (tag: MediaUsageTag) => {
    soundEngine.playPaperTap();
    setUploadTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleBatchTag = (tag: MediaUsageTag) => {
    soundEngine.playPaperTap();
    setBatchTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleSelectAsset = (id: string) => {
    soundEngine.playPaperTap();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveOneAsset = async (asset: GlobalMediaAsset): Promise<GlobalMediaAsset> => {
    let savedAsset = asset;
    if (hasServerAuth || !cloudReady) {
      const res = await adminFetch('/api/admin/media-library', sessionToken, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset),
      });
      const data = (await res.json()) as {
        asset?: GlobalMediaAsset;
        mediaLibrary?: GlobalMediaAsset[];
        error?: string;
      };
      if (!res.ok) {
        if (res.status === 401 && !cloudReady) onClearAdminSession();
        if (!cloudReady) {
          throw new Error(data.error || 'Could not save media asset.');
        }
      } else if (data.asset) {
        savedAsset = data.asset;
      }
    }

    if (cloudReady) {
      await saveMediaLibraryAssetToFirestore(firebaseUser, savedAsset);
    }
    return savedAsset;
  };

  const handleMultiPhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !authenticated || uploadBusy) return;
    setUploadBusy(true);
    setUploadError('');
    try {
      const fileArr = Array.from(files).slice(0, 12);
      const added: GlobalMediaAsset[] = [];
      const nowBase = Date.now();

      for (let i = 0; i < fileArr.length; i++) {
        const file = fileArr[i];
        const compressed = await compressInsidePhotoImage(file);
        const cleanFileName = file.name.replace(/\.[^.]+$/, '').slice(0, 80);
        const draftAsset: GlobalMediaAsset = {
          id: createGlobalAssetId(),
          kind: 'photo',
          mediaUrl: compressed,
          title:
            (fileArr.length === 1 && uploadTitle.trim()) ||
            cleanFileName ||
            `Photo #${i + 1}`,
          usageTags: uploadTags,
          ...(uploadCustomTag.trim() ? { customTag: uploadCustomTag.trim() } : {}),
          ...(uploadNotes.trim() ? { notes: uploadNotes.trim() } : {}),
          mimeType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          createdAt: nowBase + i,
          updatedAt: nowBase + i,
        };
        const saved = await saveOneAsset(draftAsset);
        added.push(saved);
      }

      if (added.length > 0) {
        onMediaLibraryChange([...added.reverse(), ...mediaLibrary]);
        setUploadTitle('');
        setUploadNotes('');
        soundEngine.playUnlockChime();
        onShowBanner(
          `Uploaded ${added.length} photo${added.length > 1 ? 's' : ''} to Global Media Library!`
        );
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Photo upload failed.'
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const handleVideoFileUpload = async (file: File | undefined) => {
    if (!file || !authenticated || uploadBusy) return;
    if (!hasServerAuth) {
      setUploadError(
        'Direct video upload requires Passcode login, or paste an HTTPS .mp4 URL below.'
      );
      return;
    }
    setUploadBusy(true);
    setUploadError('');
    try {
      const res = await uploadCheckpointVideo(file, sessionToken);
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 80);
      const now = Date.now();
      const asset: GlobalMediaAsset = {
        id: createGlobalAssetId(),
        kind: 'video',
        mediaUrl: res.mediaUrl,
        title: uploadTitle.trim() || cleanName || 'Video Clip',
        usageTags: uploadTags,
        ...(uploadCustomTag.trim() ? { customTag: uploadCustomTag.trim() } : {}),
        ...(uploadNotes.trim() ? { notes: uploadNotes.trim() } : {}),
        mimeType: file.type || 'video/mp4',
        sizeBytes: res.sizeBytes,
        createdAt: now,
        updatedAt: now,
      };
      const saved = await saveOneAsset(asset);
      onMediaLibraryChange([saved, ...mediaLibrary]);
      setUploadTitle('');
      setUploadNotes('');
      soundEngine.playUnlockChime();
      onShowBanner('Uploaded video clip to Global Media Library!');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Video upload failed.'
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || uploadBusy) return;
    const cleanUrl = uploadUrl.trim();
    if (!cleanUrl) {
      setUploadError('Paste a media URL or upload a file above.');
      return;
    }
    setUploadBusy(true);
    setUploadError('');
    try {
      const now = Date.now();
      const detectedKind =
        uploadKind === 'video' ? 'video' : inferMediaKindFromUrl(cleanUrl);
      const asset: GlobalMediaAsset = {
        id: createGlobalAssetId(),
        kind: detectedKind,
        mediaUrl: cleanUrl,
        title: uploadTitle.trim() || (detectedKind === 'video' ? 'Video Clip' : 'Saved Photo'),
        usageTags: uploadTags,
        ...(uploadCustomTag.trim() ? { customTag: uploadCustomTag.trim() } : {}),
        ...(uploadNotes.trim() ? { notes: uploadNotes.trim() } : {}),
        createdAt: now,
        updatedAt: now,
      };
      const saved = await saveOneAsset(asset);
      onMediaLibraryChange([saved, ...mediaLibrary]);
      setUploadUrl('');
      setUploadTitle('');
      setUploadNotes('');
      soundEngine.playUnlockChime();
      onShowBanner('Added asset URL to Global Media Library!');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not save asset URL.'
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const handleBatchApplyTags = async () => {
    if (!authenticated || batchBusy || selectedIds.size === 0) return;
    const chosenAssets = mediaLibrary.filter((a) => selectedIds.has(a.id));
    if (chosenAssets.length === 0) return;

    setBatchBusy(true);
    try {
      const ids = chosenAssets.map((a) => a.id);
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          '/api/admin/media-library/batch-tags',
          sessionToken,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ids,
              mode: batchMode,
              usageTags: batchTags,
              ...(batchApplyCustomTag ? { customTag: batchCustomTag.trim() } : {}),
            }),
          }
        );
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) onClearAdminSession();
          if (!cloudReady) {
            onShowBanner(data.error || 'Batch tag update failed.');
            return;
          }
        }
      }

      if (cloudReady) {
        await batchUpdateMediaLibraryTagsInFirestore(
          firebaseUser,
          chosenAssets,
          batchMode,
          batchTags,
          batchApplyCustomTag ? batchCustomTag.trim() : undefined
        );
      }

      const now = Date.now();
      const nextLibrary = mediaLibrary.map((item) => {
        if (!selectedIds.has(item.id)) return item;
        const nextTags = applyBatchTagEdit(item.usageTags, batchTags, batchMode);
        const nextItem: GlobalMediaAsset = {
          ...item,
          usageTags: nextTags,
          updatedAt: now,
        };
        if (batchApplyCustomTag) {
          if (batchCustomTag.trim()) nextItem.customTag = batchCustomTag.trim();
          else delete nextItem.customTag;
        }
        return nextItem;
      });
      onMediaLibraryChange(nextLibrary);
      soundEngine.playUnlockChime();
      onShowBanner(
        `Updated tags on ${chosenAssets.length} selected asset${chosenAssets.length > 1 ? 's' : ''}!`
      );
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : 'Could not batch-update tags.'
      );
    } finally {
      setBatchBusy(false);
    }
  };

  const handleToggleSingleAssetTag = async (
    asset: GlobalMediaAsset,
    tag: MediaUsageTag
  ) => {
    if (!authenticated || busyAssetId === asset.id) return;
    setBusyAssetId(asset.id);
    const hasTag = asset.usageTags.includes(tag);
    const nextTags = hasTag
      ? asset.usageTags.filter((t) => t !== tag)
      : [...asset.usageTags, tag];
    try {
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/media-library/${encodeURIComponent(asset.id)}`,
          sessionToken,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usageTags: nextTags }),
          }
        );
        if (!res.ok && !cloudReady) {
          onShowBanner('Could not update asset tag.');
          return;
        }
      }
      const nextAsset: GlobalMediaAsset = {
        ...asset,
        usageTags: nextTags,
        updatedAt: Date.now(),
      };
      if (cloudReady) {
        await saveMediaLibraryAssetToFirestore(firebaseUser, nextAsset);
      }
      onMediaLibraryChange(
        mediaLibrary.map((a) => (a.id === asset.id ? nextAsset : a))
      );
      soundEngine.playPaperTap();
    } catch {
      onShowBanner('Could not save tag update.');
    } finally {
      setBusyAssetId(null);
    }
  };

  const handleDeleteAsset = async (asset: GlobalMediaAsset) => {
    if (!authenticated || busyAssetId === asset.id) return;
    setBusyAssetId(asset.id);
    try {
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/media-library/${encodeURIComponent(asset.id)}`,
          sessionToken,
          { method: 'DELETE' }
        );
        if (!res.ok && !cloudReady) {
          onShowBanner('Could not delete media asset.');
          return;
        }
      }
      if (cloudReady) {
        await deleteMediaLibraryAssetFromFirestore(firebaseUser, asset.id);
      }
      onMediaLibraryChange(mediaLibrary.filter((a) => a.id !== asset.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(asset.id);
        return next;
      });
      setConfirmDeleteId(null);
      soundEngine.playPaperTap();
      onShowBanner(`Removed "${asset.title}" from Global Media Library.`);
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : 'Delete failed.'
      );
    } finally {
      setBusyAssetId(null);
    }
  };

  const handleCatalogInUseRef = async (ref: InUseMediaReference) => {
    if (!authenticated || uploadBusy) return;
    setUploadBusy(true);
    try {
      const now = Date.now();
      const asset: GlobalMediaAsset = {
        id: createGlobalAssetId(),
        kind: ref.kind,
        mediaUrl: ref.mediaUrl,
        title: ref.title,
        usageTags: [ref.suggestedTag],
        notes: ref.sourceLabel,
        createdAt: now,
        updatedAt: now,
      };
      const saved = await saveOneAsset(asset);
      onMediaLibraryChange([saved, ...mediaLibrary]);
      soundEngine.playUnlockChime();
      onShowBanner(`Added "${ref.title}" to Global Media Library!`);
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : 'Could not catalog asset.'
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const handleImportAllUncataloged = async () => {
    const missing = inUseRefs.filter((r) => !libraryUrlSet.has(r.mediaUrl));
    if (!authenticated || uploadBusy || missing.length === 0) return;
    setUploadBusy(true);
    try {
      const savedBatch: GlobalMediaAsset[] = [];
      const now = Date.now();
      // Deduplicate by URL when importing
      const seenUrls = new Set<string>();
      for (const ref of missing) {
        if (seenUrls.has(ref.mediaUrl)) continue;
        seenUrls.add(ref.mediaUrl);
        const asset: GlobalMediaAsset = {
          id: createGlobalAssetId(),
          kind: ref.kind,
          mediaUrl: ref.mediaUrl,
          title: ref.title,
          usageTags: [ref.suggestedTag],
          notes: ref.sourceLabel,
          createdAt: now,
          updatedAt: now,
        };
        const saved = await saveOneAsset(asset);
        savedBatch.push(saved);
      }
      onMediaLibraryChange([...savedBatch.reverse(), ...mediaLibrary]);
      soundEngine.playUnlockChime();
      onShowBanner(
        `Cataloged ${savedBatch.length} active site assets into Global Media Library!`
      );
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : 'Could not import active assets.'
      );
    } finally {
      setUploadBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[3px_4px_0_#facc15]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
              Central Vault · Batch Usage Tagging &amp; Cross-App Reuse
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5 m-0">
              Global Media Library
            </h3>
            <p className="font-type text-[11px] text-[#e5e5e5] mt-1.5 mb-0 leading-relaxed">
              Upload photos and videos once, organize them with <b>Road Day</b>, <b>Birthday Film</b>, or <b>General Gallery</b> tags (including batch multi-select editing), and pick them inside any Countdown Door or Main Inside section.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setViewMode('library');
              }}
              className={`border-2 font-type text-[10px] font-bold uppercase px-3 py-2 cursor-pointer ${
                viewMode === 'library'
                  ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15]'
                  : 'bg-[#171717] text-white border-white/40'
              }`}
            >
              Library Catalog ({mediaLibrary.length})
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setViewMode('inuse');
              }}
              className={`border-2 font-type text-[10px] font-bold uppercase px-3 py-2 cursor-pointer ${
                viewMode === 'inuse'
                  ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15]'
                  : 'bg-[#171717] text-white border-white/40'
              }`}
            >
              All In-Use App Media ({inUseRefs.length})
            </button>
          </div>
        </div>
      </div>

      {/* Upload / Add Asset Studio */}
      <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/30 pb-2">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#dc2626]" />
            <span className="font-type text-xs font-bold uppercase tracking-wider text-[#0a0a0a]">
              Add Photos or Videos to Global Media Library
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {(['photo', 'video'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setUploadKind(k);
                }}
                className={`border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer ${
                  uploadKind === k
                    ? 'bg-[#0a0a0a] text-[#facc15]'
                    : 'bg-white text-[#0a0a0a]'
                }`}
              >
                {k === 'photo' ? 'Photo Mode' : 'Video Mode'}
              </button>
            ))}
          </div>
        </div>

        {/* Initial Tag Assignment */}
        <div className="space-y-1.5">
          <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#525252]">
            Assign Usage Tags on Upload:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {MEDIA_USAGE_TAGS.map((tag) => {
              const active = uploadTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleUploadTag(tag)}
                  className={`border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-2.5 py-1 cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-[#facc15] text-[#0a0a0a] shadow-[1px_2px_0_#0a0a0a]'
                      : 'bg-white text-[#525252]'
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{tag}</span>
                </button>
              );
            })}
            <input
              type="text"
              value={uploadCustomTag}
              onChange={(e) => setUploadCustomTag(e.target.value)}
              placeholder="Optional custom label (e.g. Tea Café)"
              maxLength={60}
              className="bg-white border border-[#0a0a0a] px-2.5 py-1 font-type text-xs min-w-[180px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            placeholder={
              uploadKind === 'photo'
                ? 'Title (optional for batch photo uploads)'
                : 'Video clip title *'
            }
            maxLength={180}
            className="bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
          />
          <input
            type="text"
            value={uploadNotes}
            onChange={(e) => setUploadNotes(e.target.value)}
            placeholder="Optional host caption or memory note..."
            maxLength={500}
            className="bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          {uploadKind === 'photo' ? (
            <label className="block bg-white border-2 border-dashed border-[#0a0a0a] p-2.5 cursor-pointer hover:bg-[#fef08a]/35">
              <span className="font-type text-[11px] font-bold uppercase text-[#0a0a0a] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#dc2626]" />
                <span>
                  {uploadBusy
                    ? 'Compressing & Uploading…'
                    : 'Select One or Multiple Photos (JPG/PNG/WebP)'}
                </span>
              </span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadBusy}
                onChange={(e) => {
                  void handleMultiPhotoUpload(e.target.files);
                  e.currentTarget.value = '';
                }}
                className="mt-1.5 block w-full font-type text-xs cursor-pointer"
              />
            </label>
          ) : (
            <label className="block bg-white border-2 border-dashed border-[#0a0a0a] p-2.5 cursor-pointer hover:bg-[#fef08a]/35">
              <span className="font-type text-[11px] font-bold uppercase text-[#0a0a0a] flex items-center gap-1.5">
                <Film className="w-4 h-4 text-[#dc2626]" />
                <span>
                  {uploadBusy
                    ? 'Uploading Video…'
                    : 'Upload Video Clip (MP4/MOV/WebM, max 25 MB)'}
                </span>
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                disabled={uploadBusy || !hasServerAuth}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleVideoFileUpload(file);
                  e.currentTarget.value = '';
                }}
                className="mt-1.5 block w-full font-type text-xs cursor-pointer disabled:opacity-50"
              />
            </label>
          )}

          <form onSubmit={handleAddByUrl} className="flex gap-2 items-center">
            <input
              type="text"
              value={uploadUrl}
              onChange={(e) => setUploadUrl(e.target.value)}
              placeholder={
                uploadKind === 'video'
                  ? 'Or paste https://...mp4 URL'
                  : 'Or paste https:// image URL'
              }
              className="flex-1 bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-type text-xs"
            />
            <button
              type="submit"
              disabled={uploadBusy || !uploadUrl.trim()}
              className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase px-3 py-2 cursor-pointer disabled:opacity-50 flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add URL</span>
            </button>
          </form>
        </div>

        {uploadError && (
          <p className="font-type text-xs font-bold text-[#dc2626] m-0">
            {uploadError}
          </p>
        )}
      </div>

      {viewMode === 'inuse' ? (
        <div className="bg-white border-2 border-[#0a0a0a] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
            <div>
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b] block">
                Site-Wide Scanner · Road Checkpoints + Main Inside
              </span>
              <h4 className="font-hand font-bold text-2xl leading-none m-0 mt-0.5">
                All Photos &amp; Videos Currently Active ({inUseRefs.length})
              </h4>
            </div>
            {inUseRefs.some((r) => !libraryUrlSet.has(r.mediaUrl)) && (
              <button
                type="button"
                disabled={uploadBusy}
                onClick={handleImportAllUncataloged}
                className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase px-3 py-2 cursor-pointer"
              >
                Import All Uncataloged into Library →
              </button>
            )}
          </div>

          {inUseRefs.length === 0 ? (
            <p className="font-type text-xs text-[#525252] text-center py-6">
              No active image or video URLs found across checkpoints or Main Inside yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {inUseRefs.map((ref) => {
                const alreadySaved = libraryUrlSet.has(ref.mediaUrl);
                return (
                  <div
                    key={ref.key}
                    className="bg-[#fffefa] border-2 border-[#0a0a0a] flex flex-col justify-between overflow-hidden"
                  >
                    <div>
                      <div className="aspect-[16/10] bg-[#171717] relative overflow-hidden border-b border-[#0a0a0a]">
                        {ref.kind === 'video' ? (
                          <video
                            src={ref.mediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={ref.mediaUrl}
                            alt={ref.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-1.5 left-1.5 bg-[#0a0a0a] text-[#facc15] font-type text-[9px] font-bold uppercase px-1.5 py-0.5">
                          {ref.suggestedTag}
                        </span>
                      </div>
                      <div className="p-2.5 space-y-1">
                        <p className="font-type text-xs font-bold text-[#0a0a0a] truncate m-0">
                          {ref.title}
                        </p>
                        <p className="font-type text-[10px] text-[#525252] truncate m-0">
                          {ref.sourceLabel}
                        </p>
                      </div>
                    </div>
                    <div className="px-2.5 pb-2.5">
                      {alreadySaved ? (
                        <span className="inline-block w-full text-center bg-[#dcfce7] text-[#166534] border border-[#166534] font-type text-[10px] font-bold uppercase py-1.5">
                          ✓ In Global Library
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={uploadBusy}
                          onClick={() => void handleCatalogInUseRef(ref)}
                          className="w-full bg-[#fef08a] hover:bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase py-1.5 cursor-pointer"
                        >
                          + Save to Global Library
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Batch-Editing Tag Toolbar */}
          <div className="bg-[#fffefa] border-2 border-[#0a0a0a] p-3.5 shadow-[3px_4px_0_#dc2626] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#dc2626]" />
                <span className="font-type text-xs font-bold uppercase tracking-wider text-[#0a0a0a]">
                  Batch Tag Editor ({selectedIds.size} Selected)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setSelectedIds(new Set(filteredAssets.map((a) => a.id)));
                  }}
                  disabled={filteredAssets.length === 0}
                  className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer disabled:opacity-40"
                >
                  Select All Visible ({filteredAssets.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setSelectedIds(new Set());
                  }}
                  disabled={selectedIds.size === 0}
                  className="bg-white hover:bg-[#fee2e2] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer disabled:opacity-40"
                >
                  Clear Selection
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-dashed border-[#0a0a0a]/25">
              {/* Operation Mode */}
              <div className="flex items-center border border-[#0a0a0a] bg-[#f5f3ed]">
                {([
                  { id: 'add', label: 'Add Tags' },
                  { id: 'replace', label: 'Set Exact Tags' },
                  { id: 'remove', label: 'Remove Tags' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setBatchMode(m.id);
                    }}
                    className={`font-type text-[10px] font-bold uppercase px-2 py-1.5 cursor-pointer ${
                      batchMode === m.id
                        ? 'bg-[#0a0a0a] text-[#facc15]'
                        : 'bg-transparent text-[#0a0a0a] hover:bg-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Usage Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                {MEDIA_USAGE_TAGS.map((tag) => {
                  const active = batchTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleBatchTag(tag)}
                      className={`border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer flex items-center gap-1 ${
                        active
                          ? 'bg-[#facc15] text-[#0a0a0a]'
                          : 'bg-white text-[#525252] hover:bg-[#fefce8]'
                      }`}
                    >
                      <Tag className="w-2.5 h-2.5" />
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              {/* Optional batch custom label */}
              <label className="inline-flex items-center gap-1.5 font-type text-[10px] font-bold text-[#0a0a0a]">
                <input
                  type="checkbox"
                  checked={batchApplyCustomTag}
                  onChange={(e) => setBatchApplyCustomTag(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#dc2626]"
                />
                <span>Also set custom tag:</span>
                <input
                  type="text"
                  disabled={!batchApplyCustomTag}
                  value={batchCustomTag}
                  onChange={(e) => setBatchCustomTag(e.target.value)}
                  placeholder="Optional label"
                  maxLength={60}
                  className="bg-white border border-[#0a0a0a] px-2 py-1 font-type text-[11px] w-28 disabled:opacity-40"
                />
              </label>

              <button
                type="button"
                disabled={batchBusy || selectedIds.size === 0}
                onClick={handleBatchApplyTags}
                className="ml-auto bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3.5 py-1.5 cursor-pointer disabled:opacity-45"
              >
                {batchBusy
                  ? 'Applying…'
                  : `Apply to ${selectedIds.size} Selected →`}
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL' as const, label: `All (${tagCounts.ALL})` },
                ...MEDIA_USAGE_TAGS.map((t) => ({
                  id: t,
                  label: `${t} (${tagCounts[t] ?? 0})`,
                })),
                {
                  id: 'UNTAGGED' as const,
                  label: `Untagged (${tagCounts.UNTAGGED})`,
                },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setUsageFilter(pill.id);
                  }}
                  className={`border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer ${
                    usageFilter === pill.id
                      ? 'bg-[#0a0a0a] text-[#facc15]'
                      : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#737373] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, usage tag, note, or where used..."
                  className="w-full bg-white border border-[#0a0a0a] pl-8 pr-2.5 py-1.5 font-type text-xs"
                />
              </div>
              <div className="flex items-center gap-1">
                {(['all', 'photo', 'video'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setKindFilter(k);
                    }}
                    className={`border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer ${
                      kindFilter === k
                        ? 'bg-[#facc15] text-[#0a0a0a]'
                        : 'bg-white text-[#0a0a0a]'
                    }`}
                  >
                    {k === 'all' ? 'All Types' : k === 'photo' ? 'Photos' : 'Videos'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Asset Grid */}
          {filteredAssets.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-[#0a0a0a]/40 p-8 text-center space-y-2">
              <p className="font-hand font-bold text-2xl text-[#0a0a0a] m-0">
                {mediaLibrary.length === 0
                  ? 'Your Global Media Library is empty'
                  : 'No assets match your current filters'}
              </p>
              <p className="font-type text-xs text-[#525252] m-0">
                {mediaLibrary.length === 0
                  ? 'Upload photos/videos above or switch to "All In-Use App Media" to import existing photos & videos already used on the site.'
                  : 'Try clearing the search box or choosing "All" usage tags.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredAssets.map((asset) => {
                const isSelected = selectedIds.has(asset.id);
                const whereUsed = whereUsedByUrl.get(asset.mediaUrl) ?? [];
                const isConfirmingDel = confirmDeleteId === asset.id;

                return (
                  <div
                    key={asset.id}
                    className={`border-2 flex flex-col justify-between overflow-hidden transition-colors ${
                      isSelected
                        ? 'bg-[#fefce8] border-[#dc2626] shadow-[3px_4px_0_#dc2626]'
                        : 'bg-white border-[#0a0a0a] shadow-[2px_3px_0_#0a0a0a]'
                    }`}
                  >
                    <div>
                      <div className="aspect-[4/3] bg-[#171717] relative overflow-hidden border-b-2 border-[#0a0a0a]">
                        {asset.kind === 'video' ? (
                          <video
                            src={asset.mediaUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={asset.mediaUrl}
                            alt={asset.title}
                            className="w-full h-full object-cover"
                          />
                        )}

                        {/* Batch Select Checkbox Overlay */}
                        <button
                          type="button"
                          onClick={() => toggleSelectAsset(asset.id)}
                          aria-label={
                            isSelected
                              ? `Deselect ${asset.title}`
                              : `Select ${asset.title} for batch editing`
                          }
                          className={`absolute top-2 left-2 px-2 py-1 border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer ${
                            isSelected
                              ? 'bg-[#dc2626] text-white'
                              : 'bg-[#fffefa]/95 text-[#0a0a0a] hover:bg-[#facc15]'
                          }`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-3.5 h-3.5" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                          <span>{isSelected ? 'Selected' : 'Select'}</span>
                        </button>

                        <span className="absolute top-2 right-2 bg-[#0a0a0a]/90 text-[#facc15] font-type text-[9px] font-bold uppercase px-1.5 py-0.5 flex items-center gap-1">
                          {asset.kind === 'video' ? (
                            <Film className="w-2.5 h-2.5" />
                          ) : (
                            <ImageIcon className="w-2.5 h-2.5" />
                          )}
                          <span>{asset.kind}</span>
                        </span>
                      </div>

                      <div className="p-2.5 space-y-2">
                        <div>
                          <p className="font-type text-xs font-bold text-[#0a0a0a] truncate m-0">
                            {asset.title}
                          </p>
                          {asset.notes && (
                            <p className="font-type text-[10px] text-[#525252] truncate mt-0.5 mb-0">
                              {asset.notes}
                            </p>
                          )}
                        </div>

                        {/* Quick Inline Usage Tag Toggles */}
                        <div className="flex flex-wrap gap-1">
                          {MEDIA_USAGE_TAGS.map((tag) => {
                            const has = asset.usageTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                disabled={busyAssetId === asset.id}
                                onClick={() =>
                                  void handleToggleSingleAssetTag(asset, tag)
                                }
                                title={`Toggle ${tag} tag`}
                                className={`border border-[#0a0a0a] font-type text-[9px] font-bold uppercase px-1.5 py-0.5 cursor-pointer ${
                                  has
                                    ? 'bg-[#facc15] text-[#0a0a0a]'
                                    : 'bg-[#f5f3ed] text-[#737373] hover:text-[#0a0a0a]'
                                }`}
                              >
                                {has ? '✓ ' : '+ '}
                                {tag}
                              </button>
                            );
                          })}
                          {asset.customTag && (
                            <span className="bg-[#e0f2fe] border border-[#0369a1] text-[#0c4a6e] font-type text-[9px] font-bold px-1.5 py-0.5">
                              {asset.customTag}
                            </span>
                          )}
                        </div>

                        {/* Where Used badges */}
                        {whereUsed.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-dashed border-[#0a0a0a]/20">
                            <span className="font-type text-[9px] font-bold uppercase text-[#166534]">
                              Used in:
                            </span>
                            {whereUsed.slice(0, 3).map((ref) => (
                              <span
                                key={ref.key}
                                className="bg-[#dcfce7] border border-[#166534]/50 text-[#14532d] font-type text-[9px] px-1.5 py-0.5"
                              >
                                {ref.slotOrDay}
                              </span>
                            ))}
                            {whereUsed.length > 3 && (
                              <span className="font-type text-[9px] text-[#525252]">
                                +{whereUsed.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer actions */}
                    <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2 border-t border-[#0a0a0a]/15">
                      <button
                        type="button"
                        onClick={async () => {
                          soundEngine.playPaperTap();
                          try {
                            await navigator.clipboard.writeText(asset.mediaUrl);
                            onShowBanner(`Copied URL for "${asset.title}"!`);
                          } catch {
                            onShowBanner('Copy blocked by browser.');
                          }
                        }}
                        className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy URL</span>
                      </button>

                      {isConfirmingDel ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyAssetId === asset.id}
                            onClick={() => void handleDeleteAsset(asset)}
                            className="bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                          >
                            Confirm Del
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="bg-white text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-1.5 py-1 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setConfirmDeleteId(asset.id);
                          }}
                          className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#991b1b]/60 font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
