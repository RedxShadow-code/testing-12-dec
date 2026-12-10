import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  EncryptedMystery,
  FinalVaultPublicConfig,
  MysteryFormatType,
  MysteryPayload,
  ReelFilterPreset,
} from './crypto';
import type { DeskBackgroundConfig } from './deskTextures';
import type {
  GuestbookActivityRecord,
  GuestbookNote,
} from './guestbook';
import type { MailboxMessage } from './mailbox';
import type { CustomPngSticker } from './stickers';
import { DEFAULT_COUNTDOWN_MODE, type CountdownMode } from './countdown';
import {
  normalizeInsideMediaEntry,
  sanitizeInsideSlotId,
  type InsideMediaEntry,
} from './insideMedia';
import {
  applyBatchTagEdit,
  normalizeUsageTags,
  type BatchTagEditMode,
  type GlobalMediaAsset,
  type MediaUsageTag,
} from './mediaLibrary';
import {
  db,
  handleFirestoreError,
  isVerifiedHostFirebaseUser,
  OperationType,
} from './firebase';

export interface HostCheckpointDraft extends MysteryPayload {
  draftKind: 'checkpoint' | 'day12';
  mode?: 'public' | 'code';
  unlockCode?: string;
  updatedAt?: number;
}

export interface HostFinalVaultDraft {
  enabled: boolean;
  unlockMode: 'all-stamps' | 'riddle-code';
  vaultTitle: string;
  vaultRiddlePrompt: string;
  rewardType: 'letter' | 'photo' | 'reel';
  rewardTitle: string;
  rewardBody: string;
  rewardMediaUrl?: string;
  rewardSignoff?: string;
  encryptedReward?: EncryptedMystery | null;
  unlockCode?: string;
}

export interface PublicUnlockRecord {
  day: number;
  payload: MysteryPayload;
  unlockedAt: number;
}

export interface CheckpointActivityRecord {
  day: number;
  cardTitle: string;
  cardType: string;
  unlockedByCode: boolean;
  unlockMethod: 'code' | 'public' | 'none';
  unlockedAt: number | null;
  sealBroken: boolean;
  sealBrokenAt: number | null;
  seenByVisitor: boolean;
  firstSeenAt: number | null;
  lastSeenAt: number | null;
  viewCount: number;
  updatedAt: number;
}

export interface PublicSiteSnapshot {
  birthdayDate?: string | null;
  countdownMode?: CountdownMode;
  day12Mode?: 'public' | 'code' | 'unset';
  day12Public?: MysteryPayload | null;
  finalVaultPublic?: FinalVaultPublicConfig | null;
  customInkColor?: string;
  nebulaColor?: string;
  deskBackground?: DeskBackgroundConfig | null;
  openingPhotoUrl?: string | null;
  midnightWishEnabled?: boolean;
  guestbookLocked?: boolean;
  journalLocked?: boolean;
  mainFilmUnlocked?: boolean;
  resetVersion?: number;
  cardResetVersions?: Record<string, number>;
  checkpointOverrides?: EncryptedMystery[];
  publicUnlocks?: PublicUnlockRecord[];
  customStickers?: CustomPngSticker[];
  publicMailbox?: MailboxMessage[];
  guestbookNotes?: GuestbookNote[];
  insideMedia?: InsideMediaEntry[];
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function toNullableMillis(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return null;
}

function clampStr(v: unknown, maxLen: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/\r/g, '').trim().slice(0, maxLen);
}

function clampHex(v: unknown, fallback: string): string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())
    ? v.trim()
    : fallback;
}

function sanitizeCardResetVersions(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const dayNum = Number(k);
    if (
      Number.isInteger(dayNum) &&
      dayNum >= 1 &&
      dayNum <= 12 &&
      typeof v === 'number' &&
      Number.isFinite(v) &&
      v > 0
    ) {
      out[String(dayNum)] = Math.floor(v);
    }
  }
  return out;
}

function parseRawPublicUnlockDoc(raw: Record<string, unknown>): PublicUnlockRecord | null {
  const dayNum = Number(raw.day);
  if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 12) return null;
  const payload: MysteryPayload = {
    day: dayNum,
    type: (typeof raw.type === 'string' ? raw.type : 'letter') as MysteryFormatType,
    label: typeof raw.label === 'string' ? raw.label : `Hour ${dayNum}`,
    title: typeof raw.title === 'string' ? raw.title : `Checkpoint ${dayNum}`,
    caption: typeof raw.caption === 'string' ? raw.caption : '',
    ...(typeof raw.mediaUrl === 'string' ? { mediaUrl: raw.mediaUrl } : {}),
    ...(typeof raw.envelopePrompt === 'string'
      ? { envelopePrompt: raw.envelopePrompt }
      : {}),
    ...(typeof raw.letterSalutation === 'string'
      ? { letterSalutation: raw.letterSalutation }
      : {}),
    ...(typeof raw.letterBody === 'string' ? { letterBody: raw.letterBody } : {}),
    ...(typeof raw.letterSignoff === 'string'
      ? { letterSignoff: raw.letterSignoff }
      : {}),
    ...(raw.letterPaperTint === 'blush' ||
    raw.letterPaperTint === 'linen' ||
    raw.letterPaperTint === 'cream'
      ? { letterPaperTint: raw.letterPaperTint }
      : {}),
    ...(typeof raw.quizQuestion === 'string'
      ? { quizQuestion: raw.quizQuestion }
      : {}),
    ...(Array.isArray(raw.quizOptions)
      ? {
          quizOptions: raw.quizOptions.filter(
            (o): o is string => typeof o === 'string'
          ),
        }
      : {}),
    ...(typeof raw.quizCorrectIndex === 'number'
      ? { quizCorrectIndex: raw.quizCorrectIndex }
      : {}),
    ...(typeof raw.quizHint === 'string' ? { quizHint: raw.quizHint } : {}),
    ...(typeof raw.quizSuccessNote === 'string'
      ? { quizSuccessNote: raw.quizSuccessNote }
      : {}),
    ...(raw.videoAspect === '9:16' ||
    raw.videoAspect === '16:9' ||
    raw.videoAspect === 'auto'
      ? { videoAspect: raw.videoAspect }
      : {}),
    ...(typeof raw.reelFilter === 'string'
      ? { reelFilter: raw.reelFilter as ReelFilterPreset }
      : {}),
    ...(typeof raw.requireMiniGame === 'boolean'
      ? { requireMiniGame: raw.requireMiniGame }
      : {}),
    ...(typeof raw.miniGamePromptOverride === 'string'
      ? { miniGamePromptOverride: raw.miniGamePromptOverride }
      : {}),
    ...(typeof raw.stampLabel === 'string' ? { stampLabel: raw.stampLabel } : {}),
    ...(typeof raw.clueFragment === 'string'
      ? { clueFragment: raw.clueFragment }
      : {}),
  };
  return {
    day: dayNum,
    payload,
    unlockedAt: toMillis(raw.unlockedAt),
  };
}

export function parsePublicConfigDoc(
  siteData: Record<string, unknown>
): Partial<PublicSiteSnapshot> {
  const guestbookLocked =
    typeof siteData.guestbookLocked === 'boolean'
      ? siteData.guestbookLocked
      : true;
  return {
    birthdayDate:
      typeof siteData.birthdayDate === 'string' ? siteData.birthdayDate : null,
    countdownMode: DEFAULT_COUNTDOWN_MODE,
    day12Mode:
      siteData.day12Mode === 'public' || siteData.day12Mode === 'code'
        ? siteData.day12Mode
        : 'unset',
    day12Public:
      (siteData.day12Public as MysteryPayload | null | undefined) ?? null,
    finalVaultPublic:
      (siteData.finalVaultPublic as
        | FinalVaultPublicConfig
        | null
        | undefined) ?? null,
    customInkColor: clampHex(siteData.customInkColor, '#0a0a0a'),
    nebulaColor: clampHex(siteData.nebulaColor, '#ffffff'),
    deskBackground:
      (siteData.deskBackground as DeskBackgroundConfig | null | undefined) ??
      null,
    openingPhotoUrl:
      typeof siteData.openingPhotoUrl === 'string'
        ? siteData.openingPhotoUrl
        : null,
    midnightWishEnabled: Boolean(siteData.midnightWishEnabled),
    guestbookLocked,
    journalLocked:
      typeof siteData.journalLocked === 'boolean'
        ? siteData.journalLocked
        : true,
    mainFilmUnlocked: Boolean(siteData.mainFilmUnlocked),
    resetVersion:
      typeof siteData.resetVersion === 'number' && siteData.resetVersion >= 1
        ? siteData.resetVersion
        : 1,
    cardResetVersions: sanitizeCardResetVersions(siteData.cardResetVersions),
  };
}

export function mapPublicUnlockDocs(
  docs: Array<{ data: () => unknown }>
): PublicUnlockRecord[] {
  return docs
    .map((d) => parseRawPublicUnlockDoc(d.data() as Record<string, unknown>))
    .filter((item): item is PublicUnlockRecord => item !== null);
}

export function mapGuestbookNoteDocs(
  docs: Array<{ id: string; data: () => unknown }>
): GuestbookNote[] {
  return docs
    .map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        id: String(raw.id || d.id),
        author: String(raw.author || ''),
        note: String(raw.note || ''),
        signatureDataUrl: String(raw.signatureDataUrl || ''),
        inkColor: clampHex(raw.inkColor, '#0a0a0a'),
        createdAt: toMillis(raw.createdAt),
        seenByHost: Boolean(raw.seenByHost),
        hostSeenAt: toNullableMillis(raw.hostSeenAt),
      };
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function fetchPublicGuestbookNotesFromFirestore(): Promise<
  GuestbookNote[]
> {
  try {
    const gbSnap = await getDocs(
      query(
        collection(db, 'guestbook_notes'),
        where('publicVisible', '==', true),
        limit(120)
      )
    );
    return mapGuestbookNoteDocs(gbSnap.docs);
  } catch {
    return [];
  }
}

export async function fetchPublicSiteFromFirestore(): Promise<PublicSiteSnapshot | null> {
  try {
    const [siteSnap, cpSnap, unlockSnap, stkSnap, mbSnap, insideSnap] =
      await Promise.all([
        getDoc(doc(db, 'public_config', 'site')),
        getDocs(query(collection(db, 'checkpoints'), where('isPublic', '==', true), limit(24))),
        getDocs(
          query(collection(db, 'public_unlocks'), where('isPublic', '==', true), limit(24))
        ).catch(() => null),
        getDocs(query(collection(db, 'stickers'), where('isPublic', '==', true), limit(60))),
        getDocs(
          query(collection(db, 'mailbox_messages'), where('revealed', '==', true), limit(60))
        ),
        getDocs(
          query(collection(db, 'inside_media'), where('isPublic', '==', true), limit(150))
        ).catch(() => null),
      ]);

    const siteData = siteSnap.exists()
      ? (siteSnap.data() as Record<string, unknown>)
      : null;

    const guestbookLocked =
      siteData && typeof siteData.guestbookLocked === 'boolean'
        ? siteData.guestbookLocked
        : true;

    let guestbookNotes: GuestbookNote[] = [];
    if (!guestbookLocked) {
      guestbookNotes = await fetchPublicGuestbookNotesFromFirestore();
    }

    const checkpointOverrides: EncryptedMystery[] = cpSnap.docs
      .map((d) => d.data() as Partial<EncryptedMystery>)
      .filter(
        (m): m is EncryptedMystery =>
          typeof m.day === 'number' &&
          m.day >= 1 &&
          m.day <= 12 &&
          typeof m.salt === 'string' &&
          typeof m.iv === 'string' &&
          typeof m.ct === 'string'
      );

    const publicUnlocks: PublicUnlockRecord[] = unlockSnap
      ? unlockSnap.docs
          .map((d) => parseRawPublicUnlockDoc(d.data() as Record<string, unknown>))
          .filter((item): item is PublicUnlockRecord => item !== null)
      : [];

    const customStickers: CustomPngSticker[] = stkSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          label: String(raw.label || 'Sticker'),
          dataUrl: String(raw.dataUrl || ''),
          style:
            raw.style === 'raw' || raw.style === 'circle' ? raw.style : 'diecut',
          createdAt: toMillis(raw.createdAt),
        } satisfies CustomPngSticker;
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    const publicMailbox: MailboxMessage[] = mbSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          sender: String(raw.sender || 'Host'),
          title: String(raw.title || ''),
          body: String(raw.body || ''),
          revealed: Boolean(raw.revealed),
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        } satisfies MailboxMessage;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const insideMedia: InsideMediaEntry[] = insideSnap
      ? insideSnap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return normalizeInsideMediaEntry({
              ...(raw as Partial<InsideMediaEntry>),
              slotId: typeof raw.slotId === 'string' && raw.slotId ? raw.slotId : d.id,
              updatedAt: toMillis(raw.updatedAt),
            });
          })
          .filter((item): item is InsideMediaEntry => item !== null)
      : [];

    if (
      !siteData &&
      checkpointOverrides.length === 0 &&
      publicUnlocks.length === 0 &&
      customStickers.length === 0 &&
      publicMailbox.length === 0 &&
      guestbookNotes.length === 0 &&
      insideMedia.length === 0
    ) {
      return null;
    }

    return {
      ...(siteData ? parsePublicConfigDoc(siteData) : {}),
      checkpointOverrides,
      publicUnlocks,
      customStickers,
      publicMailbox,
      insideMedia,
      ...(guestbookLocked ? {} : { guestbookNotes }),
    };
  } catch (err) {
    console.warn('Firestore public read skipped or unavailable:', err);
    return null;
  }
}

export async function savePublicSiteConfigToFirestore(
  user: User | null | undefined,
  patch: Partial<{
    birthdayDate: string | null;
    countdownMode: CountdownMode;
    day12Mode: 'public' | 'code' | 'unset';
    day12Public: MysteryPayload | null;
    finalVaultPublic: FinalVaultPublicConfig | null;
    customInkColor: string;
    nebulaColor: string;
    deskBackground: DeskBackgroundConfig | null;
    openingPhotoUrl: string | null;
    midnightWishEnabled: boolean;
    guestbookLocked: boolean;
    journalLocked: boolean;
    mainFilmUnlocked: boolean;
    resetVersion: number;
    cardResetVersions: Record<string, number>;
  }>
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const path = 'public_config/site';
  try {
    const snap = await getDoc(doc(db, 'public_config', 'site'));
    const cur = snap.exists() ? (snap.data() as Record<string, unknown>) : {};

    const nextDoc: Record<string, unknown> = {
      birthdayDate:
        'birthdayDate' in patch
          ? patch.birthdayDate
            ? clampStr(patch.birthdayDate, 32)
            : null
          : typeof cur.birthdayDate === 'string'
          ? clampStr(cur.birthdayDate, 32)
          : null,
      countdownMode: DEFAULT_COUNTDOWN_MODE,
      day12Mode:
        patch.day12Mode ??
        (cur.day12Mode === 'public' || cur.day12Mode === 'code'
          ? cur.day12Mode
          : 'unset'),
      day12Public:
        'day12Public' in patch
          ? patch.day12Public ?? null
          : cur.day12Public ?? null,
      finalVaultPublic:
        'finalVaultPublic' in patch
          ? patch.finalVaultPublic ?? null
          : cur.finalVaultPublic ?? null,
      customInkColor: clampHex(
        patch.customInkColor ?? cur.customInkColor,
        '#0a0a0a'
      ),
      nebulaColor: clampHex(patch.nebulaColor ?? cur.nebulaColor, '#ffffff'),
      deskBackground:
        'deskBackground' in patch
          ? patch.deskBackground ?? null
          : cur.deskBackground ?? null,
      openingPhotoUrl:
        'openingPhotoUrl' in patch
          ? patch.openingPhotoUrl
            ? clampStr(patch.openingPhotoUrl, 450000)
            : null
          : typeof cur.openingPhotoUrl === 'string'
          ? clampStr(cur.openingPhotoUrl, 450000)
          : null,
      midnightWishEnabled:
        typeof patch.midnightWishEnabled === 'boolean'
          ? patch.midnightWishEnabled
          : Boolean(cur.midnightWishEnabled),
      guestbookLocked:
        typeof patch.guestbookLocked === 'boolean'
          ? patch.guestbookLocked
          : typeof cur.guestbookLocked === 'boolean'
          ? cur.guestbookLocked
          : true,
      journalLocked:
        typeof patch.journalLocked === 'boolean'
          ? patch.journalLocked
          : typeof cur.journalLocked === 'boolean'
          ? cur.journalLocked
          : true,
      mainFilmUnlocked:
        typeof patch.mainFilmUnlocked === 'boolean'
          ? patch.mainFilmUnlocked
          : Boolean(cur.mainFilmUnlocked),
      resetVersion:
        typeof patch.resetVersion === 'number' && patch.resetVersion >= 1
          ? Math.floor(patch.resetVersion)
          : typeof cur.resetVersion === 'number' && cur.resetVersion >= 1
          ? Math.floor(cur.resetVersion)
          : 1,
      cardResetVersions:
        'cardResetVersions' in patch
          ? sanitizeCardResetVersions(patch.cardResetVersions)
          : sanitizeCardResetVersions(cur.cardResetVersions),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'public_config', 'site'), nextDoc);
    return true;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      path
    );
  }
}

export async function saveEncryptedCheckpointToFirestore(
  user: User | null | undefined,
  day: number,
  encrypted: EncryptedMystery
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  if (!Number.isInteger(day) || day < 1 || day > 12) return false;
  if (encrypted.ct.length > 750000) {
    throw new Error(
      'Uploaded photo/content is slightly too large for cloud storage. Try a smaller photo.'
    );
  }
  const docId = `day-${day}`;
  try {
    await setDoc(doc(db, 'checkpoints', docId), {
      day,
      salt: encrypted.salt.slice(0, 256),
      iv: encrypted.iv.slice(0, 256),
      ct: encrypted.ct,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `checkpoints/${docId}`);
  }
}

export async function saveHostCheckpointDraftToFirestore(
  user: User | null | undefined,
  draft: HostCheckpointDraft
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user) || !user?.email) return false;
  const docId =
    draft.draftKind === 'day12' ? 'day-12-showcase' : `day-${draft.day}`;
  try {
    const cleanOptions = Array.isArray(draft.quizOptions)
      ? draft.quizOptions
          .filter((o): o is string => typeof o === 'string')
          .map((o) => clampStr(o, 120))
          .filter(Boolean)
          .slice(0, 4)
      : undefined;

    const payload: Record<string, unknown> = {
      draftKind: draft.draftKind,
      day: draft.day,
      ownerEmail: user.email.trim().toLowerCase(),
      type: clampStr(draft.type, 24) || 'letter',
      mode: draft.mode === 'public' ? 'public' : 'code',
      title: clampStr(draft.title, 160),
      caption: clampStr(draft.caption, 1000),
      updatedAt: serverTimestamp(),
    };

    if (draft.mediaUrl) payload.mediaUrl = clampStr(draft.mediaUrl, 450000);
    if (draft.envelopePrompt)
      payload.envelopePrompt = clampStr(draft.envelopePrompt, 160);
    if (draft.letterSalutation)
      payload.letterSalutation = clampStr(draft.letterSalutation, 120);
    if (draft.letterBody) payload.letterBody = clampStr(draft.letterBody, 6500);
    if (draft.letterSignoff)
      payload.letterSignoff = clampStr(draft.letterSignoff, 120);
    if (draft.letterPaperTint)
      payload.letterPaperTint = clampStr(draft.letterPaperTint, 24);
    if (draft.quizQuestion)
      payload.quizQuestion = clampStr(draft.quizQuestion, 300);
    if (cleanOptions && cleanOptions.length > 0)
      payload.quizOptions = cleanOptions;
    if (
      typeof draft.quizCorrectIndex === 'number' &&
      Number.isInteger(draft.quizCorrectIndex) &&
      draft.quizCorrectIndex >= 0 &&
      draft.quizCorrectIndex <= 3
    ) {
      payload.quizCorrectIndex = draft.quizCorrectIndex;
    }
    if (draft.quizHint) payload.quizHint = clampStr(draft.quizHint, 240);
    if (draft.quizSuccessNote)
      payload.quizSuccessNote = clampStr(draft.quizSuccessNote, 700);
    if (draft.videoAspect)
      payload.videoAspect = clampStr(draft.videoAspect, 16);
    if (draft.reelFilter) payload.reelFilter = clampStr(draft.reelFilter, 24);
    if (typeof draft.requireMiniGame === 'boolean')
      payload.requireMiniGame = draft.requireMiniGame;
    if (draft.miniGamePromptOverride)
      payload.miniGamePromptOverride = clampStr(
        draft.miniGamePromptOverride,
        200
      );
    if (draft.stampLabel) payload.stampLabel = clampStr(draft.stampLabel, 60);
    if (draft.clueFragment)
      payload.clueFragment = clampStr(draft.clueFragment, 200);
    if (draft.unlockCode) payload.unlockCode = clampStr(draft.unlockCode, 128);

    await setDoc(doc(db, 'host_drafts', docId), payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `host_drafts/${docId}`);
  }
}

export async function saveHostFinalVaultDraftToFirestore(
  user: User | null | undefined,
  vaultConfig: HostFinalVaultDraft
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user) || !user?.email) return false;
  try {
    await setDoc(doc(db, 'host_drafts', 'day-0-vault'), {
      draftKind: 'final_vault',
      day: 0,
      ownerEmail: user.email.trim().toLowerCase(),
      vaultConfig,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'host_drafts/day-0-vault');
  }
}

function parseRawHostDraftDoc(
  raw: Record<string, unknown>
): HostCheckpointDraft | null {
  const dayNum = Number(raw.day);
  if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 12) return null;
  return {
    draftKind: raw.draftKind === 'day12' ? 'day12' : 'checkpoint',
    day: dayNum,
    type: (typeof raw.type === 'string'
      ? raw.type
      : 'letter') as MysteryFormatType,
    label: `Hour ${dayNum}`,
    title: typeof raw.title === 'string' ? raw.title : `Checkpoint ${dayNum}`,
    caption: typeof raw.caption === 'string' ? raw.caption : '',
    ...(typeof raw.mediaUrl === 'string' ? { mediaUrl: raw.mediaUrl } : {}),
    ...(typeof raw.envelopePrompt === 'string'
      ? { envelopePrompt: raw.envelopePrompt }
      : {}),
    ...(typeof raw.letterSalutation === 'string'
      ? { letterSalutation: raw.letterSalutation }
      : {}),
    ...(typeof raw.letterBody === 'string'
      ? { letterBody: raw.letterBody }
      : {}),
    ...(typeof raw.letterSignoff === 'string'
      ? { letterSignoff: raw.letterSignoff }
      : {}),
    ...(raw.letterPaperTint === 'blush' || raw.letterPaperTint === 'linen'
      ? { letterPaperTint: raw.letterPaperTint }
      : raw.type === 'letter'
      ? { letterPaperTint: 'cream' }
      : {}),
    ...(typeof raw.quizQuestion === 'string'
      ? { quizQuestion: raw.quizQuestion }
      : {}),
    ...(Array.isArray(raw.quizOptions)
      ? {
          quizOptions: raw.quizOptions.filter(
            (o): o is string => typeof o === 'string'
          ),
        }
      : {}),
    ...(typeof raw.quizCorrectIndex === 'number'
      ? { quizCorrectIndex: raw.quizCorrectIndex }
      : {}),
    ...(typeof raw.quizHint === 'string' ? { quizHint: raw.quizHint } : {}),
    ...(typeof raw.quizSuccessNote === 'string'
      ? { quizSuccessNote: raw.quizSuccessNote }
      : {}),
    ...(raw.videoAspect === '9:16' ||
    raw.videoAspect === '16:9' ||
    raw.videoAspect === 'auto'
      ? { videoAspect: raw.videoAspect }
      : {}),
    ...(typeof raw.reelFilter === 'string'
      ? { reelFilter: raw.reelFilter as ReelFilterPreset }
      : {}),
    ...(typeof raw.requireMiniGame === 'boolean'
      ? { requireMiniGame: raw.requireMiniGame }
      : {}),
    ...(typeof raw.miniGamePromptOverride === 'string'
      ? { miniGamePromptOverride: raw.miniGamePromptOverride }
      : {}),
    ...(typeof raw.stampLabel === 'string'
      ? { stampLabel: raw.stampLabel }
      : {}),
    ...(typeof raw.clueFragment === 'string'
      ? { clueFragment: raw.clueFragment }
      : {}),
    ...(raw.mode === 'public' || raw.mode === 'code'
      ? { mode: raw.mode }
      : {}),
    ...(typeof raw.unlockCode === 'string'
      ? { unlockCode: raw.unlockCode }
      : {}),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export async function fetchHostDraftsFromFirestore(
  user: User | null | undefined
): Promise<{
  byDay: Record<number, HostCheckpointDraft>;
  day12ShowcaseDraft: HostCheckpointDraft | null;
  finalVaultDraft: HostFinalVaultDraft | null;
}> {
  if (!isVerifiedHostFirebaseUser(user) || !user?.email) {
    return { byDay: {}, day12ShowcaseDraft: null, finalVaultDraft: null };
  }
  const normalizedEmail = user.email.trim().toLowerCase();
  const byDay: Record<number, HostCheckpointDraft> = {};
  let day12ShowcaseDraft: HostCheckpointDraft | null = null;
  let finalVaultDraft: HostFinalVaultDraft | null = null;

  const ingestRawDoc = (raw: Record<string, unknown>) => {
    if (raw.draftKind === 'final_vault' && raw.vaultConfig) {
      finalVaultDraft = raw.vaultConfig as HostFinalVaultDraft;
      return;
    }
    const parsed = parseRawHostDraftDoc(raw);
    if (!parsed) return;
    if (raw.draftKind === 'day12') {
      if (
        !day12ShowcaseDraft ||
        (parsed.updatedAt ?? 0) >= (day12ShowcaseDraft.updatedAt ?? 0)
      ) {
        day12ShowcaseDraft = parsed;
      }
    } else {
      const prev = byDay[parsed.day];
      if (!prev || (parsed.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
        byDay[parsed.day] = parsed;
      }
    }
  };

  // Run filtered list query AND direct single-doc gets (allowed by `allow get: if isAdmin()`)
  // so legacy/case-varied or restricted list queries never leave drafts blank.
  const knownIds = [
    'day-12-showcase',
    'day-0-vault',
    ...Array.from({ length: 12 }, (_, idx) => `day-${idx + 1}`),
  ];

  const [listResult, ...docResults] = await Promise.allSettled([
    getDocs(
      query(
        collection(db, 'host_drafts'),
        where('ownerEmail', '==', normalizedEmail)
      )
    ),
    ...knownIds.map((id) => getDoc(doc(db, 'host_drafts', id))),
  ]);

  if (listResult.status === 'fulfilled') {
    for (const d of listResult.value.docs) {
      ingestRawDoc(d.data() as Record<string, unknown>);
    }
  }

  let anyDocFulfilled = listResult.status === 'fulfilled';
  for (const res of docResults) {
    if (res.status === 'fulfilled') {
      anyDocFulfilled = true;
      if (res.value.exists()) {
        ingestRawDoc(res.value.data() as Record<string, unknown>);
      }
    }
  }

  if (!anyDocFulfilled) {
    const err =
      listResult.status === 'rejected'
        ? listResult.reason
        : new Error('Could not read host_drafts from Cloud Firestore.');
    handleFirestoreError(err, OperationType.LIST, 'host_drafts');
  }

  return { byDay, day12ShowcaseDraft, finalVaultDraft };
}

export async function saveGuestbookNoteToFirestore(
  note: GuestbookNote
): Promise<void> {
  try {
    await setDoc(doc(db, 'guestbook_notes', note.id), {
      id: clampStr(note.id, 80),
      author: clampStr(note.author, 60),
      note: clampStr(note.note, 800),
      signatureDataUrl: clampStr(note.signatureDataUrl, 200000),
      inkColor: clampHex(note.inkColor, '#0a0a0a'),
      publicVisible: true,
      seenByHost: false,
      hostSeenAt: null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `guestbook_notes/${note.id}`);
  }
}

export async function markGuestbookNoteHostSeenInFirestore(
  user: User | null | undefined,
  noteId: string,
  hasExistingHostSeenAt = false
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const cleanId = clampStr(noteId, 80);
  if (!cleanId || !/^[a-zA-Z0-9_-]{4,80}$/.test(cleanId)) return false;
  const path = `guestbook_notes/${cleanId}`;
  try {
    const patch: Record<string, unknown> = {
      seenByHost: true,
    };
    if (!hasExistingHostSeenAt) {
      patch.hostSeenAt = serverTimestamp();
    }
    await updateDoc(doc(db, 'guestbook_notes', cleanId), patch);
    return true;
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code.includes('not-found')) {
      return false;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncGuestbookLockVisibilityToFirestore(
  user: User | null | undefined,
  locked: boolean
): Promise<void> {
  if (!isVerifiedHostFirebaseUser(user)) return;
  try {
    const snap = await getDocs(collection(db, 'guestbook_notes'));
    const nextVisible = !locked;
    await Promise.all(
      snap.docs.map((d) =>
        updateDoc(d.ref, { publicVisible: nextVisible })
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'guestbook_notes');
  }
}

export async function fetchAllGuestbookNotesAsAdmin(
  user: User | null | undefined
): Promise<GuestbookNote[]> {
  if (!isVerifiedHostFirebaseUser(user)) return [];
  try {
    const snap = await getDocs(collection(db, 'guestbook_notes'));
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          author: String(raw.author || ''),
          note: String(raw.note || ''),
          signatureDataUrl: String(raw.signatureDataUrl || ''),
          inkColor: clampHex(raw.inkColor, '#0a0a0a'),
          createdAt: toMillis(raw.createdAt),
          seenByHost: Boolean(raw.seenByHost),
          hostSeenAt: toNullableMillis(raw.hostSeenAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'guestbook_notes');
  }
}

export async function deleteGuestbookNoteFromFirestore(
  user: User | null | undefined,
  id: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  try {
    await Promise.all([
      deleteDoc(doc(db, 'guestbook_notes', id)),
      deleteDoc(doc(db, 'guestbook_activity', id)).catch(() => {}),
    ]);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `guestbook_notes/${id}`);
  }
}

export async function saveStickerToFirestore(
  user: User | null | undefined,
  sticker: CustomPngSticker
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  try {
    await setDoc(doc(db, 'stickers', sticker.id), {
      id: clampStr(sticker.id, 80),
      label: clampStr(sticker.label, 40) || 'PNG Sticker',
      dataUrl: clampStr(sticker.dataUrl, 680000),
      style: sticker.style ?? 'diecut',
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `stickers/${sticker.id}`);
  }
}

export async function deleteStickerFromFirestore(
  user: User | null | undefined,
  id: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  try {
    await deleteDoc(doc(db, 'stickers', id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stickers/${id}`);
  }
}

export async function saveMailboxMessageToFirestore(
  user: User | null | undefined,
  msg: MailboxMessage
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user) || !user?.email) return false;
  try {
    const ref = doc(db, 'mailbox_messages', msg.id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        sender: clampStr(msg.sender, 80),
        title: clampStr(msg.title, 120),
        body: clampStr(msg.body, 4000),
        revealed: Boolean(msg.revealed),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: clampStr(msg.id, 80),
        sender: clampStr(msg.sender, 80),
        title: clampStr(msg.title, 120),
        body: clampStr(msg.body, 4000),
        revealed: Boolean(msg.revealed),
        draftOwnerEmail: user.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `mailbox_messages/${msg.id}`);
  }
}

export async function deleteMailboxMessageFromFirestore(
  user: User | null | undefined,
  id: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  try {
    await deleteDoc(doc(db, 'mailbox_messages', id));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mailbox_messages/${id}`);
  }
}

export async function fetchAllMailboxMessagesAsAdmin(
  user: User | null | undefined
): Promise<MailboxMessage[]> {
  if (!isVerifiedHostFirebaseUser(user) || !user?.email) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'mailbox_messages'),
        where('draftOwnerEmail', '==', user.email)
      )
    );
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: String(raw.id || d.id),
          sender: String(raw.sender || 'Host'),
          title: String(raw.title || ''),
          body: String(raw.body || ''),
          revealed: Boolean(raw.revealed),
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        } satisfies MailboxMessage;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mailbox_messages');
  }
}

export async function savePublicUnlockToFirestore(
  day: number,
  payload: MysteryPayload,
  isAdminUser = false
): Promise<boolean> {
  if (!Number.isInteger(day) || day < 1 || day > 12) return false;
  const docId = `day-${day}`;
  try {
    const ref = doc(db, 'public_unlocks', docId);
    const existing = await getDoc(ref);
    if (existing.exists() && !isAdminUser) {
      return true;
    }

    const cleanOptions = Array.isArray(payload.quizOptions)
      ? payload.quizOptions
          .filter((o): o is string => typeof o === 'string')
          .map((o) => clampStr(o, 120))
          .filter(Boolean)
          .slice(0, 4)
      : undefined;

    const allowedTypes: MysteryFormatType[] = [
      'photo',
      'line',
      'voice',
      'trailer',
      'reel',
      'letter',
      'quiz',
    ];
    const safeType = allowedTypes.includes(payload.type)
      ? payload.type
      : 'letter';

    const unlockDoc: Record<string, unknown> = {
      day,
      type: safeType,
      label: clampStr(payload.label, 40) || `Hour ${day}`,
      title: clampStr(payload.title, 160) || `Checkpoint ${day}`,
      caption:
        clampStr(payload.caption, 1000) ||
        `Unlocked memory for checkpoint ${day}.`,
      isPublic: true,
      unlockedAt: serverTimestamp(),
    };

    if (payload.mediaUrl) {
      unlockDoc.mediaUrl = clampStr(payload.mediaUrl, 450000);
    }
    if (payload.envelopePrompt) {
      unlockDoc.envelopePrompt = clampStr(payload.envelopePrompt, 160);
    }
    if (payload.letterSalutation) {
      unlockDoc.letterSalutation = clampStr(payload.letterSalutation, 120);
    }
    if (payload.letterBody) {
      unlockDoc.letterBody = clampStr(payload.letterBody, 6500);
    }
    if (payload.letterSignoff) {
      unlockDoc.letterSignoff = clampStr(payload.letterSignoff, 120);
    }
    if (payload.letterPaperTint) {
      unlockDoc.letterPaperTint = clampStr(payload.letterPaperTint, 24);
    }
    if (payload.quizQuestion) {
      unlockDoc.quizQuestion = clampStr(payload.quizQuestion, 300);
    }
    if (cleanOptions && cleanOptions.length > 0) {
      unlockDoc.quizOptions = cleanOptions;
    }
    if (
      typeof payload.quizCorrectIndex === 'number' &&
      Number.isInteger(payload.quizCorrectIndex) &&
      payload.quizCorrectIndex >= 0 &&
      payload.quizCorrectIndex <= 3
    ) {
      unlockDoc.quizCorrectIndex = payload.quizCorrectIndex;
    }
    if (payload.quizHint) {
      unlockDoc.quizHint = clampStr(payload.quizHint, 240);
    }
    if (payload.quizSuccessNote) {
      unlockDoc.quizSuccessNote = clampStr(payload.quizSuccessNote, 700);
    }
    if (payload.videoAspect) {
      unlockDoc.videoAspect = clampStr(payload.videoAspect, 16);
    }
    if (payload.reelFilter) {
      unlockDoc.reelFilter = clampStr(payload.reelFilter, 24);
    }
    if (typeof payload.requireMiniGame === 'boolean') {
      unlockDoc.requireMiniGame = payload.requireMiniGame;
    }
    if (payload.miniGamePromptOverride) {
      unlockDoc.miniGamePromptOverride = clampStr(
        payload.miniGamePromptOverride,
        200
      );
    }
    if (payload.stampLabel) {
      unlockDoc.stampLabel = clampStr(payload.stampLabel, 60);
    }
    if (payload.clueFragment) {
      unlockDoc.clueFragment = clampStr(payload.clueFragment, 200);
    }

    await setDoc(ref, unlockDoc);
    return true;
  } catch (err) {
    console.warn(`Could not publish public_unlocks/${docId} to Firestore:`, err);
    return false;
  }
}

export function parseRawCheckpointActivityDoc(
  raw: Record<string, unknown>,
  fallbackDay?: number
): CheckpointActivityRecord | null {
  const dayNum = Number(raw.day ?? fallbackDay);
  if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 12) return null;
  const method =
    raw.unlockMethod === 'code' || raw.unlockMethod === 'public'
      ? raw.unlockMethod
      : 'none';
  return {
    day: dayNum,
    cardTitle: clampStr(raw.cardTitle, 160),
    cardType: clampStr(raw.cardType, 24),
    unlockedByCode: Boolean(raw.unlockedByCode),
    unlockMethod: method,
    unlockedAt: toNullableMillis(raw.unlockedAt),
    sealBroken: Boolean(raw.sealBroken),
    sealBrokenAt: toNullableMillis(raw.sealBrokenAt),
    seenByVisitor: Boolean(raw.seenByVisitor),
    firstSeenAt: toNullableMillis(raw.firstSeenAt),
    lastSeenAt: toNullableMillis(raw.lastSeenAt),
    viewCount:
      typeof raw.viewCount === 'number' &&
      Number.isFinite(raw.viewCount) &&
      raw.viewCount >= 0
        ? Math.floor(raw.viewCount)
        : 0,
    updatedAt: toMillis(raw.updatedAt),
  };
}

export async function recordCheckpointActivityToFirestore(
  day: number,
  event: 'unlock' | 'seal-broken' | 'view' | 'public-open',
  meta?: {
    title?: string;
    type?: string;
    method?: 'code' | 'public';
  }
): Promise<boolean> {
  if (!Number.isInteger(day) || day < 1 || day > 12) return false;
  const docId = `day-${day}`;
  const ref = doc(db, 'checkpoint_activity', docId);
  const cardTitle = clampStr(meta?.title, 160) || `Hour ${day}`;
  const cardType = clampStr(meta?.type, 24);
  const method: 'code' | 'public' | 'none' =
    event === 'unlock'
      ? 'code'
      : event === 'public-open'
      ? 'public'
      : meta?.method ?? 'none';

  const getErrCode = (err: unknown): string => {
    if (err && typeof err === 'object' && 'code' in err) {
      return String((err as { code?: unknown }).code || '');
    }
    return '';
  };

  try {
    if (event === 'unlock') {
      try {
        await updateDoc(ref, {
          cardTitle,
          cardType,
          unlockedByCode: true,
          unlockMethod: 'code',
          unlockedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        const code = getErrCode(err);
        if (code.includes('not-found')) {
          await setDoc(ref, {
            day,
            cardTitle,
            cardType,
            unlockedByCode: true,
            unlockMethod: 'code',
            unlockedAt: serverTimestamp(),
            sealBroken: false,
            sealBrokenAt: null,
            seenByVisitor: false,
            firstSeenAt: null,
            lastSeenAt: null,
            viewCount: 0,
            updatedAt: serverTimestamp(),
          });
          return true;
        }
        if (code.includes('permission-denied')) {
          // unlockedAt may already be stamped on an earlier unlock; keep it immutable
          await updateDoc(ref, {
            cardTitle,
            cardType,
            unlockedByCode: true,
            unlockMethod: 'code',
            updatedAt: serverTimestamp(),
          });
          return true;
        }
        throw err;
      }
    }

    // 'seal-broken' | 'view' | 'public-open'
    const firstTouchPayload: Record<string, unknown> = {
      cardTitle,
      cardType,
      sealBroken: true,
      seenByVisitor: true,
      lastSeenAt: serverTimestamp(),
      viewCount: increment(1),
      updatedAt: serverTimestamp(),
    };
    if (event === 'seal-broken' || event === 'public-open') {
      firstTouchPayload.sealBrokenAt = serverTimestamp();
      firstTouchPayload.firstSeenAt = serverTimestamp();
    }
    if (method === 'code') {
      firstTouchPayload.unlockedByCode = true;
      firstTouchPayload.unlockMethod = 'code';
    }

    try {
      await updateDoc(ref, firstTouchPayload);
      return true;
    } catch (err) {
      const code = getErrCode(err);
      if (code.includes('not-found')) {
        await setDoc(ref, {
          day,
          cardTitle,
          cardType,
          unlockedByCode: method === 'code',
          unlockMethod: method,
          unlockedAt: method === 'code' ? serverTimestamp() : null,
          sealBroken: true,
          sealBrokenAt: serverTimestamp(),
          seenByVisitor: true,
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          viewCount: 1,
          updatedAt: serverTimestamp(),
        });
        return true;
      }
      if (code.includes('permission-denied')) {
        // firstSeenAt / sealBrokenAt already stamped from an earlier view; update mutable view fields only
        await updateDoc(ref, {
          cardTitle,
          cardType,
          sealBroken: true,
          seenByVisitor: true,
          lastSeenAt: serverTimestamp(),
          viewCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        return true;
      }
      throw err;
    }
  } catch (err) {
    console.warn(`Could not record checkpoint_activity/${docId}:`, err);
    return false;
  }
}

export async function fetchCheckpointActivityAsAdmin(
  user: User | null | undefined
): Promise<CheckpointActivityRecord[]> {
  if (!isVerifiedHostFirebaseUser(user)) return [];
  try {
    const snap = await getDocs(collection(db, 'checkpoint_activity'));
    return snap.docs
      .map((d) => {
        const dayMatch = /^day-(\d+)$/.exec(d.id);
        const fallbackDay = dayMatch ? Number(dayMatch[1]) : undefined;
        return parseRawCheckpointActivityDoc(
          d.data() as Record<string, unknown>,
          fallbackDay
        );
      })
      .filter((item): item is CheckpointActivityRecord => item !== null)
      .sort((a, b) => a.day - b.day);
  } catch (err) {
    console.warn('Could not read checkpoint_activity from Firestore:', err);
    return [];
  }
}

export function subscribeCheckpointActivityAsAdmin(
  user: User | null | undefined,
  onData: (records: CheckpointActivityRecord[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe | null {
  if (!isVerifiedHostFirebaseUser(user)) return null;
  try {
    return onSnapshot(
      collection(db, 'checkpoint_activity'),
      (snap) => {
        const records = snap.docs
          .map((d) => {
            const dayMatch = /^day-(\d+)$/.exec(d.id);
            const fallbackDay = dayMatch ? Number(dayMatch[1]) : undefined;
            return parseRawCheckpointActivityDoc(
              d.data() as Record<string, unknown>,
              fallbackDay
            );
          })
          .filter((item): item is CheckpointActivityRecord => item !== null)
          .sort((a, b) => a.day - b.day);
        onData(records);
      },
      (err) => {
        console.warn('checkpoint_activity snapshot listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.warn('Could not subscribe to checkpoint_activity:', err);
    return null;
  }
}

export function parseRawGuestbookActivityDoc(
  raw: Record<string, unknown>,
  fallbackId?: string
): GuestbookActivityRecord | null {
  const noteId = clampStr(raw.noteId ?? fallbackId, 80);
  if (!noteId || !/^[a-zA-Z0-9_-]{4,80}$/.test(noteId)) return null;
  return {
    noteId,
    author: clampStr(raw.author, 80) || 'Visitor Note',
    seenByVisitor: Boolean(raw.seenByVisitor),
    firstSeenAt: toMillis(raw.firstSeenAt),
    lastSeenAt: toMillis(raw.lastSeenAt),
    viewCount:
      typeof raw.viewCount === 'number' &&
      Number.isFinite(raw.viewCount) &&
      raw.viewCount >= 0
        ? Math.floor(raw.viewCount)
        : 1,
    updatedAt: toMillis(raw.updatedAt),
  };
}

export async function recordGuestbookActivityToFirestore(
  noteId: string,
  author?: string
): Promise<boolean> {
  const cleanId = clampStr(noteId, 80);
  if (!cleanId || !/^[a-zA-Z0-9_-]{4,80}$/.test(cleanId)) return false;
  const cleanAuthor = clampStr(author, 80) || 'Visitor Note';
  const ref = doc(db, 'guestbook_activity', cleanId);

  const getErrCode = (err: unknown): string => {
    if (err && typeof err === 'object' && 'code' in err) {
      return String((err as { code?: unknown }).code || '');
    }
    return '';
  };

  try {
    try {
      await updateDoc(ref, {
        author: cleanAuthor,
        seenByVisitor: true,
        lastSeenAt: serverTimestamp(),
        viewCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      const code = getErrCode(err);
      if (code.includes('not-found')) {
        await setDoc(ref, {
          noteId: cleanId,
          author: cleanAuthor,
          seenByVisitor: true,
          firstSeenAt: serverTimestamp(),
          lastSeenAt: serverTimestamp(),
          viewCount: 1,
          updatedAt: serverTimestamp(),
        });
        return true;
      }
      throw err;
    }
  } catch (err) {
    console.warn(`Could not record guestbook_activity/${cleanId}:`, err);
    return false;
  }
}

export async function fetchGuestbookActivityAsAdmin(
  user: User | null | undefined
): Promise<GuestbookActivityRecord[]> {
  if (!isVerifiedHostFirebaseUser(user)) return [];
  try {
    const snap = await getDocs(collection(db, 'guestbook_activity'));
    return snap.docs
      .map((d) =>
        parseRawGuestbookActivityDoc(d.data() as Record<string, unknown>, d.id)
      )
      .filter((item): item is GuestbookActivityRecord => item !== null)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  } catch (err) {
    console.warn('Could not read guestbook_activity from Firestore:', err);
    return [];
  }
}

export function subscribeGuestbookActivityAsAdmin(
  user: User | null | undefined,
  onData: (records: GuestbookActivityRecord[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe | null {
  if (!isVerifiedHostFirebaseUser(user)) return null;
  try {
    return onSnapshot(
      collection(db, 'guestbook_activity'),
      (snap) => {
        const records = snap.docs
          .map((d) =>
            parseRawGuestbookActivityDoc(
              d.data() as Record<string, unknown>,
              d.id
            )
          )
          .filter((item): item is GuestbookActivityRecord => item !== null)
          .sort((a, b) => b.lastSeenAt - a.lastSeenAt);
        onData(records);
      },
      (err) => {
        console.warn('guestbook_activity snapshot listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.warn('Could not subscribe to guestbook_activity:', err);
    return null;
  }
}

export async function resetSingleCardInFirestore(
  user: User | null | undefined,
  day: number,
  mode: 'progress' | 'all',
  resetTs: number
): Promise<Record<string, number> | null> {
  if (!isVerifiedHostFirebaseUser(user)) return null;
  if (!Number.isInteger(day) || day < 1 || day > 12) return null;
  const docId = `day-${day}`;
  try {
    const deletes: Promise<unknown>[] = [
      deleteDoc(doc(db, 'public_unlocks', docId)).catch(() => {}),
      deleteDoc(doc(db, 'checkpoint_activity', docId)).catch(() => {}),
    ];
    if (mode === 'all') {
      deletes.push(
        deleteDoc(doc(db, 'checkpoints', docId)).catch(() => {}),
        deleteDoc(doc(db, 'host_drafts', docId)).catch(() => {})
      );
      if (day === 12) {
        deletes.push(
          deleteDoc(doc(db, 'host_drafts', 'day-12-showcase')).catch(() => {})
        );
      }
    }
    await Promise.all(deletes);

    const siteSnap = await getDoc(doc(db, 'public_config', 'site'));
    const cur = siteSnap.exists()
      ? (siteSnap.data() as Record<string, unknown>)
      : {};
    const nextCardResetVersions = {
      ...sanitizeCardResetVersions(cur.cardResetVersions),
      [String(day)]: resetTs,
    };

    await savePublicSiteConfigToFirestore(user, {
      cardResetVersions: nextCardResetVersions,
      ...(day === 12 && mode === 'all'
        ? { day12Mode: 'unset', day12Public: null }
        : {}),
    });
    return nextCardResetVersions;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `public_unlocks/${docId}`);
  }
}

export async function resetCheckpointsInFirestore(
  user: User | null | undefined,
  mode: 'progress' | 'all',
  resetVersion: number
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  try {
    await Promise.all([
      ...Array.from({ length: 12 }, (_, idx) => {
        const day = idx + 1;
        const tasks: Promise<unknown>[] = [
          deleteDoc(doc(db, 'public_unlocks', `day-${day}`)).catch(() => {}),
          deleteDoc(doc(db, 'checkpoint_activity', `day-${day}`)).catch(() => {}),
        ];
        if (mode === 'all') {
          tasks.push(
            deleteDoc(doc(db, 'checkpoints', `day-${day}`)).catch(() => {}),
            deleteDoc(doc(db, 'host_drafts', `day-${day}`)).catch(() => {})
          );
        }
        return Promise.all(tasks);
      }),
      ...(mode === 'all'
        ? [deleteDoc(doc(db, 'host_drafts', 'day-12-showcase')).catch(() => {})]
        : []),
    ]);
    await savePublicSiteConfigToFirestore(user, {
      resetVersion,
      cardResetVersions: {},
      ...(mode === 'all' ? { day12Mode: 'unset', day12Public: null } : {}),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'checkpoints');
  }
}

export async function saveInsideMediaToFirestore(
  user: User | null | undefined,
  entry: InsideMediaEntry
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const cleanSlotId = sanitizeInsideSlotId(entry.slotId);
  if (!cleanSlotId) return false;
  const normalized = normalizeInsideMediaEntry({ ...entry, slotId: cleanSlotId });
  if (!normalized) return false;

  const payload: Record<string, unknown> = {
    slotId: cleanSlotId,
    category: normalized.category,
    kind: normalized.kind,
    mediaUrl: clampStr(normalized.mediaUrl, 450000),
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  if (typeof normalized.tag === 'string') {
    payload.tag = clampStr(normalized.tag, 120);
  }
  if (typeof normalized.title === 'string') {
    payload.title = clampStr(normalized.title, 180);
  }
  if (typeof normalized.caption === 'string') {
    payload.caption = clampStr(normalized.caption, 2000);
  }
  if (typeof normalized.extra === 'string') {
    payload.extra = clampStr(normalized.extra, 3000);
  }

  try {
    await setDoc(doc(db, 'inside_media', cleanSlotId), payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `inside_media/${cleanSlotId}`);
  }
}

export async function deleteInsideMediaFromFirestore(
  user: User | null | undefined,
  slotId: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const cleanSlotId = sanitizeInsideSlotId(slotId);
  if (!cleanSlotId) return false;
  try {
    await deleteDoc(doc(db, 'inside_media', cleanSlotId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inside_media/${cleanSlotId}`);
  }
}

export function subscribeInsideMediaPublic(
  onData: (items: InsideMediaEntry[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe | null {
  try {
    return onSnapshot(
      query(collection(db, 'inside_media'), where('isPublic', '==', true), limit(150)),
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return normalizeInsideMediaEntry({
              ...(raw as Partial<InsideMediaEntry>),
              slotId: typeof raw.slotId === 'string' && raw.slotId ? raw.slotId : d.id,
              updatedAt: toMillis(raw.updatedAt),
            });
          })
          .filter((item): item is InsideMediaEntry => item !== null);
        onData(items);
      },
      (err) => {
        onError?.(err);
      }
    );
  } catch (err) {
    onError?.(err);
    return null;
  }
}

function parseRawMediaLibraryDoc(
  raw: Record<string, unknown>,
  fallbackId: string
): GlobalMediaAsset | null {
  const id = sanitizeInsideSlotId(raw.id || fallbackId);
  const mediaUrl = typeof raw.mediaUrl === 'string' ? raw.mediaUrl.trim() : '';
  if (!id || !mediaUrl) return null;
  const kind = raw.kind === 'video' ? 'video' : 'photo';
  return {
    id,
    kind,
    mediaUrl,
    title: clampStr(raw.title, 180) || 'Untitled Asset',
    usageTags: normalizeUsageTags(raw.usageTags),
    ...(typeof raw.customTag === 'string' && raw.customTag.trim()
      ? { customTag: raw.customTag.trim().slice(0, 60) }
      : {}),
    ...(typeof raw.notes === 'string' && raw.notes.trim()
      ? { notes: raw.notes.trim().slice(0, 500) }
      : {}),
    ...(typeof raw.mimeType === 'string' && raw.mimeType.trim()
      ? { mimeType: raw.mimeType.trim().slice(0, 64) }
      : {}),
    ...(typeof raw.sizeBytes === 'number' &&
    Number.isFinite(raw.sizeBytes) &&
    raw.sizeBytes >= 0
      ? { sizeBytes: Math.floor(raw.sizeBytes) }
      : {}),
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export async function fetchMediaLibraryFromFirestore(
  user: User | null | undefined
): Promise<GlobalMediaAsset[]> {
  if (!isVerifiedHostFirebaseUser(user)) return [];
  try {
    const snap = await getDocs(query(collection(db, 'media_library'), limit(150)));
    return snap.docs
      .map((d) => parseRawMediaLibraryDoc(d.data() as Record<string, unknown>, d.id))
      .filter((item): item is GlobalMediaAsset => item !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.warn('Could not read media_library from Firestore:', err);
    return [];
  }
}

export async function saveMediaLibraryAssetToFirestore(
  user: User | null | undefined,
  asset: GlobalMediaAsset
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const cleanId = sanitizeInsideSlotId(asset.id);
  const cleanUrl = clampStr(asset.mediaUrl, 450000);
  if (!cleanId || !cleanUrl) return false;
  const ref = doc(db, 'media_library', cleanId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        title: clampStr(asset.title, 180) || 'Untitled Asset',
        usageTags: normalizeUsageTags(asset.usageTags),
        updatedAt: serverTimestamp(),
      };
      if (typeof asset.customTag === 'string') {
        updatePayload.customTag = clampStr(asset.customTag, 60);
      }
      if (typeof asset.notes === 'string') {
        updatePayload.notes = clampStr(asset.notes, 500);
      }
      await updateDoc(ref, updatePayload);
      return true;
    }

    const payload: Record<string, unknown> = {
      id: cleanId,
      kind: asset.kind === 'video' ? 'video' : 'photo',
      mediaUrl: cleanUrl,
      title: clampStr(asset.title, 180) || 'Untitled Asset',
      usageTags: normalizeUsageTags(asset.usageTags),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof asset.customTag === 'string' && asset.customTag.trim()) {
      payload.customTag = clampStr(asset.customTag, 60);
    }
    if (typeof asset.notes === 'string' && asset.notes.trim()) {
      payload.notes = clampStr(asset.notes, 500);
    }
    if (typeof asset.mimeType === 'string' && asset.mimeType.trim()) {
      payload.mimeType = clampStr(asset.mimeType, 64);
    }
    if (
      typeof asset.sizeBytes === 'number' &&
      Number.isFinite(asset.sizeBytes) &&
      asset.sizeBytes >= 0
    ) {
      payload.sizeBytes = Math.min(50_000_000, Math.floor(asset.sizeBytes));
    }
    await setDoc(ref, payload);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `media_library/${cleanId}`);
  }
}

export async function batchUpdateMediaLibraryTagsInFirestore(
  user: User | null | undefined,
  assets: GlobalMediaAsset[],
  mode: BatchTagEditMode,
  targetTags: MediaUsageTag[],
  customTag?: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user) || assets.length === 0) return false;
  try {
    const cleanCustomTag =
      typeof customTag === 'string' ? clampStr(customTag, 60) : undefined;
    // Firestore writeBatch limit is 500 ops
    const chunkSize = 400;
    for (let i = 0; i < assets.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = assets.slice(i, i + chunkSize);
      for (const item of chunk) {
        const cleanId = sanitizeInsideSlotId(item.id);
        if (!cleanId) continue;
        const nextTags = applyBatchTagEdit(item.usageTags, targetTags, mode);
        const ref = doc(db, 'media_library', cleanId);
        const updatePayload: Record<string, unknown> = {
          usageTags: nextTags,
          updatedAt: serverTimestamp(),
        };
        if (cleanCustomTag !== undefined) {
          updatePayload.customTag = cleanCustomTag;
        }
        batch.update(ref, updatePayload);
      }
      await batch.commit();
    }
    return true;
  } catch (err) {
    console.warn('Batch tag update failed in Firestore:', err);
    return false;
  }
}

export async function deleteMediaLibraryAssetFromFirestore(
  user: User | null | undefined,
  assetId: string
): Promise<boolean> {
  if (!isVerifiedHostFirebaseUser(user)) return false;
  const cleanId = sanitizeInsideSlotId(assetId);
  if (!cleanId) return false;
  try {
    await deleteDoc(doc(db, 'media_library', cleanId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media_library/${cleanId}`);
  }
}
