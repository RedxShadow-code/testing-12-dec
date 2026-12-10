import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Eye, EyeOff, Printer } from 'lucide-react';
import {
  encryptMystery,
  type EncryptedMystery,
  type FinalVaultPublicConfig,
  type MysteryPayload,
  type ReelFilterPreset,
} from '../lib/crypto';
import {
  DEFAULT_CONFETTI_COUNT,
  MAX_CONFETTI_COUNT,
  MIN_CONFETTI_COUNT,
} from '../lib/confetti';
import { soundEngine } from '../lib/sound';
import {
  computeBirthdayCountdown,
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatOpenWait,
  parseLocalDateParts,
  type CountdownMode,
} from '../lib/countdown';
import {
  CustomPngSticker,
  fileToStickerDataUrl,
  StickerCraftStyle,
} from '../lib/stickers';
import {
  buildDeskCssValue,
  DESK_PRESETS,
  type DeskBackgroundConfig,
  fileToDeskTextureDataUrl,
} from '../lib/deskTextures';
import {
  DEFAULT_CUSTOM_INK_COLOR,
  mergeGuestbookNotes,
  type GuestbookActivityRecord,
  type GuestbookNote,
} from '../lib/guestbook';
import {
  DEFAULT_NEBULA_COLOR,
  NEBULA_PRESETS,
} from '../lib/constellations';
import { type MailboxMessage } from '../lib/mailbox';
import {
  AdminCheckpointStudio,
  type StoredFinalVaultAdmin,
  uploadCheckpointVideo,
} from './AdminCheckpointStudio';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { SunflowerSvg } from './PaperMotifs';
import { VintageMailboxAdmin } from './VintageMailboxAdmin';
import { VirtualInkwellAdmin } from './VirtualInkwellAdmin';
import { adminFetch, type AdminSessionInfo } from '../lib/adminAuth';

const GuestbookPrintModal = lazy(() =>
  import('./GuestbookPrintModal').then((m) => ({
    default: m.GuestbookPrintModal,
  }))
);
import {
  auth,
  HOST_ADMIN_EMAIL,
  isVerifiedGoogleUser,
  isVerifiedHostFirebaseUser,
  refreshCurrentFirebaseUser,
  resendHostVerificationEmail,
  sendHostPasswordResetEmail,
  signInHostWithEmailPassword,
  signInHostWithGoogle,
  signOutFirebaseHost,
  signUpHostWithEmailPassword,
} from '../lib/firebase';
import {
  deleteStickerFromFirestore,
  fetchAllGuestbookNotesAsAdmin,
  fetchAllMailboxMessagesAsAdmin,
  fetchCheckpointActivityAsAdmin,
  fetchGuestbookActivityAsAdmin,
  fetchHostDraftsFromFirestore,
  fetchMediaLibraryFromFirestore,
  fetchPublicSiteFromFirestore,
  markGuestbookNoteHostSeenInFirestore,
  resetCheckpointsInFirestore,
  resetSingleCardInFirestore,
  saveEncryptedCheckpointToFirestore,
  saveHostCheckpointDraftToFirestore,
  savePublicSiteConfigToFirestore,
  saveStickerToFirestore,
  subscribeCheckpointActivityAsAdmin,
  subscribeGuestbookActivityAsAdmin,
  syncGuestbookLockVisibilityToFirestore,
  type CheckpointActivityRecord,
  type HostCheckpointDraft,
  type HostFinalVaultDraft,
  type PublicSiteSnapshot,
} from '../lib/firestoreStore';
import {
  clearHostDraftBackup,
  loadHostDraftBackup,
  removeHostDraftBackupDay,
  saveHostDraftBackup,
} from '../lib/hostDraftBackup';
import { AdminLivePreviewSection } from './AdminLivePreviewSection';
import { AdminInsideMediaStudio, type FilterMode as InsideFilterMode } from './AdminInsideMediaStudio';
import { AdminMediaLibraryTab } from './AdminMediaLibraryTab';
import { GlobalMediaPickerModal } from './GlobalMediaPickerModal';
import { QrInviteCardBox } from './QrInviteCardBox';
import {
  INSIDE_MEDIA_CATEGORY_LABELS,
  insideMediaListToMap,
  mergeInsideMediaMaps,
  type InsideMediaCategory,
  type InsideMediaEntry,
} from '../lib/insideMedia';
import type { GlobalMediaAsset } from '../lib/mediaLibrary';
import type { InspectFocusRequest } from '../lib/adminInspect';

import { CONFIG } from '../config';

interface Day12ShowcaseState {
  mode: 'public' | 'code';
  type: MysteryPayload['type'];
  title: string;
  caption: string;
  mediaUrl?: string;
  envelopePrompt?: string;
  letterSalutation?: string;
  letterBody?: string;
  letterSignoff?: string;
  letterPaperTint?: 'cream' | 'blush' | 'linen';
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  quizHint?: string;
  quizSuccessNote?: string;
  videoAspect?: '9:16' | '16:9' | 'auto';
  reelFilter?: ReelFilterPreset;
  requireMiniGame?: boolean;
  stampLabel?: string;
  clueFragment?: string;
  updatedAt?: number;
}

export type AdminTab =
  | 'birthday'
  | 'checkpoints'
  | 'inside'
  | 'media'
  | 'preview'
  | 'activity'
  | 'share'
  | 'stickers'
  | 'desk'
  | 'inkwell'
  | 'mailbox'
  | 'reset';

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  sessionToken: string | null;
  adminSession?: AdminSessionInfo | null;
  onAuthChange: (next: {
    authenticated: boolean;
    token: string | null;
    session: AdminSessionInfo | null;
  }) => void;
  hostWorkMode?: boolean;
  onOpenSiteUnlocked?: (target: 'landing' | 'film') => void;
  inspectMode?: boolean;
  onStartInspectMode?: (target: 'landing' | 'film') => void;
  inspectFocusRequest?: InspectFocusRequest | null;
  initialTab?: AdminTab | null;
  initialCheckpointDay?: number | null;
  unlockedDaysCount: number;
  unlockedMap: Record<number, MysteryPayload>;
  encryptedMysteries?: EncryptedMystery[];
  hostDrafts?: Record<number, HostCheckpointDraft>;
  onHostDraftsLoaded?: (next: Record<number, HostCheckpointDraft>) => void;
  customStickers: CustomPngSticker[];
  deskBackground?: DeskBackgroundConfig | null;
  customInkColor?: string;
  nebulaColor?: string;
  birthdayIso?: string;
  countdownMode?: CountdownMode;
  day12Public?: MysteryPayload | null;
  midnightWishEnabled?: boolean;
  guestbookLocked?: boolean;
  journalLocked?: boolean;
  mainFilmUnlocked?: boolean;
  openingPhotoUrl?: string | null;
  insideMedia?: Record<string, InsideMediaEntry>;
  showCreatorBar?: boolean;
  onToggleCreatorBar?: () => void;
  isDemoOverrideActive?: boolean;
  onUseLiveCountdown?: () => void;
  onPublicStateUpdated: (next: {
    checkpointOverrides?: EncryptedMystery[];
    customStickers?: CustomPngSticker[];
    deskBackground?: DeskBackgroundConfig | null;
    publicMailbox?: MailboxMessage[];
    guestbookNotes?: GuestbookNote[];
    customInkColor?: string;
    nebulaColor?: string;
    birthdayDate?: string | null;
    countdownMode?: CountdownMode;
    day12Public?: MysteryPayload | null;
    finalVaultPublic?: FinalVaultPublicConfig | null;
    midnightWishEnabled?: boolean;
    guestbookLocked?: boolean;
    journalLocked?: boolean;
    mainFilmUnlocked?: boolean;
    openingPhotoUrl?: string | null;
    insideMedia?: Record<string, InsideMediaEntry>;
    resetVersion?: number;
    cardResetVersions?: Record<string, number>;
    clearedCardDay?: { day: number; mode: 'progress' | 'all' };
    clearLocalProgress?: boolean;
    useLiveCountdown?: boolean;
  }) => void;
  daysLeft?: number;
  onChangeDaysLeft?: (val: number) => void;
  enteredFilm?: boolean;
  onEnterFilm?: () => void;
  confettiIntensity?: number;
  onChangeConfettiIntensity?: (count: number) => void;
  onPreviewConfetti?: () => void;
}

function splitIsoDateAndTime(iso: string): { date: string; time: string } {
  const parts = parseLocalDateParts(iso || CONFIG.BIRTHDAY);
  const y = String(parts.year).padStart(4, '0');
  const m = String(parts.month + 1).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  const hh = String(parts.hour).padStart(2, '0');
  const mm = String(parts.minute).padStart(2, '0');
  return {
    date: `${y}-${m}-${d}`,
    time: `${hh}:${mm}`,
  };
}

async function compressDay12Image(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a PNG, JPG, or WebP image.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, w, h);
    let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    if (dataUrl.length > 260_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.62);
    }
    if (dataUrl.length > 320_000) {
      throw new Error('Image is too large even after compression.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminPanelModal({
  open,
  onClose,
  authenticated,
  hasServerAuth = false,
  firebaseUser = null,
  sessionToken,
  adminSession = null,
  onAuthChange,
  hostWorkMode = false,
  onOpenSiteUnlocked,
  inspectMode = false,
  onStartInspectMode,
  inspectFocusRequest = null,
  initialTab = null,
  initialCheckpointDay = null,
  unlockedDaysCount,
  unlockedMap,
  encryptedMysteries = [],
  hostDrafts = {},
  onHostDraftsLoaded,
  customStickers,
  deskBackground,
  customInkColor = DEFAULT_CUSTOM_INK_COLOR,
  nebulaColor = DEFAULT_NEBULA_COLOR,
  birthdayIso = CONFIG.BIRTHDAY,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  day12Public = null,
  midnightWishEnabled = false,
  guestbookLocked = true,
  journalLocked = true,
  mainFilmUnlocked = false,
  openingPhotoUrl = null,
  insideMedia = {},
  showCreatorBar = false,
  onToggleCreatorBar,
  isDemoOverrideActive = false,
  onUseLiveCountdown,
  onPublicStateUpdated,
  daysLeft,
  onChangeDaysLeft,
  enteredFilm,
  onEnterFilm,
  confettiIntensity = DEFAULT_CONFETTI_COUNT,
  onChangeConfettiIntensity,
  onPreviewConfetti,
}: AdminPanelModalProps) {
  const [statusLoading, setStatusLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [popupFallbackUnlocked, setPopupFallbackUnlocked] = useState(false);
  const [sessionCheckBusy, setSessionCheckBusy] = useState(false);
  const [signInMethodTab, setSignInMethodTab] = useState<'google' | 'password'>('google');
  const [googleHintInput, setGoogleHintInput] = useState('');
  const [emailAuthMode, setEmailAuthMode] = useState<'signin' | 'signup'>('signin');
  const [emailAuthInput, setEmailAuthInput] = useState('');
  const [passwordAuthInput, setPasswordAuthInput] = useState('');
  const [showEmailPassword, setShowEmailPassword] = useState(false);
  const [emailAuthNotice, setEmailAuthNotice] = useState('');
  const [authRefreshTick, setAuthRefreshTick] = useState(0);

  const [activeTab, setActiveTab] = useState<AdminTab>('birthday');
  const [insideCategoryFilter, setInsideCategoryFilter] =
    useState<InsideMediaCategory | 'all'>('all');
  const [insideCategorySeq, setInsideCategorySeq] = useState(0);
  const [customizedDays, setCustomizedDays] = useState<number[]>([]);
  const [checkpointActivity, setCheckpointActivity] = useState<
    Record<number, CheckpointActivityRecord>
  >({});
  const [guestbookActivity, setGuestbookActivity] = useState<
    Record<string, GuestbookActivityRecord>
  >({});
  const [activityRefreshing, setActivityRefreshing] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const activeFirebaseUser = firebaseUser ?? auth.currentUser;
  const gmailVerified =
    authRefreshTick >= 0 && isVerifiedGoogleUser(activeFirebaseUser);
  const unverifiedSignedInEmail =
    authRefreshTick >= 0 &&
    activeFirebaseUser &&
    !activeFirebaseUser.emailVerified
      ? activeFirebaseUser.email || ''
      : '';
  const cloudReady =
    authRefreshTick >= 0 && isVerifiedHostFirebaseUser(activeFirebaseUser);

  // Birthday Date, Countdown Mode & Door 12 Reveal editor state
  const initialDateParts = splitIsoDateAndTime(birthdayIso);
  const [bdayDateInput, setBdayDateInput] = useState(initialDateParts.date);
  const [bdayTimeInput, setBdayTimeInput] = useState(initialDateParts.time);
  const [countdownModeInput, setCountdownModeInput] =
    useState<CountdownMode>(countdownMode);
  const [day12Mode, setDay12Mode] = useState<'public' | 'code'>('public');
  const [day12Type, setDay12Type] = useState<MysteryPayload['type']>(
    day12Public?.type ?? 'photo'
  );
  const [day12Title, setDay12Title] = useState(
    day12Public?.title ?? 'Hour 12 · The First Door Opens'
  );
  const [day12Caption, setDay12Caption] = useState(
    day12Public?.caption ??
      'Twelve hours before your birthday, the first lantern is lit on Table No. 27.'
  );
  const [day12MediaUrl, setDay12MediaUrl] = useState(
    day12Public?.mediaUrl ?? ''
  );
  const [day12EnvelopePrompt, setDay12EnvelopePrompt] = useState(
    day12Public?.envelopePrompt ?? 'Open When the 12-Hour Road Begins'
  );
  const [day12LetterBody, setDay12LetterBody] = useState(
    day12Public?.letterBody ?? ''
  );
  const [day12LetterSignoff, setDay12LetterSignoff] = useState(
    day12Public?.letterSignoff ?? '— Table No. 27'
  );
  const [day12QuizQuestion, setDay12QuizQuestion] = useState(
    day12Public?.quizQuestion ?? ''
  );
  const [day12QuizOptionsText, setDay12QuizOptionsText] = useState(
    day12Public?.quizOptions?.join(' | ') ?? ''
  );
  const [day12QuizCorrectIdx, setDay12QuizCorrectIdx] = useState(
    day12Public?.quizCorrectIndex ?? 0
  );
  const [day12QuizSuccessNote, setDay12QuizSuccessNote] = useState(
    day12Public?.quizSuccessNote ?? ''
  );
  const [day12StampLabel, setDay12StampLabel] = useState(
    day12Public?.stampLabel ?? 'First Lantern'
  );
  const [day12ClueFragment, setDay12ClueFragment] = useState(
    day12Public?.clueFragment ?? ''
  );
  const [day12VideoUploading, setDay12VideoUploading] = useState(false);
  const [day12CodeInput, setDay12CodeInput] = useState('');
  const [birthdaySaving, setBirthdaySaving] = useState(false);
  const [birthdayError, setBirthdayError] = useState('');
  const [midnightWishLocal, setMidnightWishLocal] = useState<boolean>(
    midnightWishEnabled
  );
  const [midnightWishBusy, setMidnightWishBusy] = useState(false);
  const [guestbookLockedLocal, setGuestbookLockedLocal] =
    useState<boolean>(guestbookLocked);
  const [guestbookLockBusy, setGuestbookLockBusy] = useState(false);
  const [journalLockedLocal, setJournalLockedLocal] =
    useState<boolean>(journalLocked);
  const [journalLockBusy, setJournalLockBusy] = useState(false);
  const [mainFilmUnlockedLocal, setMainFilmUnlockedLocal] =
    useState<boolean>(mainFilmUnlocked);
  const [mainFilmLockBusy, setMainFilmLockBusy] = useState(false);
  const [mediaLibrary, setMediaLibrary] = useState<GlobalMediaAsset[]>([]);
  const [day12LibraryOpen, setDay12LibraryOpen] = useState(false);
  const [openingPhotoLibraryOpen, setOpeningPhotoLibraryOpen] = useState(false);
  const [openingPhotoInput, setOpeningPhotoInput] = useState<string>(
    openingPhotoUrl ?? ''
  );
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const applyDay12DraftToTab0 = (
    d12Source: Partial<HostCheckpointDraft> & {
      mode?: 'public' | 'code';
      type?: MysteryPayload['type'];
      title?: string;
      caption?: string;
    },
    resolvedMode?: 'public' | 'code'
  ) => {
    if (resolvedMode) {
      setDay12Mode(resolvedMode);
    } else if (d12Source.mode === 'public' || d12Source.mode === 'code') {
      setDay12Mode(d12Source.mode);
    }
    if (d12Source.type) setDay12Type(d12Source.type);
    if (typeof d12Source.title === 'string') setDay12Title(d12Source.title);
    if (typeof d12Source.caption === 'string') setDay12Caption(d12Source.caption);
    setDay12MediaUrl(d12Source.mediaUrl ?? '');
    setDay12EnvelopePrompt(d12Source.envelopePrompt ?? '');
    setDay12LetterBody(d12Source.letterBody ?? '');
    setDay12LetterSignoff(d12Source.letterSignoff ?? '');
    setDay12QuizQuestion(d12Source.quizQuestion ?? '');
    setDay12QuizOptionsText(d12Source.quizOptions?.join(' | ') ?? '');
    setDay12QuizCorrectIdx(d12Source.quizCorrectIndex ?? 0);
    setDay12QuizSuccessNote(d12Source.quizSuccessNote ?? '');
    setDay12StampLabel(d12Source.stampLabel ?? '');
    setDay12ClueFragment(d12Source.clueFragment ?? '');
    if (typeof d12Source.unlockCode === 'string' && d12Source.unlockCode.trim()) {
      setDay12CodeInput(d12Source.unlockCode);
    }
  };

  // Checkpoint Editor state (Days 1–12 + Day 0 Final Vault)
  const [selectedDay, setSelectedDay] = useState<number>(12);
  const [finalVaultAdmin, setFinalVaultAdmin] =
    useState<StoredFinalVaultAdmin | null>(null);

  // PNG Sticker Maker state
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [stickerStyle, setStickerStyle] = useState<StickerCraftStyle>('diecut');
  const [stickerPreviewUrl, setStickerPreviewUrl] = useState('');
  const [stickerLabel, setStickerLabel] = useState('');
  const [stickerBusy, setStickerBusy] = useState(false);
  const [stickerError, setStickerError] = useState('');

  // Desk background texture + sky nebula color state
  const [deskBusy, setDeskBusy] = useState(false);
  const [deskError, setDeskError] = useState('');
  const [deskCustomDataUrl, setDeskCustomDataUrl] = useState('');
  const [deskCustomLabel, setDeskCustomLabel] = useState('');
  const [deskBaseColor, setDeskBaseColor] = useState('#e4e2dd');
  const [deskTileSize, setDeskTileSize] = useState<'220px 220px' | '320px 320px' | 'cover'>('320px 320px');
  const [nebulaBusy, setNebulaBusy] = useState(false);
  const [nebulaPickerHex, setNebulaPickerHex] = useState(nebulaColor);

  useEffect(() => {
    setNebulaPickerHex(nebulaColor);
  }, [nebulaColor]);

  useEffect(() => {
    setCountdownModeInput(countdownMode);
  }, [countdownMode]);

  useEffect(() => {
    const parts = splitIsoDateAndTime(birthdayIso);
    setBdayDateInput(parts.date);
    setBdayTimeInput(parts.time);
  }, [birthdayIso]);

  useEffect(() => {
    setMidnightWishLocal(midnightWishEnabled);
  }, [midnightWishEnabled]);

  useEffect(() => {
    setGuestbookLockedLocal(guestbookLocked);
  }, [guestbookLocked]);

  useEffect(() => {
    setJournalLockedLocal(journalLocked);
  }, [journalLocked]);

  useEffect(() => {
    setMainFilmUnlockedLocal(mainFilmUnlocked);
  }, [mainFilmUnlocked]);

  useEffect(() => {
    setOpeningPhotoInput(openingPhotoUrl ?? '');
  }, [openingPhotoUrl]);

  // Vintage Mailbox letters + signed Guestbook cards state
  const [mailboxMessages, setMailboxMessages] = useState<MailboxMessage[]>([]);
  const [guestbookNotes, setGuestbookNotes] = useState<GuestbookNote[]>([]);
  const [guestbookPrintOpen, setGuestbookPrintOpen] = useState(false);
  const markingHostSeenIdsRef = useRef<Set<string>>(new Set());
  const activityGuestbookListRef = useRef<HTMLDivElement | null>(null);

  // Reset confirmation & Host Vault Security
  const [resetBusy, setResetBusy] = useState(false);
  const [confirmFullReset, setConfirmFullReset] = useState(false);
  const [singleResetDay, setSingleResetDay] = useState<number>(12);
  const [singleCardResetBusy, setSingleCardResetBusy] = useState(false);
  const [confirmSingleCardErase, setConfirmSingleCardErase] = useState(false);
  const [currentPasscodeInput, setCurrentPasscodeInput] = useState('');
  const [newPasscodeInput, setNewPasscodeInput] = useState('');
  const [confirmNewPasscodeInput, setConfirmNewPasscodeInput] = useState('');
  const [passcodeRotateBusy, setPasscodeRotateBusy] = useState(false);
  const [passcodeRotateErr, setPasscodeRotateErr] = useState('');

  useEffect(() => {
    if (!open || !authenticated) {
      setPasscodeInput('');
      setConfirmPasscode('');
      setDay12CodeInput('');
      setCurrentPasscodeInput('');
      setNewPasscodeInput('');
      setConfirmNewPasscodeInput('');
      setPasscodeRotateErr('');
      if (!open) {
        setPopupFallbackUnlocked(false);
      }
    }
  }, [open, authenticated]);

  useEffect(() => {
    if (!open) return;
    if (inspectFocusRequest) {
      setActiveTab(inspectFocusRequest.tab);
      if (inspectFocusRequest.tab === 'inside') {
        const nextCat = inspectFocusRequest.insideCategory ?? 'all';
        setInsideCategoryFilter(nextCat);
        setInsideCategorySeq((s) => s + 1);
      }
      if (
        typeof inspectFocusRequest.day === 'number' &&
        inspectFocusRequest.day >= 1 &&
        inspectFocusRequest.day <= 12
      ) {
        setSelectedDay(inspectFocusRequest.day);
      }
      if (inspectFocusRequest.subTarget) {
        const targetSub = inspectFocusRequest.subTarget;
        window.setTimeout(() => {
          const el = document.querySelector<HTMLElement>(
            `[data-inspect-sub-target="${targetSub}"]`
          );
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 90);
      }
      return;
    }
    if (initialTab) {
      setActiveTab(initialTab);
      if (initialTab === 'inside') {
        setInsideCategoryFilter('all');
        setInsideCategorySeq((s) => s + 1);
      }
    }
    if (
      typeof initialCheckpointDay === 'number' &&
      initialCheckpointDay >= 1 &&
      initialCheckpointDay <= 12
    ) {
      setSelectedDay(initialCheckpointDay);
    }
  }, [open, initialTab, initialCheckpointDay, inspectFocusRequest]);

  // Fetch server-verified session status + admin overview + Firestore host drafts
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const loadStatus = async () => {
      setStatusLoading(true);
      setAuthError('');
      try {
        let serverAuthed = hasServerAuth;
        try {
          const res = await adminFetch('/api/admin/status', sessionToken);
          if (res.ok && !cancelled) {
            const data = (await res.json()) as {
              needsSetup: boolean;
              usingEnvPasscode: boolean;
              authenticated: boolean;
              session?: AdminSessionInfo | null;
            };
            setNeedsSetup(data.needsSetup);
            setUsingEnvPasscode(data.usingEnvPasscode);
            serverAuthed = Boolean(data.authenticated);

            if (!data.authenticated) {
              if (hasServerAuth || sessionToken) {
                onAuthChange({ authenticated: false, token: null, session: null });
              }
            } else if (
              !hasServerAuth ||
              data.session?.sid !== adminSession?.sid ||
              data.session?.expiresAt !== adminSession?.expiresAt
            ) {
              onAuthChange({
                authenticated: true,
                token: sessionToken,
                session: data.session ?? null,
              });
            }
          }
        } catch {
          if (!cloudReady && !cancelled) {
            setAuthError('Could not reach host server.');
          }
        }

        if (cancelled) return;
        if (!serverAuthed) {
          return;
        }

        const localBackup = loadHostDraftBackup();
        const pickNewerDraft = (
          a: HostCheckpointDraft | null | undefined,
          b: HostCheckpointDraft | null | undefined
        ): HostCheckpointDraft | null => {
          if (!a) return b ?? null;
          if (!b) return a;
          return (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
        };

        let mergedDrafts: Record<number, HostCheckpointDraft> = {
          ...localBackup.byDay,
          ...hostDrafts,
        };
        for (const [k, bDraft] of Object.entries(localBackup.byDay)) {
          const dayNum = Number(k);
          if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 12) {
            const newer = pickNewerDraft(mergedDrafts[dayNum], bDraft);
            if (newer) mergedDrafts[dayNum] = newer;
          }
        }

        const mergedCustomDays = new Set<number>();
        const mergedActivity: Record<number, CheckpointActivityRecord> = {};
        const mergedGuestbookActivity: Record<string, GuestbookActivityRecord> = {};
        const mergeGuestbookActivityRecords = (
          records?: GuestbookActivityRecord[]
        ) => {
          if (!Array.isArray(records)) return;
          for (const rec of records) {
            if (!rec || typeof rec.noteId !== 'string' || !rec.noteId.trim()) {
              continue;
            }
            const existing = mergedGuestbookActivity[rec.noteId];
            if (!existing) {
              mergedGuestbookActivity[rec.noteId] = rec;
              continue;
            }
            mergedGuestbookActivity[rec.noteId] = {
              noteId: rec.noteId,
              author:
                rec.updatedAt >= existing.updatedAt && rec.author
                  ? rec.author
                  : existing.author || rec.author,
              seenByVisitor: existing.seenByVisitor || rec.seenByVisitor,
              firstSeenAt:
                existing.firstSeenAt && rec.firstSeenAt
                  ? Math.min(existing.firstSeenAt, rec.firstSeenAt)
                  : existing.firstSeenAt || rec.firstSeenAt,
              lastSeenAt:
                existing.lastSeenAt && rec.lastSeenAt
                  ? Math.max(existing.lastSeenAt, rec.lastSeenAt)
                  : existing.lastSeenAt || rec.lastSeenAt,
              viewCount: Math.max(existing.viewCount, rec.viewCount),
              updatedAt: Math.max(existing.updatedAt, rec.updatedAt),
            };
          }
        };
        const mergeActivityRecords = (records?: CheckpointActivityRecord[]) => {
          if (!Array.isArray(records)) return;
          for (const rec of records) {
            if (!rec || !Number.isInteger(rec.day) || rec.day < 1 || rec.day > 12) {
              continue;
            }
            const existing = mergedActivity[rec.day];
            if (!existing) {
              mergedActivity[rec.day] = rec;
              continue;
            }
            mergedActivity[rec.day] = {
              day: rec.day,
              cardTitle:
                rec.updatedAt >= existing.updatedAt && rec.cardTitle
                  ? rec.cardTitle
                  : existing.cardTitle || rec.cardTitle,
              cardType:
                rec.updatedAt >= existing.updatedAt && rec.cardType
                  ? rec.cardType
                  : existing.cardType || rec.cardType,
              unlockedByCode: existing.unlockedByCode || rec.unlockedByCode,
              unlockMethod:
                existing.unlockMethod === 'code' || rec.unlockMethod === 'code'
                  ? 'code'
                  : existing.unlockMethod === 'public' ||
                    rec.unlockMethod === 'public'
                  ? 'public'
                  : 'none',
              unlockedAt:
                existing.unlockedAt && rec.unlockedAt
                  ? Math.min(existing.unlockedAt, rec.unlockedAt)
                  : existing.unlockedAt ?? rec.unlockedAt,
              sealBroken: existing.sealBroken || rec.sealBroken,
              sealBrokenAt:
                existing.sealBrokenAt && rec.sealBrokenAt
                  ? Math.min(existing.sealBrokenAt, rec.sealBrokenAt)
                  : existing.sealBrokenAt ?? rec.sealBrokenAt,
              seenByVisitor: existing.seenByVisitor || rec.seenByVisitor,
              firstSeenAt:
                existing.firstSeenAt && rec.firstSeenAt
                  ? Math.min(existing.firstSeenAt, rec.firstSeenAt)
                  : existing.firstSeenAt ?? rec.firstSeenAt,
              lastSeenAt:
                existing.lastSeenAt && rec.lastSeenAt
                  ? Math.max(existing.lastSeenAt, rec.lastSeenAt)
                  : existing.lastSeenAt ?? rec.lastSeenAt,
              viewCount: Math.max(existing.viewCount, rec.viewCount),
              updatedAt: Math.max(existing.updatedAt, rec.updatedAt),
            };
          }
        };
        let serverDay12Draft: HostCheckpointDraft | null = null;
        let serverFinalVault: StoredFinalVaultAdmin | null = null;
        let serverBirthdayVal: string | null | undefined = undefined;
        let serverCountdownModeVal: CountdownMode | undefined = undefined;
        let serverOpeningPhotoVal: string | null | undefined = undefined;
        let syncedInsideMedia: Record<string, InsideMediaEntry> = { ...insideMedia };
        let hasSyncedInsideMedia = false;
        const mergedMediaLibraryMap: Record<string, GlobalMediaAsset> = {};
        let hasSyncedMediaLibrary = false;

        const ingestMediaLibrarySource = (
          src?: Record<string, GlobalMediaAsset> | GlobalMediaAsset[] | null
        ) => {
          if (!src) return;
          const list = Array.isArray(src) ? src : Object.values(src);
          for (const asset of list) {
            if (!asset || typeof asset.id !== 'string' || !asset.mediaUrl) continue;
            const existing = mergedMediaLibraryMap[asset.id];
            if (!existing || (asset.updatedAt ?? 0) >= (existing.updatedAt ?? 0)) {
              mergedMediaLibraryMap[asset.id] = asset;
            }
          }
          hasSyncedMediaLibrary = true;
        };

        if (serverAuthed) {
          try {
            const ov = await adminFetch('/api/admin/overview', sessionToken);
            if (ov.status === 401) {
              if (!cancelled) {
                onAuthChange({ authenticated: false, token: null, session: null });
                return;
              }
            } else if (ov.ok && !cancelled) {
              const ovData = (await ov.json()) as {
                customizedDays?: number[];
                hostDrafts?: Record<string, HostCheckpointDraft>;
                checkpointActivity?: CheckpointActivityRecord[];
                guestbookActivity?: GuestbookActivityRecord[];
                mailboxMessages?: MailboxMessage[];
                guestbookNotes?: GuestbookNote[];
                birthdayDate?: string | null;
                countdownMode?: CountdownMode;
                day12Showcase?: Day12ShowcaseState | null;
                finalVault?: StoredFinalVaultAdmin | null;
                midnightWishEnabled?: boolean;
                guestbookLocked?: boolean;
                journalLocked?: boolean;
                mainFilmUnlocked?: boolean;
                openingPhotoUrl?: string | null;
                insideMedia?: InsideMediaEntry[];
                mediaLibrary?: Record<string, GlobalMediaAsset> | GlobalMediaAsset[];
              };
              if (Array.isArray(ovData.customizedDays)) {
                ovData.customizedDays.forEach((d) => mergedCustomDays.add(d));
              }
              mergeActivityRecords(ovData.checkpointActivity);
              mergeGuestbookActivityRecords(ovData.guestbookActivity);
              if (ovData.hostDrafts && typeof ovData.hostDrafts === 'object') {
                for (const [k, v] of Object.entries(ovData.hostDrafts)) {
                  const dayNum = Number(k);
                  if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 12 && v) {
                    const newer = pickNewerDraft(mergedDrafts[dayNum], v);
                    if (newer) mergedDrafts[dayNum] = newer;
                    if (v.mode !== 'public') {
                      mergedCustomDays.add(dayNum);
                    }
                  }
                }
              }
              setMailboxMessages(
                Array.isArray(ovData.mailboxMessages) ? ovData.mailboxMessages : []
              );
              const serverGbNotes = Array.isArray(ovData.guestbookNotes)
                ? ovData.guestbookNotes
                : [];
              setGuestbookNotes((prev) =>
                mergeGuestbookNotes(prev, serverGbNotes)
              );
              if ('finalVault' in ovData && ovData.finalVault) {
                serverFinalVault = ovData.finalVault;
                setFinalVaultAdmin(ovData.finalVault);
              }
              if (typeof ovData.midnightWishEnabled === 'boolean') {
                setMidnightWishLocal(ovData.midnightWishEnabled);
              }
              if (typeof ovData.guestbookLocked === 'boolean') {
                setGuestbookLockedLocal(ovData.guestbookLocked);
              }
              if (typeof ovData.journalLocked === 'boolean') {
                setJournalLockedLocal(ovData.journalLocked);
              }
              if (typeof ovData.mainFilmUnlocked === 'boolean') {
                setMainFilmUnlockedLocal(ovData.mainFilmUnlocked);
              }
              if ('openingPhotoUrl' in ovData) {
                serverOpeningPhotoVal = ovData.openingPhotoUrl ?? null;
                if (ovData.openingPhotoUrl) {
                  setOpeningPhotoInput(ovData.openingPhotoUrl);
                } else if (!cloudReady) {
                  setOpeningPhotoInput('');
                }
              }
              if (Array.isArray(ovData.insideMedia)) {
                syncedInsideMedia = mergeInsideMediaMaps(
                  syncedInsideMedia,
                  insideMediaListToMap(ovData.insideMedia)
                );
                hasSyncedInsideMedia = true;
              }
              if (ovData.mediaLibrary) {
                ingestMediaLibrarySource(ovData.mediaLibrary);
              }
              if (
                ovData.countdownMode === '12-hour' ||
                ovData.countdownMode === '12-day'
              ) {
                serverCountdownModeVal = DEFAULT_COUNTDOWN_MODE;
                setCountdownModeInput(DEFAULT_COUNTDOWN_MODE);
              }
              if (ovData.birthdayDate) {
                serverBirthdayVal = ovData.birthdayDate;
                const parts = splitIsoDateAndTime(ovData.birthdayDate);
                setBdayDateInput(parts.date);
                setBdayTimeInput(parts.time);
              }
              if (ovData.day12Showcase) {
                serverDay12Draft = {
                  day: 12,
                  label: 'Hour 12',
                  draftKind: 'day12',
                  mode: ovData.day12Showcase.mode,
                  type: ovData.day12Showcase.type,
                  title: ovData.day12Showcase.title,
                  caption: ovData.day12Showcase.caption,
                  mediaUrl: ovData.day12Showcase.mediaUrl,
                  envelopePrompt: ovData.day12Showcase.envelopePrompt,
                  letterSalutation: ovData.day12Showcase.letterSalutation,
                  letterBody: ovData.day12Showcase.letterBody,
                  letterSignoff: ovData.day12Showcase.letterSignoff,
                  letterPaperTint: ovData.day12Showcase.letterPaperTint,
                  quizQuestion: ovData.day12Showcase.quizQuestion,
                  quizOptions: ovData.day12Showcase.quizOptions,
                  quizCorrectIndex: ovData.day12Showcase.quizCorrectIndex,
                  quizHint: ovData.day12Showcase.quizHint,
                  quizSuccessNote: ovData.day12Showcase.quizSuccessNote,
                  videoAspect: ovData.day12Showcase.videoAspect,
                  reelFilter: ovData.day12Showcase.reelFilter,
                  requireMiniGame: ovData.day12Showcase.requireMiniGame,
                  stampLabel: ovData.day12Showcase.stampLabel,
                  clueFragment: ovData.day12Showcase.clueFragment,
                  updatedAt: ovData.day12Showcase.updatedAt,
                };
                if (!mergedDrafts[12]) {
                  mergedDrafts[12] = {
                    ...serverDay12Draft,
                    draftKind: 'checkpoint',
                  };
                }
              }
            }
          } catch (err) {
            console.warn('Overview fetch skipped or failed:', err);
          }
        }

        let cloudDraftsRes: {
          byDay: Record<number, HostCheckpointDraft>;
          day12ShowcaseDraft: HostCheckpointDraft | null;
          finalVaultDraft: HostFinalVaultDraft | null;
        } | null = null;
        let cloudSite: PublicSiteSnapshot | null = null;

        if (cloudReady && !cancelled) {
          const [
            draftsSettled,
            mailSettled,
            guestbookSettled,
            siteSettled,
            activitySettled,
            gbActivitySettled,
            mediaLibSettled,
          ] = await Promise.allSettled([
            fetchHostDraftsFromFirestore(firebaseUser),
            fetchAllMailboxMessagesAsAdmin(firebaseUser),
            fetchAllGuestbookNotesAsAdmin(firebaseUser),
            fetchPublicSiteFromFirestore(),
            fetchCheckpointActivityAsAdmin(firebaseUser),
            fetchGuestbookActivityAsAdmin(firebaseUser),
            fetchMediaLibraryFromFirestore(firebaseUser),
          ]);

          if (cancelled) return;
          if (mediaLibSettled.status === 'fulfilled') {
            ingestMediaLibrarySource(mediaLibSettled.value);
          }
          if (activitySettled.status === 'fulfilled') {
            mergeActivityRecords(activitySettled.value);
          }
          if (gbActivitySettled.status === 'fulfilled') {
            mergeGuestbookActivityRecords(gbActivitySettled.value);
          }

          if (draftsSettled.status === 'fulfilled') {
            cloudDraftsRes = draftsSettled.value;
            for (const [k, d] of Object.entries(cloudDraftsRes.byDay)) {
              const dayNum = Number(k);
              const newer = pickNewerDraft(mergedDrafts[dayNum], d);
              if (newer) mergedDrafts[dayNum] = newer;
              if (d.mode !== 'public') {
                mergedCustomDays.add(dayNum);
              }
            }
          } else {
            console.warn('Firestore host_drafts load error:', draftsSettled.reason);
            setAuthError(
              'Cloud DB could not load some saved drafts — showing any local/server backup.'
            );
          }

          if (siteSettled.status === 'fulfilled' && siteSettled.value) {
            cloudSite = siteSettled.value;
            cloudSite.checkpointOverrides?.forEach((c) => mergedCustomDays.add(c.day));
            if (
              cloudSite.countdownMode === '12-hour' ||
              cloudSite.countdownMode === '12-day'
            ) {
              setCountdownModeInput(DEFAULT_COUNTDOWN_MODE);
            }
            if (cloudSite.birthdayDate) {
              const parts = splitIsoDateAndTime(cloudSite.birthdayDate);
              setBdayDateInput(parts.date);
              setBdayTimeInput(parts.time);
            }
            if (typeof cloudSite.midnightWishEnabled === 'boolean') {
              setMidnightWishLocal(cloudSite.midnightWishEnabled);
            }
            if (typeof cloudSite.guestbookLocked === 'boolean') {
              setGuestbookLockedLocal(cloudSite.guestbookLocked);
            }
            if (typeof cloudSite.journalLocked === 'boolean') {
              setJournalLockedLocal(cloudSite.journalLocked);
            }
            if (typeof cloudSite.mainFilmUnlocked === 'boolean') {
              setMainFilmUnlockedLocal(cloudSite.mainFilmUnlocked);
            }
            if ('openingPhotoUrl' in cloudSite) {
              if (cloudSite.openingPhotoUrl) {
                setOpeningPhotoInput(cloudSite.openingPhotoUrl);
              } else if (!serverOpeningPhotoVal) {
                setOpeningPhotoInput('');
              }
            }
            if (Array.isArray(cloudSite.insideMedia) && cloudSite.insideMedia.length > 0) {
              syncedInsideMedia = mergeInsideMediaMaps(
                syncedInsideMedia,
                insideMediaListToMap(cloudSite.insideMedia)
              );
              hasSyncedInsideMedia = true;
            }
          } else if (siteSettled.status === 'rejected') {
            console.warn('Firestore public_config load error:', siteSettled.reason);
          }

          if (cloudDraftsRes?.finalVaultDraft) {
            const fv = cloudDraftsRes.finalVaultDraft;
            setFinalVaultAdmin({
              enabled: fv.enabled,
              unlockMode: fv.unlockMode,
              vaultTitle: fv.vaultTitle,
              vaultRiddlePrompt: fv.vaultRiddlePrompt,
              rewardType: fv.rewardType,
              rewardTitle: fv.rewardTitle,
              rewardBody: fv.rewardBody,
              rewardMediaUrl: fv.rewardMediaUrl,
              rewardSignoff: fv.rewardSignoff,
              encryptedReward: fv.encryptedReward ?? null,
            });
          } else if (!serverFinalVault && localBackup.finalVault) {
            const fv = localBackup.finalVault;
            setFinalVaultAdmin({
              enabled: fv.enabled,
              unlockMode: fv.unlockMode,
              vaultTitle: fv.vaultTitle,
              vaultRiddlePrompt: fv.vaultRiddlePrompt,
              rewardType: fv.rewardType,
              rewardTitle: fv.rewardTitle,
              rewardBody: fv.rewardBody,
              rewardMediaUrl: fv.rewardMediaUrl,
              rewardSignoff: fv.rewardSignoff,
              encryptedReward: fv.encryptedReward ?? null,
            });
          }

          if (mailSettled.status === 'fulfilled' && mailSettled.value.length > 0) {
            setMailboxMessages(mailSettled.value);
          }
          if (
            guestbookSettled.status === 'fulfilled' &&
            guestbookSettled.value.length > 0
          ) {
            setGuestbookNotes((prev) =>
              mergeGuestbookNotes(guestbookSettled.value, prev)
            );
          }
        } else if (!serverFinalVault && localBackup.finalVault) {
          const fv = localBackup.finalVault;
          setFinalVaultAdmin({
            enabled: fv.enabled,
            unlockMode: fv.unlockMode,
            vaultTitle: fv.vaultTitle,
            vaultRiddlePrompt: fv.vaultRiddlePrompt,
            rewardType: fv.rewardType,
            rewardTitle: fv.rewardTitle,
            rewardBody: fv.rewardBody,
            rewardMediaUrl: fv.rewardMediaUrl,
            rewardSignoff: fv.rewardSignoff,
            encryptedReward: fv.encryptedReward ?? null,
          });
        }

        if (
          !serverCountdownModeVal &&
          !cloudSite?.countdownMode &&
          (localBackup.countdownMode === '12-hour' ||
            localBackup.countdownMode === '12-day')
        ) {
          setCountdownModeInput(DEFAULT_COUNTDOWN_MODE);
        }
        if (!serverBirthdayVal && !cloudSite?.birthdayDate && localBackup.birthdayDate) {
          const parts = splitIsoDateAndTime(localBackup.birthdayDate);
          setBdayDateInput(parts.date);
          setBdayTimeInput(parts.time);
        }
        if (
          !serverOpeningPhotoVal &&
          !cloudSite?.openingPhotoUrl &&
          localBackup.openingPhotoUrl
        ) {
          setOpeningPhotoInput(localBackup.openingPhotoUrl);
        }

        // Resolve newest Day 12 draft across Cloud, Server, Local Backup, and Day 12 Checkpoint
        let d12Source: HostCheckpointDraft | null = null;
        d12Source = pickNewerDraft(d12Source, serverDay12Draft);
        d12Source = pickNewerDraft(d12Source, localBackup.day12Showcase);
        d12Source = pickNewerDraft(d12Source, cloudDraftsRes?.day12ShowcaseDraft);
        d12Source = pickNewerDraft(d12Source, mergedDrafts[12]);

        if (d12Source) {
          if (!mergedDrafts[12]) {
            mergedDrafts[12] = {
              ...d12Source,
              draftKind: 'checkpoint',
            };
          }
          const resolvedMode =
            d12Source.mode === 'public' || d12Source.mode === 'code'
              ? d12Source.mode
              : cloudSite?.day12Mode === 'public' || cloudSite?.day12Mode === 'code'
              ? cloudSite.day12Mode
              : mergedCustomDays.has(12)
              ? 'code'
              : 'public';
          applyDay12DraftToTab0(d12Source, resolvedMode);
        } else if (cloudSite?.day12Public || day12Public) {
          const pub = cloudSite?.day12Public ?? day12Public;
          if (pub) {
            applyDay12DraftToTab0(
              {
                ...pub,
                mode: 'public',
              },
              'public'
            );
          }
        } else if (mergedCustomDays.has(12)) {
          setDay12Mode('code');
        }

        // Auto-sync any newer local backup drafts up to Firestore when Host Gmail is connected
        if (cloudReady && !cancelled && cloudDraftsRes) {
          const toSync: HostCheckpointDraft[] = [];
          for (const [k, d] of Object.entries(mergedDrafts)) {
            const dayNum = Number(k);
            const cloudExisting = cloudDraftsRes.byDay[dayNum];
            if (!cloudExisting || (d.updatedAt ?? 0) > (cloudExisting.updatedAt ?? 0)) {
              toSync.push({ ...d, draftKind: 'checkpoint', day: dayNum });
            }
          }
          if (
            d12Source &&
            (!cloudDraftsRes.day12ShowcaseDraft ||
              (d12Source.updatedAt ?? 0) >
                (cloudDraftsRes.day12ShowcaseDraft.updatedAt ?? 0))
          ) {
            toSync.push({ ...d12Source, draftKind: 'day12', day: 12 });
          }
          if (toSync.length > 0) {
            void Promise.allSettled(
              toSync.map((draft) => saveHostCheckpointDraftToFirestore(firebaseUser, draft))
            );
          }
        }

        if (!cancelled) {
          for (const [k, d] of Object.entries(mergedDrafts)) {
            const dayNum = Number(k);
            if (d && d.mode !== 'public') {
              mergedCustomDays.add(dayNum);
            }
          }
          setCustomizedDays(Array.from(mergedCustomDays).sort((a, b) => a - b));
          setCheckpointActivity(mergedActivity);
          setGuestbookActivity(mergedGuestbookActivity);
          if (hasSyncedMediaLibrary) {
            setMediaLibrary(
              Object.values(mergedMediaLibraryMap).sort(
                (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
              )
            );
          }
          onHostDraftsLoaded?.(mergedDrafts);
          if (hasSyncedInsideMedia) {
            onPublicStateUpdated({ insideMedia: syncedInsideMedia });
          }
        }
      } catch (err) {
        console.warn('Admin status load failed:', err);
        if (!cancelled) {
          setAuthError('Could not finish loading some saved items.');
        }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    };

    loadStatus();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    authenticated,
    hasServerAuth,
    cloudReady,
    firebaseUser,
    sessionToken,
    adminSession?.sid,
    adminSession?.expiresAt,
    onAuthChange,
  ]);

  // Live Firestore subscription for visitor checkpoint & guestbook seen activity while Admin Panel is open
  useEffect(() => {
    if (!open || !authenticated || !cloudReady) return;
    const unsubCheckpoint = subscribeCheckpointActivityAsAdmin(
      firebaseUser,
      (records) => {
        setCheckpointActivity((prev) => {
          const next: Record<number, CheckpointActivityRecord> = { ...prev };
          for (const rec of records) {
            const existing = next[rec.day];
            if (!existing) {
              next[rec.day] = rec;
              continue;
            }
            next[rec.day] = {
              ...rec,
              unlockedByCode: existing.unlockedByCode || rec.unlockedByCode,
              unlockMethod:
                existing.unlockMethod === 'code' || rec.unlockMethod === 'code'
                  ? 'code'
                  : existing.unlockMethod === 'public' ||
                    rec.unlockMethod === 'public'
                  ? 'public'
                  : 'none',
              unlockedAt:
                existing.unlockedAt && rec.unlockedAt
                  ? Math.min(existing.unlockedAt, rec.unlockedAt)
                  : existing.unlockedAt ?? rec.unlockedAt,
              sealBroken: existing.sealBroken || rec.sealBroken,
              sealBrokenAt:
                existing.sealBrokenAt && rec.sealBrokenAt
                  ? Math.min(existing.sealBrokenAt, rec.sealBrokenAt)
                  : existing.sealBrokenAt ?? rec.sealBrokenAt,
              seenByVisitor: existing.seenByVisitor || rec.seenByVisitor,
              firstSeenAt:
                existing.firstSeenAt && rec.firstSeenAt
                  ? Math.min(existing.firstSeenAt, rec.firstSeenAt)
                  : existing.firstSeenAt ?? rec.firstSeenAt,
              lastSeenAt:
                existing.lastSeenAt && rec.lastSeenAt
                  ? Math.max(existing.lastSeenAt, rec.lastSeenAt)
                  : existing.lastSeenAt ?? rec.lastSeenAt,
              viewCount: Math.max(existing.viewCount, rec.viewCount),
            };
          }
          return next;
        });
      }
    );

    const unsubGuestbook = subscribeGuestbookActivityAsAdmin(
      firebaseUser,
      (records) => {
        setGuestbookActivity((prev) => {
          const next: Record<string, GuestbookActivityRecord> = { ...prev };
          for (const rec of records) {
            const existing = next[rec.noteId];
            if (!existing) {
              next[rec.noteId] = rec;
              continue;
            }
            next[rec.noteId] = {
              noteId: rec.noteId,
              author: rec.author || existing.author,
              seenByVisitor: existing.seenByVisitor || rec.seenByVisitor,
              firstSeenAt:
                existing.firstSeenAt && rec.firstSeenAt
                  ? Math.min(existing.firstSeenAt, rec.firstSeenAt)
                  : existing.firstSeenAt || rec.firstSeenAt,
              lastSeenAt:
                existing.lastSeenAt && rec.lastSeenAt
                  ? Math.max(existing.lastSeenAt, rec.lastSeenAt)
                  : existing.lastSeenAt || rec.lastSeenAt,
              viewCount: Math.max(existing.viewCount, rec.viewCount),
              updatedAt: Math.max(existing.updatedAt, rec.updatedAt),
            };
          }
          return next;
        });
      }
    );

    return () => {
      unsubCheckpoint?.();
      unsubGuestbook?.();
    };
  }, [open, authenticated, cloudReady, firebaseUser]);

  const handleMarkGuestbookHostSeen = useCallback(
    async (note: GuestbookNote) => {
      if (!open || !authenticated || !note?.id) return;
      if (note.seenByHost || markingHostSeenIdsRef.current.has(note.id)) return;
      markingHostSeenIdsRef.current.add(note.id);

      const seenTs = note.hostSeenAt ?? Date.now();
      setGuestbookNotes((prev) => {
        const updated = prev.map((n) =>
          n.id === note.id
            ? { ...n, seenByHost: true, hostSeenAt: n.hostSeenAt ?? seenTs }
            : n
        );
        onPublicStateUpdated({ guestbookNotes: updated });
        return updated;
      });

      const tasks: Promise<unknown>[] = [];
      if (hasServerAuth || !cloudReady) {
        tasks.push(
          adminFetch(
            `/api/admin/guestbook/${encodeURIComponent(note.id)}/host-seen`,
            sessionToken,
            { method: 'POST' }
          )
            .then(async (res) => {
              if (!res.ok) return;
              const data = (await res.json()) as {
                guestbookNotes?: GuestbookNote[];
              };
              if (Array.isArray(data.guestbookNotes)) {
                setGuestbookNotes((prev) => {
                  const merged = mergeGuestbookNotes(prev, data.guestbookNotes!);
                  onPublicStateUpdated({ guestbookNotes: merged });
                  return merged;
                });
              }
            })
            .catch(() => {})
        );
      }
      if (cloudReady) {
        tasks.push(
          markGuestbookNoteHostSeenInFirestore(
            firebaseUser,
            note.id,
            Boolean(note.hostSeenAt)
          ).catch(() => false)
        );
      }
      try {
        await Promise.all(tasks);
      } catch {
        markingHostSeenIdsRef.current.delete(note.id);
      }
    },
    [
      open,
      authenticated,
      hasServerAuth,
      cloudReady,
      sessionToken,
      firebaseUser,
      onPublicStateUpdated,
    ]
  );

  // Mark individual guestbook notes as Seen by Host when viewed inside Activity Read Receipts
  useEffect(() => {
    if (!open || !authenticated || activeTab !== 'activity') return;
    if (guestbookNotes.length === 0) return;
    const container = activityGuestbookListRef.current;
    if (!container) return;

    const noteById = new Map(guestbookNotes.map((n) => [n.id, n]));
    const cards = Array.from(
      container.querySelectorAll<HTMLElement>('[data-host-activity-note-id]')
    );
    if (typeof IntersectionObserver === 'undefined') {
      guestbookNotes.forEach((n) => {
        if (!n.seenByHost) void handleMarkGuestbookHostSeen(n);
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.hostActivityNoteId;
            if (!id) continue;
            const target = noteById.get(id);
            if (target && !target.seenByHost) {
              void handleMarkGuestbookHostSeen(target);
            }
          }
        }
      },
      { threshold: 0.35 }
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [open, authenticated, activeTab, guestbookNotes, handleMarkGuestbookHostSeen]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Re-craft sticker preview whenever file or style changes
  useEffect(() => {
    if (!rawFile) return;
    let active = true;
    fileToStickerDataUrl(rawFile, stickerStyle)
      .then((url) => {
        if (active) {
          setStickerPreviewUrl(url);
          setStickerError('');
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setStickerError(
            err instanceof Error ? err.message : 'Invalid PNG image.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [rawFile, stickerStyle]);

  const showBanner = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((cur) => (cur === msg ? '' : cur));
    }, 3500);
  };

  const handleRefreshVisitorActivity = async (silent = false) => {
    if (!authenticated || activityRefreshing) return;
    setActivityRefreshing(true);
    try {
      const next: Record<number, CheckpointActivityRecord> = {};
      const nextGb: Record<string, GuestbookActivityRecord> = {};
      const ingest = (list?: CheckpointActivityRecord[]) => {
        if (!Array.isArray(list)) return;
        for (const rec of list) {
          if (!rec || !Number.isInteger(rec.day) || rec.day < 1 || rec.day > 12) {
            continue;
          }
          const cur = next[rec.day];
          if (!cur || rec.updatedAt >= cur.updatedAt) {
            next[rec.day] = cur
              ? {
                  ...rec,
                  unlockedByCode: cur.unlockedByCode || rec.unlockedByCode,
                  sealBroken: cur.sealBroken || rec.sealBroken,
                  seenByVisitor: cur.seenByVisitor || rec.seenByVisitor,
                  viewCount: Math.max(cur.viewCount, rec.viewCount),
                  firstSeenAt:
                    cur.firstSeenAt && rec.firstSeenAt
                      ? Math.min(cur.firstSeenAt, rec.firstSeenAt)
                      : cur.firstSeenAt ?? rec.firstSeenAt,
                  lastSeenAt:
                    cur.lastSeenAt && rec.lastSeenAt
                      ? Math.max(cur.lastSeenAt, rec.lastSeenAt)
                      : cur.lastSeenAt ?? rec.lastSeenAt,
                  unlockedAt:
                    cur.unlockedAt && rec.unlockedAt
                      ? Math.min(cur.unlockedAt, rec.unlockedAt)
                      : cur.unlockedAt ?? rec.unlockedAt,
                }
              : rec;
          }
        }
      };
      const ingestGb = (list?: GuestbookActivityRecord[]) => {
        if (!Array.isArray(list)) return;
        for (const rec of list) {
          if (!rec || typeof rec.noteId !== 'string' || !rec.noteId.trim()) {
            continue;
          }
          const cur = nextGb[rec.noteId];
          if (!cur) {
            nextGb[rec.noteId] = rec;
          } else {
            nextGb[rec.noteId] = {
              noteId: rec.noteId,
              author: rec.author || cur.author,
              seenByVisitor: cur.seenByVisitor || rec.seenByVisitor,
              firstSeenAt:
                cur.firstSeenAt && rec.firstSeenAt
                  ? Math.min(cur.firstSeenAt, rec.firstSeenAt)
                  : cur.firstSeenAt || rec.firstSeenAt,
              lastSeenAt:
                cur.lastSeenAt && rec.lastSeenAt
                  ? Math.max(cur.lastSeenAt, rec.lastSeenAt)
                  : cur.lastSeenAt || rec.lastSeenAt,
              viewCount: Math.max(cur.viewCount, rec.viewCount),
              updatedAt: Math.max(cur.updatedAt, rec.updatedAt),
            };
          }
        }
      };

      if (hasServerAuth) {
        const ov = await adminFetch('/api/admin/overview', sessionToken);
        if (ov.ok) {
          const ovData = (await ov.json()) as {
            checkpointActivity?: CheckpointActivityRecord[];
            guestbookActivity?: GuestbookActivityRecord[];
            guestbookNotes?: GuestbookNote[];
          };
          ingest(ovData.checkpointActivity);
          ingestGb(ovData.guestbookActivity);
          if (Array.isArray(ovData.guestbookNotes)) {
            setGuestbookNotes(ovData.guestbookNotes);
          }
        }
      }
      if (cloudReady) {
        const [cloudList, cloudGbList] = await Promise.all([
          fetchCheckpointActivityAsAdmin(firebaseUser),
          fetchGuestbookActivityAsAdmin(firebaseUser),
        ]);
        ingest(cloudList);
        ingestGb(cloudGbList);
      }
      setCheckpointActivity(next);
      setGuestbookActivity(nextGb);
      if (!silent) {
        soundEngine.playPaperTap();
        showBanner('Visitor unlock, card & guestbook seen activity refreshed.');
      }
    } catch {
      if (!silent) {
        showBanner('Could not refresh visitor activity right now.');
      }
    } finally {
      setActivityRefreshing(false);
    }
  };

  // Automatically sync latest telemetry when opening the Activity or Mailbox tab
  useEffect(() => {
    if (!open || !authenticated) return;
    if (activeTab === 'activity' || activeTab === 'mailbox') {
      void handleRefreshVisitorActivity(true);
    }
  }, [open, authenticated, activeTab]);

  if (!open) return null;

  const clearAdminSession = () => {
    onAuthChange({ authenticated: false, token: null, session: null });
  };

  const handleGoogleSignIn = async (options?: {
    loginHint?: string;
    signOutFirst?: boolean;
  }) => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    setEmailAuthNotice('');
    try {
      const user = await signInHostWithGoogle(options);
      setAuthRefreshTick((t) => t + 1);
      if (!isVerifiedGoogleUser(user)) {
        await signOutFirebaseHost().catch(() => {});
        soundEngine.playLockRattle();
        const msg = `The selected Google account (${user.email || 'unknown'}) is not email-verified. Please choose a verified Gmail ID.`;
        setAuthError(msg);
        showBanner(msg);
        return;
      }
      setPopupFallbackUnlocked(false);
      soundEngine.playUnlockChime();
      showBanner(
        hasServerAuth
          ? `Signed in with ${user.email}!`
          : `Gmail verified (${user.email})! Step 2 is now unlocked below.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked.';
      setAuthError(msg);
      showBanner(msg);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSignOutToEnterNewAccount = async (
    preferredTab: 'google' | 'password' = 'password'
  ) => {
    if (googleBusy || authBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    setEmailAuthNotice('');
    setPasscodeInput('');
    setConfirmPasscode('');
    try {
      await signOutFirebaseHost().catch(() => {});
      if (hasServerAuth) {
        const tok = sessionToken;
        clearAdminSession();
        await adminFetch('/api/admin/logout', tok, { method: 'POST' }).catch(
          () => {}
        );
      }
      setSignInMethodTab(preferredTab);
      setAuthRefreshTick((t) => t + 1);
      soundEngine.playPaperTap();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleEmailPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (googleBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    setEmailAuthNotice('');
    try {
      await signOutFirebaseHost().catch(() => {});
      if (emailAuthMode === 'signup') {
        const { user, verificationSent } = await signUpHostWithEmailPassword(
          emailAuthInput,
          passwordAuthInput
        );
        setAuthRefreshTick((t) => t + 1);
        setPasswordAuthInput('');
        if (user.emailVerified) {
          setPopupFallbackUnlocked(false);
          soundEngine.playUnlockChime();
          showBanner(`Account verified (${user.email})! Step 2 is now unlocked below.`);
        } else {
          soundEngine.playPaperTap();
          setEmailAuthNotice(
            verificationSent
              ? `Account created! Check ${user.email || emailAuthInput} for the verification link, click it, then tap "I Verified My Email".`
              : `Account created for ${user.email || emailAuthInput}. Click "Resend Verification Email" below if you didn't receive a link.`
          );
        }
      } else {
        const user = await signInHostWithEmailPassword(
          emailAuthInput,
          passwordAuthInput
        );
        setAuthRefreshTick((t) => t + 1);
        if (isVerifiedGoogleUser(user)) {
          setPasswordAuthInput('');
          setPopupFallbackUnlocked(false);
          soundEngine.playUnlockChime();
          showBanner(
            hasServerAuth
              ? `Signed in with ${user.email}!`
              : `Email verified (${user.email})! Step 2 is now unlocked below.`
          );
        } else {
          soundEngine.playPaperTap();
          setEmailAuthNotice(
            `Signed in as ${user.email || emailAuthInput}, but this email is not verified yet. Check your inbox (or click Resend Verification Link), then tap "I Verified My Email".`
          );
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Email & password sign-in failed.';
      setAuthError(msg);
      soundEngine.playLockRattle();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    try {
      const refreshed = await refreshCurrentFirebaseUser();
      setAuthRefreshTick((t) => t + 1);
      if (refreshed && isVerifiedGoogleUser(refreshed)) {
        setEmailAuthNotice('');
        setPopupFallbackUnlocked(false);
        soundEngine.playUnlockChime();
        showBanner(
          `Email verified (${refreshed.email})! Step 2 is now unlocked below.`
        );
      } else {
        soundEngine.playLockRattle();
        setAuthError(
          'Email still shows unverified. Open the verification link in your Gmail inbox first, then try again.'
        );
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not refresh verification status.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    try {
      await resendHostVerificationEmail();
      soundEngine.playPaperTap();
      setEmailAuthNotice(
        `Verification link sent again to ${activeFirebaseUser?.email || emailAuthInput}. Check Inbox & Spam.`
      );
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not resend verification email.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    setEmailAuthNotice('');
    try {
      await sendHostPasswordResetEmail(emailAuthInput);
      soundEngine.playPaperTap();
      setEmailAuthNotice(
        `Password reset email sent to ${emailAuthInput.trim()}. Check your inbox (and Spam) to set/reset your password.`
      );
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not send reset email.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    if (googleBusy || authBusy) return;
    setGoogleBusy(true);
    setAuthError('');
    setEmailAuthNotice('');
    setPasscodeInput('');
    setConfirmPasscode('');
    try {
      await signOutFirebaseHost().catch(() => {});
      if (hasServerAuth) {
        const tok = sessionToken;
        clearAdminSession();
        await adminFetch('/api/admin/logout', tok, { method: 'POST' }).catch(
          () => {}
        );
      }
      const nextUser = await signInHostWithGoogle({ signOutFirst: true });
      setAuthRefreshTick((t) => t + 1);
      if (!isVerifiedGoogleUser(nextUser)) {
        await signOutFirebaseHost().catch(() => {});
        soundEngine.playLockRattle();
        setAuthError('Selected Google account email is not verified.');
        return;
      }
      soundEngine.playUnlockChime();
      showBanner(`Switched Gmail ID to ${nextUser.email}. Complete Step 2 below.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not switch Gmail account.';
      setAuthError(msg);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleVerifyServerSession = async () => {
    if (!authenticated || sessionCheckBusy) return;
    setSessionCheckBusy(true);
    try {
      const res = await adminFetch('/api/admin/session', sessionToken);
      if (res.status === 401) {
        soundEngine.playLockRattle();
        clearAdminSession();
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        session?: AdminSessionInfo | null;
      };
      if (!res.ok || !data.authenticated) {
        clearAdminSession();
        return;
      }
      onAuthChange({
        authenticated: true,
        token: sessionToken,
        session: data.session ?? adminSession ?? null,
      });
      soundEngine.playUnlockChime();
      showBanner(
        `Server JWT session verified (${data.session?.sid || 'active'})!`
      );
    } catch {
      showBanner('Could not reach server to verify JWT session.');
    } finally {
      setSessionCheckBusy(false);
    }
  };

  const handleSaveBirthdayAndDay12 = async (
    options?: { resetDateToDefault?: boolean; saveDay12?: boolean }
  ) => {
    if (!authenticated || birthdaySaving) return;
    setBirthdayError('');

    const nextDateIso = options?.resetDateToDefault
      ? null
      : `${bdayDateInput}T${bdayTimeInput || '00:00'}:00`;

    if (
      nextDateIso &&
      Number.isNaN(new Date(nextDateIso).getTime())
    ) {
      setBirthdayError('Please enter a valid calendar date.');
      return;
    }

    const unitLbl = formatCheckpointPrefix(countdownModeInput);

    if (
      options?.saveDay12 &&
      day12Mode === 'code' &&
      !day12CodeInput.trim() &&
      !customizedDays.includes(12)
    ) {
      setBirthdayError(`Enter an unlock code for ${unitLbl} 12 or switch ${unitLbl} 12 to "Open Automatically".`);
      return;
    }

    const parsedQuizOptions = day12QuizOptionsText
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);

    if (options?.saveDay12 && day12Type === 'quiz') {
      if (!day12QuizQuestion.trim()) {
        setBirthdayError(`Enter a riddle or memory question for ${unitLbl} 12.`);
        return;
      }
      if (parsedQuizOptions.length < 2) {
        setBirthdayError(
          'Add at least 2 answer choices separated by | (e.g. Tea | Coffee).'
        );
        return;
      }
    }

    if (
      options?.saveDay12 &&
      day12Type === 'letter' &&
      !day12LetterBody.trim() &&
      !day12Caption.trim()
    ) {
      setBirthdayError(`Write a letter message for ${unitLbl} 12 before saving.`);
      return;
    }

    setBirthdaySaving(true);
    try {
      const safeQuizIdx = Math.min(
        Math.max(0, day12QuizCorrectIdx),
        Math.max(0, parsedQuizOptions.length - 1)
      );

      const day12Payload: MysteryPayload = {
        day: 12,
        type: day12Type,
        label: `${unitLbl} 12`,
        title: day12Title.trim() || `${unitLbl} 12 · The Road Begins`,
        caption:
          day12Caption.trim() ||
          (countdownModeInput === '12-hour'
            ? 'Welcome to the first door on the twelve-hour road.'
            : 'Welcome to the first door on the twelve-day road.'),
        ...(day12MediaUrl.trim() ? { mediaUrl: day12MediaUrl.trim() } : {}),
        ...(day12Type === 'letter'
          ? {
              envelopePrompt:
                day12EnvelopePrompt.trim() || 'Open When the Road Begins',
              letterBody: day12LetterBody.trim() || day12Caption.trim(),
              letterSignoff: day12LetterSignoff.trim() || '— Table No. 27',
            }
          : {}),
        ...(day12Type === 'quiz'
          ? {
              quizQuestion: day12QuizQuestion.trim(),
              quizOptions: parsedQuizOptions,
              quizCorrectIndex: safeQuizIdx,
              ...(day12QuizSuccessNote.trim()
                ? { quizSuccessNote: day12QuizSuccessNote.trim() }
                : {}),
            }
          : {}),
        ...(day12StampLabel.trim() ? { stampLabel: day12StampLabel.trim() } : {}),
        ...(day12ClueFragment.trim()
          ? { clueFragment: day12ClueFragment.trim() }
          : {}),
      };

      let encrypted: EncryptedMystery | undefined;
      if (options?.saveDay12 && day12Mode === 'code' && day12CodeInput.trim()) {
        encrypted = await encryptMystery(day12CodeInput, day12Payload);
      }

      const body: Record<string, unknown> = {
        birthdayDate: nextDateIso,
        countdownMode: countdownModeInput,
        openingPhotoUrl: openingPhotoInput.trim() || null,
      };

      if (options?.saveDay12) {
        body.day12 = {
          mode: day12Mode,
          type: day12Payload.type,
          title: day12Payload.title,
          caption: day12Payload.caption,
          mediaUrl: day12MediaUrl.trim(),
          ...(day12Type === 'letter'
            ? {
                envelopePrompt: day12EnvelopePrompt.trim(),
                letterBody: day12LetterBody.trim(),
                letterSignoff: day12LetterSignoff.trim(),
              }
            : {}),
          ...(day12Type === 'quiz'
            ? {
                quizQuestion: day12QuizQuestion.trim(),
                quizOptions: parsedQuizOptions,
                quizCorrectIndex: safeQuizIdx,
                quizSuccessNote: day12QuizSuccessNote.trim(),
              }
            : {}),
          ...(day12StampLabel.trim() ? { stampLabel: day12StampLabel.trim() } : {}),
          ...(day12ClueFragment.trim()
            ? { clueFragment: day12ClueFragment.trim() }
            : {}),
          ...(encrypted ? { encrypted } : {}),
        };
      }

      let serverBirthdayDate = nextDateIso;
      let serverCountdownMode: CountdownMode = countdownModeInput;
      let serverDay12Public: MysteryPayload | null | undefined =
        options?.saveDay12
          ? day12Mode === 'public'
            ? day12Payload
            : null
          : undefined;
      let serverOpeningPhoto: string | null = openingPhotoInput.trim() || null;
      let serverOverrides: EncryptedMystery[] | undefined = encrypted
        ? [encrypted]
        : undefined;
      let serverCustomizedDays: number[] | undefined;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/birthday-settings', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        const data = (await res.json()) as {
          birthdayDate?: string | null;
          countdownMode?: CountdownMode;
          day12Public?: MysteryPayload | null;
          openingPhotoUrl?: string | null;
          checkpointOverrides?: EncryptedMystery[];
          customizedDays?: number[];
          error?: string;
        };

        if (!res.ok) {
          if (res.status === 401 && hasServerAuth) clearAdminSession();
          if (!cloudReady || res.status !== 401) {
            setBirthdayError(data.error || 'Could not save birthday settings.');
            return;
          }
        } else {
          serverBirthdayDate = data.birthdayDate ?? null;
          if (
            data.countdownMode === '12-hour' ||
            data.countdownMode === '12-day'
          ) {
            serverCountdownMode = DEFAULT_COUNTDOWN_MODE;
          }
          if ('day12Public' in data) {
            serverDay12Public = data.day12Public ?? null;
          }
          if ('openingPhotoUrl' in data) {
            serverOpeningPhoto = data.openingPhotoUrl ?? null;
          }
          if (Array.isArray(data.checkpointOverrides)) {
            serverOverrides = data.checkpointOverrides;
          }
          if (Array.isArray(data.customizedDays)) {
            serverCustomizedDays = data.customizedDays;
          }
        }
      }

      const rememberedDay12Code =
        day12CodeInput.trim() ||
        (day12Mode === 'code' ? hostDrafts[12]?.unlockCode : undefined);

      const nowMs = Date.now();
      const showcaseDraft: HostCheckpointDraft | null = options?.saveDay12
        ? {
            ...day12Payload,
            draftKind: 'day12',
            mode: day12Mode,
            ...(rememberedDay12Code ? { unlockCode: rememberedDay12Code } : {}),
            updatedAt: nowMs,
          }
        : null;
      const checkpointDraft: HostCheckpointDraft | null = options?.saveDay12
        ? {
            ...day12Payload,
            draftKind: 'checkpoint',
            mode: day12Mode,
            ...(rememberedDay12Code ? { unlockCode: rememberedDay12Code } : {}),
            updatedAt: nowMs,
          }
        : null;

      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          birthdayDate: serverBirthdayDate,
          countdownMode: serverCountdownMode,
          openingPhotoUrl: serverOpeningPhoto,
          ...(options?.saveDay12
            ? {
                day12Mode,
                day12Public: day12Mode === 'public' ? day12Payload : null,
              }
            : {}),
        });
        if (options?.saveDay12 && showcaseDraft && checkpointDraft) {
          await Promise.all([
            saveHostCheckpointDraftToFirestore(firebaseUser, showcaseDraft),
            saveHostCheckpointDraftToFirestore(firebaseUser, checkpointDraft),
            ...(encrypted
              ? [saveEncryptedCheckpointToFirestore(firebaseUser, 12, encrypted)]
              : []),
          ]);
        }
      }

      if (options?.saveDay12 && showcaseDraft && checkpointDraft) {
        saveHostDraftBackup({
          birthdayDate: serverBirthdayDate,
          countdownMode: serverCountdownMode,
          openingPhotoUrl: serverOpeningPhoto,
          day12Showcase: showcaseDraft,
          byDay: { 12: checkpointDraft },
        });
        onHostDraftsLoaded?.({
          ...hostDrafts,
          12: checkpointDraft,
        });
      } else {
        saveHostDraftBackup({
          birthdayDate: serverBirthdayDate,
          countdownMode: serverCountdownMode,
          openingPhotoUrl: serverOpeningPhoto,
        });
      }

      soundEngine.playUnlockChime();
      setCountdownModeInput(serverCountdownMode);
      if (serverCustomizedDays) {
        setCustomizedDays(serverCustomizedDays);
      } else if (options?.saveDay12 && day12Mode === 'code') {
        setCustomizedDays((prev) => (prev.includes(12) ? prev : [...prev, 12]));
      }
      setOpeningPhotoInput(serverOpeningPhoto ?? '');
      onPublicStateUpdated({
        birthdayDate: serverBirthdayDate,
        countdownMode: serverCountdownMode,
        ...(serverDay12Public !== undefined ? { day12Public: serverDay12Public } : {}),
        openingPhotoUrl: serverOpeningPhoto,
        ...(serverOverrides ? { checkpointOverrides: serverOverrides } : {}),
        useLiveCountdown: true,
      });

      showBanner(
        options?.resetDateToDefault
          ? 'Restored default birthday date and live countdown.'
          : options?.saveDay12
          ? cloudReady
            ? `Saved birthday date, Polaroid & ${unitLbl} 12 reveal to Cloud DB!`
            : `Saved ${unitLbl} 12 on this device & server — click "Connect Host Gmail" above so it persists permanently across shared links!`
          : cloudReady
          ? 'Saved live birthday settings to Cloud DB!'
          : 'Saved on this device & server — click "Connect Host Gmail" above to sync permanently to Cloud DB!'
      );
    } catch (err) {
      setBirthdayError(
        err instanceof Error
          ? err.message
          : `Failed to save birthday & ${unitLbl} 12 settings.`
      );
    } finally {
      setBirthdaySaving(false);
    }
  };

  const handleToggleMidnightWish = async () => {
    if (!authenticated || midnightWishBusy) return;
    const nextEnabled = !midnightWishLocal;
    setMidnightWishBusy(true);
    try {
      let saved = nextEnabled;
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/midnight-wish', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ enabled: nextEnabled }),
        });
        const data = (await res.json()) as {
          midnightWishEnabled?: boolean;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Could not update Midnight Wish setting.');
            return;
          }
        } else {
          saved = Boolean(data.midnightWishEnabled);
        }
      }
      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          midnightWishEnabled: saved,
        });
      }
      setMidnightWishLocal(saved);
      if (saved) {
        soundEngine.playCelestialChime();
      } else {
        soundEngine.playPaperTap();
      }
      onPublicStateUpdated({ midnightWishEnabled: saved });
      showBanner(
        saved
          ? `Midnight Wish enabled — ${formatCheckpointPrefix(countdownModeInput)} 0 unlocks a single secret sky wish!`
          : 'Midnight Wish disabled.'
      );
    } catch {
      showBanner('Network error while saving Midnight Wish toggle.');
    } finally {
      setMidnightWishBusy(false);
    }
  };

  const handleToggleGuestbookLock = async () => {
    if (!authenticated || guestbookLockBusy) return;
    const nextLocked = !guestbookLockedLocal;
    setGuestbookLockBusy(true);
    try {
      let saved = nextLocked;
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/guestbook-lock', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ locked: nextLocked }),
        });
        const data = (await res.json()) as {
          guestbookLocked?: boolean;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Could not update Guestbook lock status.');
            return;
          }
        } else {
          saved = Boolean(data.guestbookLocked);
        }
      }
      if (cloudReady) {
        await Promise.all([
          savePublicSiteConfigToFirestore(firebaseUser, { guestbookLocked: saved }),
          syncGuestbookLockVisibilityToFirestore(firebaseUser, saved),
        ]);
      }
      setGuestbookLockedLocal(saved);
      if (saved) {
        soundEngine.playLockRattle();
      } else {
        soundEngine.playUnlockChime();
      }
      onPublicStateUpdated({ guestbookLocked: saved });
      showBanner(
        saved
          ? 'Guestbook sealed! Visitors will see the locked notice until you open it.'
          : 'Guestbook unlocked — visitors can now sign cards!'
      );
    } catch {
      showBanner('Network error while updating Guestbook lock.');
    } finally {
      setGuestbookLockBusy(false);
    }
  };

  const handleToggleJournalLock = async () => {
    if (!authenticated || journalLockBusy) return;
    const nextLocked = !journalLockedLocal;
    setJournalLockBusy(true);
    try {
      let saved = nextLocked;
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/journal-lock', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ locked: nextLocked }),
        });
        const data = (await res.json()) as {
          journalLocked?: boolean;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Could not update Constellation Journal lock status.');
            return;
          }
        } else {
          saved = Boolean(data.journalLocked);
        }
      }
      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          journalLocked: saved,
        });
      }
      setJournalLockedLocal(saved);
      if (saved) {
        soundEngine.playLockRattle();
      } else {
        soundEngine.playUnlockChime();
      }
      onPublicStateUpdated({ journalLocked: saved });
      showBanner(
        saved
          ? 'Constellation Journal sealed! Visitors will see the padlock until you unseal it.'
          : 'Constellation Journal unsealed — visitors can now open their star notes!'
      );
    } catch {
      showBanner('Network error while updating Constellation Journal lock.');
    } finally {
      setJournalLockBusy(false);
    }
  };

  const handleToggleMainFilmLock = async () => {
    if (!authenticated || mainFilmLockBusy) return;
    const nextUnlocked = !mainFilmUnlockedLocal;
    setMainFilmLockBusy(true);
    try {
      let saved = nextUnlocked;
      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/main-film-lock', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ unlocked: nextUnlocked }),
        });
        const data = (await res.json()) as {
          mainFilmUnlocked?: boolean;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Could not update Main Film unlock status.');
            return;
          }
        } else {
          saved = Boolean(data.mainFilmUnlocked);
        }
      }
      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          mainFilmUnlocked: saved,
        });
      }
      setMainFilmUnlockedLocal(saved);
      if (saved) {
        soundEngine.playUnlockChime();
      } else {
        soundEngine.playLockRattle();
      }
      onPublicStateUpdated({ mainFilmUnlocked: saved });
      showBanner(
        saved
          ? 'Main Birthday Film unlocked early! Visitors can now step inside the main experience.'
          : 'Main Birthday Film re-locked until the birthday countdown finishes.'
      );
    } catch {
      showBanner('Network error while updating Main Film lock status.');
    } finally {
      setMainFilmLockBusy(false);
    }
  };

  const handleLockVault = async () => {
    soundEngine.playPaperTap();
    const tok = sessionToken;
    clearAdminSession();
    setPasscodeInput('');
    setConfirmPasscode('');
    setDay12CodeInput('');
    setCurrentPasscodeInput('');
    setNewPasscodeInput('');
    setConfirmNewPasscodeInput('');
    await signOutFirebaseHost().catch(() => {});
    try {
      await adminFetch('/api/admin/logout', tok, {
        method: 'POST',
      });
    } catch {
      // Session already cleared locally
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || passcodeRotateBusy) return;
    setPasscodeRotateErr('');

    const nextTrimmed = newPasscodeInput.trim();
    if (nextTrimmed.length < 8 || nextTrimmed.length > 128) {
      setPasscodeRotateErr('New passcode must be between 8 and 128 characters.');
      return;
    }
    if (
      !/[a-zA-Z]/.test(nextTrimmed) ||
      !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(nextTrimmed)
    ) {
      setPasscodeRotateErr(
        'Include both letters and at least one number or symbol.'
      );
      return;
    }
    if (nextTrimmed !== confirmNewPasscodeInput.trim()) {
      setPasscodeRotateErr('New passcodes do not match.');
      return;
    }

    setPasscodeRotateBusy(true);
    try {
      const res = await adminFetch('/api/admin/change-passcode', sessionToken, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPasscode: currentPasscodeInput,
          newPasscode: nextTrimmed,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        session?: AdminSessionInfo | null;
        error?: string;
      };
      if (!res.ok || !data.token) {
        if (res.status === 401 && data.error === 'Host authentication required.') {
          clearAdminSession();
        }
        setPasscodeRotateErr(data.error || 'Could not update host passcode.');
        return;
      }
      soundEngine.playUnlockChime();
      setCurrentPasscodeInput('');
      setNewPasscodeInput('');
      setConfirmNewPasscodeInput('');
      onAuthChange({
        authenticated: true,
        token: data.token,
        session: data.session ?? null,
      });
      showBanner('Host passcode updated and all earlier sessions revoked.');
    } catch {
      setPasscodeRotateErr('Network error while updating host passcode.');
    } finally {
      setPasscodeRotateBusy(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    const trimmed = passcodeInput.trim();
    if (trimmed.length < 8 || trimmed.length > 128) {
      setAuthError('Choose a passcode between 8 and 128 characters.');
      return;
    }
    if (
      !/[a-zA-Z]/.test(trimmed) ||
      !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(trimmed)
    ) {
      setAuthError(
        'Include both letters and at least one number or symbol.'
      );
      return;
    }
    if (trimmed !== confirmPasscode.trim()) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    try {
      const tokenUser = auth.currentUser ?? firebaseUser;
      const firebaseIdToken =
        tokenUser && isVerifiedGoogleUser(tokenUser)
          ? await tokenUser.getIdToken(true).catch(() => null)
          : null;
      const res = await adminFetch('/api/admin/claim', null, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: trimmed,
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        session?: AdminSessionInfo | null;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Could not claim host vault.');
        return;
      }
      soundEngine.playUnlockChime();
      setPasscodeInput('');
      setConfirmPasscode('');
      setNeedsSetup(false);
      onAuthChange({
        authenticated: true,
        token: data.token,
        session: data.session ?? null,
      });
    } catch {
      setAuthError('Network error while setting up host passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy || !passcodeInput.trim()) return;
    setAuthBusy(true);
    setAuthError('');
    try {
      const tokenUser = auth.currentUser ?? firebaseUser;
      const firebaseIdToken =
        tokenUser && isVerifiedGoogleUser(tokenUser)
          ? await tokenUser.getIdToken(true).catch(() => null)
          : null;
      const res = await adminFetch('/api/admin/login', null, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: passcodeInput,
          ...(firebaseIdToken ? { firebaseIdToken } : {}),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        session?: AdminSessionInfo | null;
        error?: string;
      };
      if (!res.ok || !data.token) {
        soundEngine.playLockRattle();
        setAuthError(data.error || 'Incorrect host passcode.');
        return;
      }
      soundEngine.playUnlockChime();
      setPasscodeInput('');
      onAuthChange({
        authenticated: true,
        token: data.token,
        session: data.session ?? null,
      });
    } catch {
      setAuthError('Network error while verifying passcode.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetCheckpoints = async (mode: 'progress' | 'all') => {
    if (!authenticated || resetBusy) return;
    setResetBusy(true);
    try {
      let nextResetVersion = Math.max(1, Date.now());
      let nextCustomDays = customizedDays;
      let nextOverrides: EncryptedMystery[] | undefined;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/reset-checkpoints', sessionToken, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ mode }),
        });
        const data = (await res.json()) as {
          resetVersion?: number;
          customizedDays?: number[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Reset failed.');
            return;
          }
        } else {
          if (typeof data.resetVersion === 'number') {
            nextResetVersion = data.resetVersion;
          }
          if (Array.isArray(data.customizedDays)) {
            nextCustomDays = data.customizedDays;
          }
          const pubRes = await fetch('/api/public-state');
          if (pubRes.ok) {
            const pubData = (await pubRes.json()) as {
              checkpointOverrides?: EncryptedMystery[];
              resetVersion?: number;
            };
            if (Array.isArray(pubData.checkpointOverrides)) {
              nextOverrides = pubData.checkpointOverrides;
            }
          }
        }
      }

      if (cloudReady) {
        await resetCheckpointsInFirestore(firebaseUser, mode, nextResetVersion);
      }

      if (mode === 'all') {
        clearHostDraftBackup();
        nextCustomDays = [];
        nextOverrides = [];
        onHostDraftsLoaded?.({});
        setDay12CodeInput('');
      }

      soundEngine.playPaperTap();
      setConfirmFullReset(false);
      setCustomizedDays(nextCustomDays);
      setCheckpointActivity({});

      onPublicStateUpdated({
        ...(nextOverrides !== undefined ? { checkpointOverrides: nextOverrides } : {}),
        ...(mode === 'all' ? { day12Public: null } : {}),
        resetVersion: nextResetVersion,
        clearLocalProgress: true,
      });

      showBanner(
        mode === 'all'
          ? 'Checkpoints reset to 0/12 and all custom codes cleared.'
          : 'All checkpoint progress reset to 0 / 12!'
      );
    } catch {
      showBanner('Network error while resetting checkpoints.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetSingleCard = async (day: number, mode: 'progress' | 'all') => {
    if (!authenticated || singleCardResetBusy) return;
    if (!Number.isInteger(day) || day < 1 || day > 12) return;
    setSingleCardResetBusy(true);
    try {
      let nextCardResetVersions: Record<string, number> | undefined;
      let nextCustomDays = customizedDays;
      let nextOverrides: EncryptedMystery[] | undefined;
      const resetTs = Date.now();

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(`/api/admin/reset-card/${day}`, sessionToken, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode }),
        });
        const data = (await res.json()) as {
          customizedDays?: number[];
          cardResetVersions?: Record<string, number>;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || `Could not reset ${formatCheckpointPrefix(countdownModeInput)} ${day}.`);
            return;
          }
        } else {
          if (Array.isArray(data.customizedDays)) {
            nextCustomDays = data.customizedDays;
          }
          if (data.cardResetVersions) {
            nextCardResetVersions = data.cardResetVersions;
          }
          const pubRes = await fetch('/api/public-state');
          if (pubRes.ok) {
            const pubData = (await pubRes.json()) as {
              checkpointOverrides?: EncryptedMystery[];
            };
            if (Array.isArray(pubData.checkpointOverrides)) {
              nextOverrides = pubData.checkpointOverrides;
            }
          }
        }
      }

      if (cloudReady) {
        const updatedVersions = await resetSingleCardInFirestore(
          firebaseUser,
          day,
          mode,
          resetTs
        );
        nextCardResetVersions = {
          ...(nextCardResetVersions ?? {}),
          ...updatedVersions,
        };
      }

      if (mode === 'all') {
        removeHostDraftBackupDay(day);
        const nextDrafts = { ...hostDrafts };
        delete nextDrafts[day];
        onHostDraftsLoaded?.(nextDrafts);
        nextCustomDays = nextCustomDays.filter((d) => d !== day);
        if (day === 12) {
          setDay12CodeInput('');
        }
      }

      soundEngine.playPaperTap();
      setConfirmSingleCardErase(false);
      setCustomizedDays(nextCustomDays);
      setCheckpointActivity((prev) => {
        const next = { ...prev };
        delete next[day];
        return next;
      });

      onPublicStateUpdated({
        ...(nextOverrides !== undefined ? { checkpointOverrides: nextOverrides } : {}),
        ...(day === 12 && mode === 'all' ? { day12Public: null } : {}),
        cardResetVersions: nextCardResetVersions ?? { [String(day)]: resetTs },
        clearedCardDay: { day, mode },
      });

      showBanner(
        mode === 'all'
          ? `${formatCheckpointPrefix(countdownModeInput)} ${day} was completely erased (content, code & unlock cleared).`
          : `${formatCheckpointPrefix(countdownModeInput)} ${day} was re-locked so you can test entering its code again (saved content & code kept).`
      );
    } catch {
      showBanner(`Network error while resetting ${formatCheckpointPrefix(countdownModeInput)} ${day}.`);
    } finally {
      setSingleCardResetBusy(false);
    }
  };

  const handlePublishSticker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || stickerBusy) return;
    if (!stickerPreviewUrl) {
      setStickerError('Choose a PNG image file first.');
      return;
    }

    setStickerBusy(true);
    setStickerError('');
    const label = stickerLabel.trim() || 'PNG Sticker';
    const fallbackSticker: CustomPngSticker = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      dataUrl: stickerPreviewUrl,
      style: stickerStyle,
      createdAt: Date.now(),
    };

    try {
      let nextStickers: CustomPngSticker[] | null = null;
      let stickerToCloud: CustomPngSticker = fallbackSticker;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/stickers', sessionToken, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            label,
            dataUrl: stickerPreviewUrl,
            style: stickerStyle,
          }),
        });
        const data = (await res.json()) as {
          customStickers?: CustomPngSticker[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            setStickerError(data.error || 'Could not publish sticker.');
            return;
          }
        } else if (Array.isArray(data.customStickers)) {
          nextStickers = data.customStickers;
          if (data.customStickers[0]) {
            stickerToCloud = data.customStickers[0];
          }
        }
      }

      if (cloudReady) {
        await saveStickerToFirestore(firebaseUser, stickerToCloud);
        if (!nextStickers) {
          nextStickers = [stickerToCloud, ...customStickers];
        }
      }

      soundEngine.playUnlockChime();
      if (nextStickers) {
        onPublicStateUpdated({ customStickers: nextStickers });
      }
      setRawFile(null);
      setStickerPreviewUrl('');
      setStickerLabel('');
      showBanner('Sticker published to Law Locker & Memory Timeline!');
    } catch {
      setStickerError('Network error while uploading sticker.');
    } finally {
      setStickerBusy(false);
    }
  };

  const handleDeleteSticker = async (id: string) => {
    if (!authenticated) return;
    try {
      let nextStickers: CustomPngSticker[] | null = null;

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/stickers/${encodeURIComponent(id)}`,
          sessionToken,
          {
            method: 'DELETE',
          }
        );
        const data = (await res.json()) as {
          customStickers?: CustomPngSticker[];
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            showBanner(data.error || 'Could not remove sticker.');
            return;
          }
        } else if (Array.isArray(data.customStickers)) {
          nextStickers = data.customStickers;
        }
      }

      if (cloudReady) {
        await deleteStickerFromFirestore(firebaseUser, id);
        if (!nextStickers) {
          nextStickers = customStickers.filter((s) => s.id !== id);
        }
      }

      soundEngine.playPaperTap();
      if (nextStickers) {
        onPublicStateUpdated({ customStickers: nextStickers });
      }
    } catch {
      showBanner('Network error while deleting sticker.');
    }
  };

  const handleSaveDeskPreset = async (
    presetId: Exclude<DeskBackgroundConfig['presetId'], 'custom'>
  ) => {
    if (!authenticated || deskBusy) return;
    setDeskBusy(true);
    setDeskError('');
    try {
      const preset = DESK_PRESETS.find((p) => p.id === presetId);
      let nextDesk: DeskBackgroundConfig | null =
        presetId === 'classic'
          ? null
          : {
              presetId,
              label: preset?.name || presetId,
              baseColor: preset?.lightColor || '#e4e2dd',
              updatedAt: Date.now(),
            };

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/desk-background', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            presetId,
            label: preset?.name || presetId,
            baseColor: preset?.lightColor || '#e4e2dd',
          }),
        });
        const data = (await res.json()) as {
          deskBackground?: DeskBackgroundConfig | null;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            setDeskError(data.error || 'Could not update desk texture.');
            return;
          }
        } else {
          nextDesk = data.deskBackground ?? null;
        }
      }

      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          deskBackground: nextDesk,
        });
      }

      soundEngine.playUnlockChime();
      onPublicStateUpdated({ deskBackground: nextDesk });
      showBanner(
        presetId === 'classic'
          ? 'Restored Classic Paper Desk (--desk).'
          : `Updated --desk across app to ${preset?.name || presetId}!`
      );
    } catch {
      setDeskError('Network error while updating desk background.');
    } finally {
      setDeskBusy(false);
    }
  };

  const handleDeskTextureFile = async (file: File | null) => {
    if (!file) return;
    setDeskError('');
    try {
      const url = await fileToDeskTextureDataUrl(file);
      setDeskCustomDataUrl(url);
      if (!deskCustomLabel.trim()) {
        setDeskCustomLabel(file.name.replace(/\.[^/.]+$/, '').slice(0, 28));
      }
    } catch (err) {
      setDeskError(
        err instanceof Error ? err.message : 'Could not load texture image.'
      );
    }
  };

  const handleSaveCustomDeskTexture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || deskBusy) return;
    if (!deskCustomDataUrl) {
      setDeskError('Choose a texture or pattern image first.');
      return;
    }

    setDeskBusy(true);
    setDeskError('');
    try {
      let nextDesk: DeskBackgroundConfig | null = {
        presetId: 'custom',
        label: deskCustomLabel.trim() || 'Custom Desk Texture',
        baseColor: deskBaseColor,
        tileDataUrl: deskCustomDataUrl,
        cssSize: deskTileSize,
        updatedAt: Date.now(),
      };

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/desk-background', sessionToken, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            presetId: 'custom',
            label: deskCustomLabel.trim() || 'Custom Desk Texture',
            baseColor: deskBaseColor,
            tileDataUrl: deskCustomDataUrl,
            cssSize: deskTileSize,
          }),
        });
        const data = (await res.json()) as {
          deskBackground?: DeskBackgroundConfig | null;
          error?: string;
        };
        if (!res.ok) {
          if (res.status === 401 && !cloudReady) clearAdminSession();
          if (!cloudReady) {
            setDeskError(data.error || 'Could not upload custom desk texture.');
            return;
          }
        } else {
          nextDesk = data.deskBackground ?? nextDesk;
        }
      }

      if (cloudReady) {
        await savePublicSiteConfigToFirestore(firebaseUser, {
          deskBackground: nextDesk,
        });
      }

      soundEngine.playUnlockChime();
      onPublicStateUpdated({ deskBackground: nextDesk });
      showBanner('Custom desk texture applied dynamically to --desk!');
    } catch {
      setDeskError('Network error while saving desk texture.');
    } finally {
      setDeskBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Private Host Admin Panel"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playPaperTap();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-[#0a0a0a]/80 flex items-center justify-center p-4 overflow-y-auto anim-modal-bg"
    >
      <div
        className={`paper-card-strong w-full ${
          authenticated && !statusLoading ? 'max-w-6xl' : 'max-w-2xl'
        } bg-[#fffefa] border-[3px] border-[#0a0a0a] p-4 sm:p-6 text-[#0a0a0a] text-left relative max-h-[92vh] overflow-y-auto`}
      >
        <i className="paper-tape" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-[#0a0a0a]/30 pb-3 mb-4">
          <div className="flex items-center gap-3">
            <MoltenWaxSeal text="27" size="sm" variant="crimson" pouring />
            <div>
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
                Private Host Vault · Access Restricted
              </span>
              <h2 className="font-hand font-bold text-3xl sm:text-4xl leading-none mt-0.5">
                Host Admin Panel
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {authenticated && (
              <button
                type="button"
                onClick={handleLockVault}
                className="bg-[#f5f5f5] border-2 border-[#0a0a0a] text-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer min-h-[36px]"
              >
                Lock Vault
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                onClose();
              }}
              aria-label="Close Admin Panel"
              className="bg-[#0a0a0a] text-white font-type text-xs uppercase px-3 py-1.5 border-0 cursor-pointer min-h-[36px]"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Auth Gate OR Authenticated Admin Workspace */}
        {statusLoading ? (
          <p className="font-type text-xs text-[#525252] py-8 text-center">
            Verifying Host session &amp; Cloud Database...
          </p>
        ) : !authenticated ? (
          <div className="max-w-md mx-auto py-4 space-y-4">
            {/* Step Progress Badges */}
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`border-2 border-[#0a0a0a] px-3 py-2 font-type text-[10px] font-bold uppercase tracking-wider ${
                  gmailVerified
                    ? 'bg-[#dcfce7] text-[#166534]'
                    : 'bg-[#0a0a0a] text-[#facc15]'
                }`}
              >
                {gmailVerified ? '✓ 1 · Gmail Verified' : '1 · Verify Gmail ID'}
              </div>
              <div
                className={`border-2 border-[#0a0a0a] px-3 py-2 font-type text-[10px] font-bold uppercase tracking-wider ${
                  gmailVerified || popupFallbackUnlocked
                    ? 'bg-[#facc15] text-[#0a0a0a]'
                    : 'bg-[#e5e5e5] text-[#737373]'
                }`}
              >
                {gmailVerified || popupFallbackUnlocked
                  ? needsSetup
                    ? '2 · Create Host Code'
                    : '2 · Enter Host Code'
                  : '2 · Locked Until Step 1'}
              </div>
            </div>

            {/* Step 1: Verify Any Gmail ID via Google Sign-In OR Gmail ID & Password */}
            {unverifiedSignedInEmail ? (
              <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[3px_3px_0_#facc15]">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15] block">
                  Step 1 · Verify Your Email Inbox
                </span>
                <p className="font-hand font-bold text-2xl leading-snug m-0">
                  Confirm {unverifiedSignedInEmail}
                </p>
                <p className="font-type text-[11px] text-white/80 m-0">
                  {emailAuthNotice ||
                    `Open the verification email sent to ${unverifiedSignedInEmail}, tap the link inside, and then check verification below.`}
                </p>
                {authError && !popupFallbackUnlocked && (
                  <p className="font-type text-xs font-bold text-[#fca5a5] m-0">
                    {authError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleRefreshVerificationStatus}
                  className="w-full bg-[#facc15] hover:bg-[#fde047] disabled:opacity-70 text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[44px]"
                >
                  {googleBusy ? 'Checking Status...' : 'I Verified My Email — Check Now →'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={googleBusy}
                    onClick={handleResendVerificationEmail}
                    className="bg-transparent hover:bg-white/10 text-white border border-white/40 font-type text-[10.5px] font-bold uppercase tracking-wider py-2 px-2 cursor-pointer min-h-[40px]"
                  >
                    Resend Link
                  </button>
                  <button
                    type="button"
                    disabled={googleBusy}
                    onClick={() => handleSignOutToEnterNewAccount('password')}
                    className="bg-transparent hover:bg-white/10 text-white/85 border border-white/40 font-type text-[10.5px] font-bold uppercase tracking-wider py-2 px-2 cursor-pointer min-h-[40px]"
                  >
                    Use Another ID
                  </button>
                </div>
                {!popupFallbackUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setPopupFallbackUnlocked(true);
                      setAuthError('');
                    }}
                    className="w-full text-center font-type text-[10px] uppercase tracking-wider text-white/65 hover:text-[#facc15] underline bg-transparent border-0 cursor-pointer pt-1"
                  >
                    Want to unlock Step 2 with Host Code directly?
                  </button>
                )}
              </div>
            ) : !gmailVerified ? (
              <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[3px_3px_0_#facc15]">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15] block">
                  Step 1 · Sign In With Gmail
                </span>
                <p className="font-hand font-bold text-2xl leading-snug m-0">
                  Choose a browser Gmail or enter an ID &amp; password
                </p>

                {/* Two crisp login method tabs */}
                <div className="grid grid-cols-2 border border-white/30 bg-white/5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setSignInMethodTab('google');
                      setAuthError('');
                      setEmailAuthNotice('');
                    }}
                    className={`font-type text-[10.5px] font-bold uppercase tracking-wider py-2 px-2 cursor-pointer border-0 transition-colors min-h-[40px] ${
                      signInMethodTab === 'google'
                        ? 'bg-[#facc15] text-[#0a0a0a]'
                        : 'bg-transparent text-white/80 hover:text-white'
                    }`}
                  >
                    Google Sign-In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setSignInMethodTab('password');
                      setAuthError('');
                      setEmailAuthNotice('');
                    }}
                    className={`font-type text-[10.5px] font-bold uppercase tracking-wider py-2 px-2 cursor-pointer border-0 transition-colors min-h-[40px] ${
                      signInMethodTab === 'password'
                        ? 'bg-[#facc15] text-[#0a0a0a]'
                        : 'bg-transparent text-white/80 hover:text-white'
                    }`}
                  >
                    Gmail ID &amp; Password
                  </button>
                </div>

                {authError && !popupFallbackUnlocked && (
                  <p className="font-type text-xs font-bold text-[#fca5a5] m-0">
                    {authError}
                  </p>
                )}
                {emailAuthNotice && (
                  <p className="font-type text-xs font-bold text-[#bbf7d0] m-0">
                    {emailAuthNotice}
                  </p>
                )}

                {signInMethodTab === 'google' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={googleBusy}
                      onClick={() => handleGoogleSignIn()}
                      className="w-full bg-[#facc15] hover:bg-[#fde047] disabled:opacity-70 text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[44px]"
                    >
                      {googleBusy
                        ? 'Opening Google Account Chooser...'
                        : 'Continue with Browser Gmail →'}
                    </button>

                    <div className="border-t border-white/20 pt-3 space-y-2">
                      <label className="block font-type text-[10px] font-bold uppercase tracking-wider text-white/80">
                        Gmail NOT logged into this browser yet?
                        <input
                          type="email"
                          value={googleHintInput}
                          onChange={(e) => setGoogleHintInput(e.target.value)}
                          placeholder="other-gmail@gmail.com (optional)"
                          autoComplete="off"
                          className="mt-1.5 w-full bg-[#fffefa] text-[#0a0a0a] border-2 border-[#facc15]/60 px-3 py-2 font-type text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={googleBusy}
                        onClick={() =>
                          handleGoogleSignIn({
                            loginHint: googleHintInput.trim() || undefined,
                            signOutFirst: true,
                          })
                        }
                        className="w-full bg-white hover:bg-[#fefce8] disabled:opacity-70 text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider py-2.5 px-3 cursor-pointer min-h-[44px]"
                      >
                        {googleBusy
                          ? 'Opening Google Sign-In...'
                          : googleHintInput.trim()
                          ? `Sign In as ${googleHintInput.trim()} →`
                          : 'Sign In with Another Gmail (ID & Password) →'}
                      </button>
                      <p className="font-type text-[10px] text-white/65 m-0 leading-relaxed">
                        {googleHintInput.trim()
                          ? 'Google will prompt directly for that Gmail ID and its password.'
                          : 'In Google’s popup, choose "Use another account" at the bottom to type any Gmail ID and password.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleEmailPasswordSubmit} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-type">
                      <div className="flex border border-white/30">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setEmailAuthMode('signin');
                            setAuthError('');
                            setEmailAuthNotice('');
                          }}
                          className={`px-2.5 py-1 uppercase font-bold cursor-pointer border-0 ${
                            emailAuthMode === 'signin'
                              ? 'bg-white text-[#0a0a0a]'
                              : 'bg-transparent text-white/75'
                          }`}
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setEmailAuthMode('signup');
                            setAuthError('');
                            setEmailAuthNotice('');
                          }}
                          className={`px-2.5 py-1 uppercase font-bold cursor-pointer border-0 ${
                            emailAuthMode === 'signup'
                              ? 'bg-white text-[#0a0a0a]'
                              : 'bg-transparent text-white/75'
                          }`}
                        >
                          Create Account
                        </button>
                      </div>
                      {emailAuthMode === 'signin' && (
                        <button
                          type="button"
                          disabled={googleBusy}
                          onClick={handleSendPasswordReset}
                          className="underline text-[#facc15] hover:text-[#fde047] bg-transparent border-0 p-0 cursor-pointer font-type text-[10px] uppercase tracking-wider"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>

                    <label className="block font-type text-[10px] font-bold uppercase tracking-wider text-white/85">
                      Gmail / Email ID
                      <input
                        type="email"
                        value={emailAuthInput}
                        onChange={(e) => setEmailAuthInput(e.target.value)}
                        placeholder="you@gmail.com"
                        autoComplete="email"
                        required
                        className="mt-1 w-full bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3 py-2 font-type text-xs"
                      />
                    </label>

                    <label className="block font-type text-[10px] font-bold uppercase tracking-wider text-white/85">
                      Password
                      <div className="mt-1 flex items-stretch gap-1">
                        <input
                          type={showEmailPassword ? 'text' : 'password'}
                          value={passwordAuthInput}
                          onChange={(e) => setPasswordAuthInput(e.target.value)}
                          placeholder={
                            emailAuthMode === 'signup'
                              ? 'Create password (6+ chars)'
                              : 'Enter password'
                          }
                          autoComplete={
                            emailAuthMode === 'signup'
                              ? 'new-password'
                              : 'current-password'
                          }
                          minLength={emailAuthMode === 'signup' ? 6 : 1}
                          required
                          className="flex-1 min-w-0 bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3 py-2 font-type text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEmailPassword((v) => !v)}
                          aria-label={showEmailPassword ? 'Hide password' : 'Show password'}
                          className="bg-white/15 hover:bg-white/25 text-white border border-white/30 px-2.5 flex items-center justify-center cursor-pointer"
                        >
                          {showEmailPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </label>

                    <button
                      type="submit"
                      disabled={googleBusy}
                      className="w-full bg-[#facc15] hover:bg-[#fde047] disabled:opacity-70 text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[44px]"
                    >
                      {googleBusy
                        ? emailAuthMode === 'signup'
                          ? 'Creating Account...'
                          : 'Signing In...'
                        : emailAuthMode === 'signup'
                        ? 'Create Account & Verify Gmail →'
                        : 'Sign In with Gmail ID & Password →'}
                    </button>
                    <p className="font-type text-[10px] text-white/65 m-0 leading-relaxed">
                      Works for any Gmail ID not logged into this browser. First time using a password here? Choose &ldquo;Create Account&rdquo; above and confirm the link sent to your inbox.
                    </p>
                  </form>
                )}

                {!popupFallbackUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setPopupFallbackUnlocked(true);
                      setAuthError('');
                    }}
                    className="w-full text-center font-type text-[10px] uppercase tracking-wider text-white/65 hover:text-[#facc15] underline bg-transparent border-0 cursor-pointer pt-1"
                  >
                    Browser blocked the Gmail popup? Unlock Step 2 with Host Code
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-[#dcfce7] border-2 border-[#0a0a0a] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 font-type text-[11px] text-[#0a0a0a]">
                  <span className="block text-[9px] font-bold uppercase tracking-widest text-[#166534]">
                    ✓ Step 1 Verified · {cloudReady ? 'Primary Cloud Host' : 'Verified Gmail ID'}
                  </span>
                  <strong className="truncate block">
                    {activeFirebaseUser?.email}
                  </strong>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={googleBusy || authBusy}
                    onClick={handleSwitchGoogleAccount}
                    className="bg-white hover:bg-[#fefce8] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                  >
                    {googleBusy ? 'Switching...' : 'Switch Google'}
                  </button>
                  <button
                    type="button"
                    disabled={googleBusy || authBusy}
                    onClick={() => handleSignOutToEnterNewAccount('password')}
                    className="bg-[#0a0a0a] hover:bg-[#262626] text-white border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 cursor-pointer"
                  >
                    New ID / Password
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Unlocked ONLY after Step 1 Gmail ID verification (or popup-blocked fallback) */}
            {!gmailVerified && !popupFallbackUnlocked ? (
              <div className="bg-[#f5f3ed] border-2 border-dashed border-[#0a0a0a]/40 p-4 text-left opacity-80">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#525252] block">
                  Step 2 · Host Code Vault (Waiting for Step 1)
                </span>
                <p className="font-hand font-bold text-xl text-[#525252] mt-1 mb-0">
                  Verify your Gmail ID in Step 1 above first — your Host Code password field will open here right after.
                </p>
              </div>
            ) : needsSetup ? (
              <form onSubmit={handleClaimAdmin} className="space-y-3 bg-white border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#0a0a0a]">
                <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
                  <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626] block">
                    Step 2 · Create Your Host Code
                  </span>
                  <p className="font-hand font-bold text-xl leading-snug mt-1">
                    Set a private host password (8+ chars, letters + numbers/symbols) to unlock the Admin Panel.
                  </p>
                </div>

                <label className="block font-type text-xs font-bold uppercase tracking-wider">
                  Create Host Code
                  <input
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-3 py-2 font-type text-sm"
                  />
                </label>

                <label className="block font-type text-xs font-bold uppercase tracking-wider">
                  Confirm Host Code
                  <input
                    type="password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-3 py-2 font-type text-sm"
                  />
                </label>

                {authError && (
                  <p className="font-type text-xs font-bold text-[#dc2626]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-3 cursor-pointer min-h-[44px]"
                >
                  {authBusy ? 'Sealing vault...' : 'Save Code & Enter Admin Panel →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-3 bg-white border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#0a0a0a]">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#b45309] block">
                  Step 2 · Enter Host Code
                </span>
                <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a] m-0">
                  {gmailVerified
                    ? `Gmail verified (${activeFirebaseUser?.email})! Enter your private Host Code to unlock:`
                    : 'Enter your private Host Code to unlock the Admin Panel:'}
                </p>
                {usingEnvPasscode && (
                  <span className="inline-block font-type text-[10px] uppercase tracking-wider text-[#525252]">
                    Verified against server ADMIN_PASSCODE secret
                  </span>
                )}
                <label className="block font-type text-xs font-bold uppercase tracking-wider">
                  Host Code
                  <input
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    autoComplete="current-password"
                    required
                    className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-3 py-2.5 font-type text-sm"
                  />
                </label>

                {authError && (
                  <p className="font-type text-xs font-bold text-[#dc2626]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-3 cursor-pointer min-h-[44px]"
                >
                  {authBusy ? 'Verifying...' : 'Verify Host Code & Open Admin Panel →'}
                </button>
              </form>
            )}
          </div>
        ) : (() => {
          const unitLblNav = formatCheckpointPrefix(countdownModeInput);
          const seenCountNav = Array.from({ length: 12 }, (_, idx) => idx + 1).filter(
            (d) => checkpointActivity[d]?.seenByVisitor
          ).length;

          const navigateToSection = (
            tab: AdminTab,
            category?: InsideMediaCategory | 'all'
          ) => {
            soundEngine.playPaperTap();
            setActiveTab(tab);
            if (tab === 'inside') {
              const nextCat = category ?? 'all';
              setInsideCategoryFilter(nextCat);
              setInsideCategorySeq((s) => s + 1);
            }
          };

          const mainFilmSections: Array<{
            id: InsideMediaCategory;
            label: string;
            scene: string;
          }> = [
            { id: 'hero_clips', label: 'Hero, Opening & Finale', scene: 'Curtain Up · Clips · Cake' },
            { id: 'cafe_menu', label: 'Café Menu & Playlist', scene: 'Chapter I · Scene 04' },
            { id: 'photo_table', label: 'Photo Table Cards', scene: 'Chapter II · Scene 05' },
            { id: 'timeline', label: 'Memory Timeline', scene: 'Chapter III · Scrapbook' },
            { id: 'qa_notes', label: 'Q&A, Butterflies & Hints', scene: 'Chapter IV · Scene 06' },
            { id: 'carousel', label: '35mm Wall & Album', scene: 'Chapter V · Contact Sheet' },
            { id: 'magazine', label: 'Magazine & Open Book', scene: 'Chapter V · Print Issue' },
            { id: 'chambers', label: 'Law Library & Lockers', scene: 'Chapters III & VI' },
            { id: 'legal_fir', label: 'F.I.R. Docket & Grievances', scene: 'Chapter VI · Court' },
            { id: 'foodie', label: 'Foodie Favorites', scene: 'Chapter VII · Scene 07' },
          ];

          const pageMetaMap: Record<
            AdminTab,
            { page: string; section: string; target?: 'landing' | 'film' }
          > = {
            birthday: {
              page: 'Landing Page · Countdown Desk',
              section: 'Hero, Countdown, Door 12, Locks & Arrival Sky',
              target: 'landing',
            },
            checkpoints: {
              page: 'Landing Page · Countdown Desk',
              section: `12-${countdownModeInput === '12-hour' ? 'Hour' : 'Day'} Road & Day 0 Final Vault`,
              target: 'landing',
            },
            preview: {
              page: 'Landing Page · Countdown Desk',
              section: 'Live Visitor Card Simulator',
              target: 'landing',
            },
            mailbox: {
              page: 'Landing Page · Countdown Desk',
              section: 'Chapter III · Guestbook & Vintage Mailbox',
              target: 'landing',
            },
            desk: {
              page: 'Landing Page · Countdown Desk',
              section: 'Desk Surface Texture & Starry Sky Nebula',
              target: 'landing',
            },
            inkwell: {
              page: 'Landing Page · Countdown Desk',
              section: 'Virtual Inkwell (--custom-ink-color)',
              target: 'landing',
            },
            inside: {
              page: 'Main Page · Birthday Film ("Inside")',
              section:
                insideCategoryFilter !== 'all'
                  ? INSIDE_MEDIA_CATEGORY_LABELS[insideCategoryFilter].label
                  : 'Access Gate, Section Visibility & All Chapters',
              target: 'film',
            },
            stickers: {
              page: 'Main Page · Birthday Film ("Inside")',
              section: 'PNG Sticker Kit (Memory Timeline & Law Locker)',
              target: 'film',
            },
            media: {
              page: 'Shared Studio & Security',
              section: 'Global Media Library',
            },
            activity: {
              page: 'Shared Studio & Security',
              section: 'Visitor Read Receipts & Activity Ledger',
            },
            share: {
              page: 'Shared Studio & Security',
              section: 'Visitor Link & Printable QR Invite Card',
            },
            reset: {
              page: 'Shared Studio & Security',
              section: 'Host Passcode, Sessions & Checkpoint Resets',
            },
          };

          const activeLocation = pageMetaMap[activeTab];

          return (
          <div className="space-y-4">
            {/* Compact Top Status & Quick Launch Bar */}
            <div className="border-2 border-[#0a0a0a] bg-[#0a0a0a] text-[#fffefa] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-[3px_3px_0_#facc15]">
              <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-type text-[11px]">
                <span className="text-[#facc15] font-bold uppercase tracking-wider whitespace-nowrap">
                  {cloudReady
                    ? `✓ Cloud + Server (${activeFirebaseUser?.email})`
                    : gmailVerified
                    ? `✓ Gmail (${activeFirebaseUser?.email})`
                    : '✓ Server Host Vault'}
                </span>
                <span className="text-white/40 hidden sm:inline">·</span>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() =>
                    gmailVerified
                      ? handleSwitchGoogleAccount()
                      : handleGoogleSignIn()
                  }
                  className="underline text-white/80 hover:text-[#facc15] bg-transparent border-0 p-0 cursor-pointer font-type text-[10.5px] uppercase tracking-wider whitespace-nowrap"
                >
                  {googleBusy
                    ? 'Connecting...'
                    : gmailVerified
                    ? 'Switch Gmail'
                    : 'Connect Gmail'}
                </button>
                <span className="text-white/40">·</span>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => handleSignOutToEnterNewAccount('password')}
                  className="underline text-white/75 hover:text-[#facc15] bg-transparent border-0 p-0 cursor-pointer font-type text-[10.5px] uppercase tracking-wider whitespace-nowrap"
                >
                  Sign In w/ New ID
                </button>
              </div>

              {onOpenSiteUnlocked && (
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUnlockChime();
                      onOpenSiteUnlocked('landing');
                    }}
                    className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-ui font-extrabold text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
                  >
                    Open Landing →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUnlockChime();
                      onOpenSiteUnlocked('film');
                    }}
                    className="bg-[#dc2626] hover:bg-[#b91c1c] text-white border border-white/30 font-ui font-extrabold text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
                  >
                    Open Main Film →
                  </button>
                  {onStartInspectMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUnlockChime();
                          onStartInspectMode('landing');
                        }}
                        className={`border border-[#facc15] font-ui font-extrabold text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap ${
                          inspectMode
                            ? 'bg-[#fef08a] text-[#0a0a0a]'
                            : 'bg-[#171717] hover:bg-[#262626] text-[#facc15]'
                        }`}
                      >
                        ⌖ Inspect Landing
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playUnlockChime();
                          onStartInspectMode('film');
                        }}
                        className="bg-[#171717] hover:bg-[#262626] text-[#facc15] border border-[#facc15] font-ui font-extrabold text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
                      >
                        ⌖ Inspect Main Film
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {feedbackBanner && (
              <div className="bg-[#fef08a] border-2 border-[#0a0a0a] px-3 py-2 font-type text-xs font-bold text-[#0a0a0a]">
                ✓ {feedbackBanner}
              </div>
            )}

            {/* Structured Page-by-Page Studio Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT SIDEBAR: Grouped by Page -> Section */}
              <nav
                aria-label="Admin sections grouped by page"
                className="lg:col-span-3 lg:sticky lg:top-0 bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3 space-y-4"
              >
                {/* GROUP 1: LANDING PAGE */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#0a0a0a]/25 pb-1">
                    <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                      1 · Landing Page
                    </span>
                    <span className="font-type text-[9px] uppercase text-[#525252]">
                      Desk &amp; Road
                    </span>
                  </div>
                  <div className="space-y-1">
                    {[
                      {
                        id: 'birthday' as const,
                        label: `Hero, Countdown & Locks`,
                        sub: `Polaroid · ${unitLblNav} 12 · Sky & Locks`,
                      },
                      {
                        id: 'checkpoints' as const,
                        label: `12 ${unitLblNav} Road & Vault`,
                        sub: `${customizedDays.length}/12 custom · Final Vault`,
                      },
                      {
                        id: 'preview' as const,
                        label: 'Visitor Card Preview',
                        sub: 'Test cards without codes',
                      },
                      {
                        id: 'mailbox' as const,
                        label: 'Guestbook & Mailbox',
                        sub: `${mailboxMessages.length + guestbookNotes.length} notes · Ch. III Ledger`,
                      },
                      {
                        id: 'desk' as const,
                        label: 'Desk & Night Sky',
                        sub: '--desk & Ch. IV Nebula',
                      },
                      {
                        id: 'inkwell' as const,
                        label: 'Virtual Inkwell',
                        sub: 'Custom handwriting ink',
                      },
                    ].map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateToSection(item.id)}
                          className={`w-full text-left px-2.5 py-2 border-2 cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#facc15] border-[#0a0a0a] text-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                              : 'bg-[#fffefa] border-[#0a0a0a]/30 text-[#0a0a0a] hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                          }`}
                        >
                          <span className="block font-type text-[11px] font-bold uppercase tracking-wide leading-tight">
                            {item.label}
                          </span>
                          <span className="block font-type text-[9.5px] text-[#525252] mt-0.5 truncate">
                            {item.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* GROUP 2: MAIN PAGE ("BIRTHDAY FILM / INSIDE") */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#0a0a0a]/25 pb-1">
                    <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                      2 · Main Film Page
                    </span>
                    <span className="font-type text-[9px] font-bold uppercase text-[#0a0a0a]">
                      {mainFilmUnlockedLocal ? 'Open' : 'Sealed'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => navigateToSection('inside', 'all')}
                      className={`w-full text-left px-2.5 py-2 border-2 cursor-pointer transition-colors ${
                        activeTab === 'inside' && insideCategoryFilter === 'all'
                          ? 'bg-[#facc15] border-[#0a0a0a] text-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                          : 'bg-[#fffefa] border-[#0a0a0a]/30 text-[#0a0a0a] hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                      }`}
                    >
                      <span className="block font-type text-[11px] font-bold uppercase tracking-wide leading-tight">
                        Access Gate &amp; Visibility
                      </span>
                      <span className="block font-type text-[9.5px] text-[#525252] mt-0.5 truncate">
                        Early unlock · {Object.keys(insideMedia).length} custom slots
                      </span>
                    </button>

                    {/* Per-Section Main Page Shortcuts in exact scroll order */}
                    <div className="pl-2 border-l-2 border-[#0a0a0a]/25 space-y-1 pt-0.5">
                      {mainFilmSections.map((sec) => {
                        const isSecActive =
                          activeTab === 'inside' && insideCategoryFilter === sec.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => navigateToSection('inside', sec.id)}
                            className={`w-full text-left px-2 py-1.5 border cursor-pointer transition-colors ${
                              isSecActive
                                ? 'bg-[#0a0a0a] border-[#0a0a0a] text-[#facc15]'
                                : 'bg-white/80 border-[#0a0a0a]/20 text-[#0a0a0a] hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                            }`}
                          >
                            <span className="block font-type text-[10.5px] font-bold leading-tight truncate">
                              {sec.label}
                            </span>
                            <span
                              className={`block font-type text-[9px] truncate ${
                                isSecActive ? 'text-white/75' : 'text-[#525252]'
                              }`}
                            >
                              {sec.scene}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateToSection('stickers')}
                      className={`w-full text-left px-2.5 py-2 border-2 cursor-pointer transition-colors ${
                        activeTab === 'stickers'
                          ? 'bg-[#facc15] border-[#0a0a0a] text-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                          : 'bg-[#fffefa] border-[#0a0a0a]/30 text-[#0a0a0a] hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                      }`}
                    >
                      <span className="block font-type text-[11px] font-bold uppercase tracking-wide leading-tight">
                        PNG Sticker Kit ({customStickers.length})
                      </span>
                      <span className="block font-type text-[9.5px] text-[#525252] mt-0.5 truncate">
                        Timeline &amp; Law Locker stickers
                      </span>
                    </button>
                  </div>
                </div>

                {/* GROUP 3: SHARED STUDIO, ANALYTICS & VAULT */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#0a0a0a]/25 pb-1">
                    <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                      3 · Shared &amp; Vault
                    </span>
                    <span className="font-type text-[9px] uppercase text-[#525252]">
                      Site-Wide
                    </span>
                  </div>
                  <div className="space-y-1">
                    {[
                      {
                        id: 'media' as const,
                        label: `Media Library (${mediaLibrary.length})`,
                        sub: 'Shared photos & videos',
                      },
                      {
                        id: 'activity' as const,
                        label: `Visitor Activity (${seenCountNav}/12)`,
                        sub: 'Unlocks & guestbook reads',
                      },
                      {
                        id: 'share' as const,
                        label: 'Invite Link & QR Card',
                        sub: 'Copy link · Download QR',
                      },
                      {
                        id: 'reset' as const,
                        label: 'Vault Security & Reset',
                        sub: 'Passcode · Reset cards',
                      },
                    ].map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateToSection(item.id)}
                          className={`w-full text-left px-2.5 py-2 border-2 cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#facc15] border-[#0a0a0a] text-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                              : 'bg-[#fffefa] border-[#0a0a0a]/30 text-[#0a0a0a] hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                          }`}
                        >
                          <span className="block font-type text-[11px] font-bold uppercase tracking-wide leading-tight">
                            {item.label}
                          </span>
                          <span className="block font-type text-[9.5px] text-[#525252] mt-0.5 truncate">
                            {item.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </nav>

              {/* RIGHT WORKSPACE: Breadcrumb + Active Section Content */}
              <div className="lg:col-span-9 min-w-0 space-y-4">
                <div className="bg-[#fffefa] border-2 border-[#0a0a0a] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="font-type text-[11px] text-[#0a0a0a] min-w-0">
                    <span className="font-bold uppercase tracking-wider text-[#991b1b]">
                      {activeLocation.page}
                    </span>
                    <span className="mx-2 text-[#737373]">/</span>
                    <span className="font-bold text-[#0a0a0a]">
                      {activeLocation.section}
                    </span>
                  </div>
                  {activeLocation.target && onOpenSiteUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        onOpenSiteUnlocked(activeLocation.target!);
                      }}
                      className="bg-[#fefce8] hover:bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      View {activeLocation.target === 'landing' ? 'Landing Page' : 'Main Film'} ↗
                    </button>
                  )}
                </div>

            {/* TAB 0: REAL BIRTHDAY DATE & DOOR 12 OPENING REVEAL */}
            {activeTab === 'birthday' && (() => {
              const unitPrefixInput = formatCheckpointPrefix(countdownModeInput);
              const isHourlyInput = countdownModeInput === '12-hour';
              const previewIso = `${bdayDateInput}T${bdayTimeInput || '00:00'}:00`;
              const validTarget = !Number.isNaN(new Date(previewIso).getTime());
              const previewCalc = validTarget
                ? computeBirthdayCountdown(previewIso, Date.now(), countdownModeInput)
                : null;
              const targetDate = previewCalc?.birthdayDate ?? new Date(previewIso);
              const day12Start = previewCalc?.day12StartDate ?? null;
              const liveDaysLeft = previewCalc?.daysLeft ?? 0;
              const birthdayHasArrived = previewCalc?.hasArrived ?? false;

              const hasUnsavedDateChange =
                (validTarget && previewIso !== birthdayIso) ||
                countdownModeInput !== countdownMode;

              return (
                <div className="space-y-4">
                  {/* Section A: Live Birthday Date & Dynamic Countdown Target */}
                  <form
                    data-inspect-sub-target="birthday-date"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveBirthdayAndDay12({ saveDay12: false });
                    }}
                    className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
                      <div>
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
                          Live Countdown Target · Dynamic Date
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5">
                          Live Birthday Date
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {hasUnsavedDateChange && (
                          <span className="bg-[#dc2626] text-white font-type text-[9px] font-bold uppercase px-2 py-1">
                            Pending Save
                          </span>
                        )}
                        <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2.5 py-1 tabular-nums">
                          {validTarget
                            ? birthdayHasArrived
                              ? `TODAY IS BIRTHDAY! (${unitPrefixInput.toUpperCase()} 1)`
                              : `COUNTDOWN · ${unitPrefixInput.toUpperCase()} ${liveDaysLeft}`
                            : 'SELECT DATE'}
                        </span>
                      </div>
                    </div>

                    {/* Active Countdown Rhythm: 12-Hour Mode */}
                    <div className="bg-white border-2 border-[#0a0a0a] p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                          Countdown Mode · 12-Hour Countdown Active
                        </span>
                        <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[9px] font-bold uppercase tracking-wider px-2 py-0.5">
                          Hours 12 → 1 → Arrival
                        </span>
                      </div>
                      <p className="font-type text-[10.5px] leading-relaxed text-[#171717] m-0">
                        Opens 12 hours before birthday arrival — 1 door unlocks each hour across all cards (12-day mode stopped).
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block font-type text-xs font-bold">
                        Live Birthday Date *
                        <input
                          type="date"
                          value={bdayDateInput}
                          onChange={(e) => setBdayDateInput(e.target.value)}
                          className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-type text-sm"
                        />
                      </label>
                      <label className="block font-type text-xs font-bold">
                        Celebration Start Time (Local)
                        <input
                          type="time"
                          value={bdayTimeInput}
                          onChange={(e) => setBdayTimeInput(e.target.value)}
                          className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-type text-sm"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                        Quick Fill:
                      </span>
                      {isHourlyInput
                        ? [
                            { id: 'plus12h', label: 'Start 12-Hour Road Now (+12h)' },
                            { id: 'tonight', label: 'Tonight 11:59 PM (Today)' },
                            { id: 'now', label: 'Birthday Arrived Now (Finale)' },
                          ].map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                soundEngine.playPaperTap();
                                const now = new Date();
                                let dt = now;
                                if (preset.id === 'plus12h') {
                                  dt = new Date(now.getTime() + 12 * 3600000);
                                } else if (preset.id === 'tonight') {
                                  dt = new Date(
                                    now.getFullYear(),
                                    now.getMonth(),
                                    now.getDate(),
                                    23,
                                    59,
                                    0,
                                    0
                                  );
                                }
                                const y = dt.getFullYear();
                                const m = String(dt.getMonth() + 1).padStart(2, '0');
                                const d = String(dt.getDate()).padStart(2, '0');
                                const hh = String(dt.getHours()).padStart(2, '0');
                                const mm = String(dt.getMinutes()).padStart(2, '0');
                                setBdayDateInput(`${y}-${m}-${d}`);
                                setBdayTimeInput(`${hh}:${mm}`);
                              }}
                              className="bg-white hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))
                        : [
                            { label: '12-Day Countdown (Start Today)', offset: 11 },
                            { label: '4 Days Countdown', offset: 3 },
                            { label: 'Today (Birthday · Day 1)', offset: 0 },
                          ].map((preset) => (
                            <button
                              key={preset.offset}
                              type="button"
                              onClick={() => {
                                soundEngine.playPaperTap();
                                const dt = new Date();
                                dt.setDate(dt.getDate() + preset.offset);
                                const y = dt.getFullYear();
                                const m = String(dt.getMonth() + 1).padStart(2, '0');
                                const d = String(dt.getDate()).padStart(2, '0');
                                setBdayDateInput(`${y}-${m}-${d}`);
                                if (preset.offset === 0) {
                                  setBdayTimeInput('00:00');
                                }
                              }}
                              className="bg-white hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                    </div>

                    {validTarget && day12Start && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white border border-[#0a0a0a]/30 p-2.5 font-type text-[11px]">
                        <div>
                          <span className="block text-[9px] uppercase text-[#525252]">
                            {unitPrefixInput} 12 Opens
                          </span>
                          <b className="text-[#0a0a0a]">
                            {day12Start.toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                            {isHourlyInput
                              ? ` · ${day12Start.toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}`
                              : ''}
                          </b>
                        </div>
                        <div>
                          <span className="block text-[9px] uppercase text-[#525252]">
                            Birthday Arrival ({unitPrefixInput} 1)
                          </span>
                          <b className="text-[#991b1b]">
                            {targetDate.toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                            {isHourlyInput
                              ? ` · ${targetDate.toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}`
                              : ''}
                          </b>
                        </div>
                        <div>
                          <span className="block text-[9px] uppercase text-[#525252]">
                            Road Status Now
                          </span>
                          <b className="text-[#0a0a0a]">
                            {liveDaysLeft > 12
                              ? `Starts in ${formatOpenWait(liveDaysLeft - 12, countdownModeInput)}`
                              : birthdayHasArrived
                              ? `Birthday Unlocked! (${unitPrefixInput} 1)`
                              : liveDaysLeft > 0
                              ? `Active · ${unitPrefixInput} ${liveDaysLeft}`
                              : 'Birthday Unlocked!'}
                          </b>
                        </div>
                      </div>
                    )}

                    {isDemoOverrideActive && onUseLiveCountdown && (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#fef08a] border border-[#0a0a0a] px-3 py-2 font-type text-[11px]">
                        <span>
                          Preview slider is currently simulating{' '}
                          <b>
                            {daysLeft} {countdownMode === '12-hour' ? 'hours left' : 'days left'}
                          </b>
                          .
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            onUseLiveCountdown();
                            showBanner('Switched to live birthday countdown!');
                          }}
                          className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2.5 py-1 border-0 cursor-pointer"
                        >
                          Use Live Date Now
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={birthdaySaving}
                        className="flex-1 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 px-4 cursor-pointer min-h-[42px]"
                      >
                        {birthdaySaving
                          ? 'Saving...'
                          : 'Save Birthday Date & Mode →'}
                      </button>
                      <button
                        type="button"
                        disabled={birthdaySaving}
                        onClick={() =>
                          handleSaveBirthdayAndDay12({
                            resetDateToDefault: true,
                            saveDay12: false,
                          })
                        }
                        className="bg-white hover:bg-[#f5f5f5] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-2.5 cursor-pointer min-h-[42px]"
                      >
                        Reset Date
                      </button>
                    </div>
                  </form>

                  {/* Section B: What to Show on Opening Door (12) */}
                  <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
                      <div>
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626] block">
                          Opening Door · {unitPrefixInput} 12 of the {isHourlyInput ? '12-Hour' : '12-Day'} Countdown
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5">
                          What Will Show on {unitPrefixInput} 12
                        </h3>
                        <p className="font-type text-[10.5px] text-[#525252] mt-1 mb-0">
                          {isHourlyInput
                            ? 'Includes the New Moon badge, “Hour XII · Twelve Hours Out” poem & Catch 3 Shooting Stars mini-game, plus your featured gift below.'
                            : 'Includes the New Moon badge, “Night I · Twelve Moons Out” poem & Catch 3 Shooting Stars mini-game, plus your featured gift below.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPaperTap();
                          setDay12Mode('public');
                        }}
                        className={`p-2.5 border-2 border-[#0a0a0a] text-left cursor-pointer ${
                          day12Mode === 'public'
                            ? 'bg-[#0a0a0a] text-white shadow-[2px_3px_0_#dc2626]'
                            : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                        }`}
                      >
                        <span
                          className={`block font-type text-[10px] font-bold uppercase ${
                            day12Mode === 'public'
                              ? 'text-[#facc15]'
                              : 'text-[#991b1b]'
                          }`}
                        >
                          Open Automatically on {unitPrefixInput} 12
                        </span>
                        <span className="block font-type text-[10.5px] mt-0.5 opacity-90">
                          Visitors tap {unitPrefixInput} 12 &amp; crack the wax seal directly (no code needed).
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPaperTap();
                          setDay12Mode('code');
                        }}
                        className={`p-2.5 border-2 border-[#0a0a0a] text-left cursor-pointer ${
                          day12Mode === 'code'
                            ? 'bg-[#0a0a0a] text-white shadow-[2px_3px_0_#dc2626]'
                            : 'bg-white text-[#0a0a0a] hover:bg-[#fefce8]'
                        }`}
                      >
                        <span
                          className={`block font-type text-[10px] font-bold uppercase ${
                            day12Mode === 'code'
                              ? 'text-[#facc15]'
                              : 'text-[#991b1b]'
                          }`}
                        >
                          Require Secret Code (Encrypted)
                        </span>
                        <span className="block font-type text-[10.5px] mt-0.5 opacity-90">
                          Keep {unitPrefixInput} 12 locked behind your AES-GCM unlock code.
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block font-type text-xs font-bold">
                        {unitPrefixInput} 12 Memory Type
                        <select
                          value={day12Type}
                          onChange={(e) =>
                            setDay12Type(e.target.value as MysteryPayload['type'])
                          }
                          className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
                        >
                          <option value="letter">Open-When Wax Letter</option>
                          <option value="quiz">Memory Quiz / Riddle</option>
                          <option value="reel">Short Video / 9:16 Reel</option>
                          <option value="photo">Photo</option>
                          <option value="line">Note / Line</option>
                          <option value="voice">Voice Clip</option>
                          <option value="trailer">Trailer</option>
                        </select>
                      </label>

                      <label className="block font-type text-xs font-bold">
                        {unitPrefixInput} 12 Headline Title
                        <input
                          type="text"
                          value={day12Title}
                          onChange={(e) => setDay12Title(e.target.value)}
                          placeholder={`e.g. ${unitPrefixInput} 12 · The Road Begins`}
                          maxLength={80}
                          className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
                        />
                      </label>
                    </div>

                    {day12Mode === 'code' && (
                      <label className="block font-type text-xs font-bold">
                        {unitPrefixInput} 12 Secret Unlock Code{' '}
                        {customizedDays.includes(12)
                          ? '(leave blank to keep existing sealed code)'
                          : '*'}
                        <input
                          type="text"
                          value={day12CodeInput}
                          onChange={(e) => setDay12CodeInput(e.target.value)}
                          placeholder={isHourlyInput ? 'e.g. HOUR12STAR' : 'e.g. DAY12STAR'}
                          className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 uppercase tracking-wider"
                        />
                      </label>
                    )}

                    {day12Type === 'letter' && (
                      <div className="bg-[#fffefa] border border-dashed border-[#991b1b] p-2.5 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={day12EnvelopePrompt}
                            onChange={(e) => setDay12EnvelopePrompt(e.target.value)}
                            placeholder="Envelope label: Open When..."
                            className="bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                          />
                          <input
                            type="text"
                            value={day12LetterSignoff}
                            onChange={(e) => setDay12LetterSignoff(e.target.value)}
                            placeholder="Sign-off: — Always yours"
                            className="bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                          />
                        </div>
                        <textarea
                          rows={3}
                          value={day12LetterBody}
                          onChange={(e) => setDay12LetterBody(e.target.value)}
                          placeholder={`Full typewriter letter message for ${unitPrefixInput} 12...`}
                          className="w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                        />
                      </div>
                    )}

                    {day12Type === 'quiz' && (
                      <div className="bg-[#fefce8] border border-[#0a0a0a] p-2.5 space-y-2">
                        <input
                          type="text"
                          value={day12QuizQuestion}
                          onChange={(e) => setDay12QuizQuestion(e.target.value)}
                          placeholder={`Memory riddle question for ${unitPrefixInput} 12...`}
                          className="w-full bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={day12QuizOptionsText}
                            onChange={(e) => setDay12QuizOptionsText(e.target.value)}
                            placeholder="Choices separated by | (e.g. Tea | Coffee | Rain)"
                            className="sm:col-span-2 bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                          />
                          <input
                            type="number"
                            min={0}
                            max={3}
                            value={day12QuizCorrectIdx}
                            onChange={(e) =>
                              setDay12QuizCorrectIdx(Number(e.target.value) || 0)
                            }
                            aria-label="Correct choice index starting from 0"
                            placeholder="Correct # (0-3)"
                            className="bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                          />
                        </div>
                        <input
                          type="text"
                          value={day12QuizSuccessNote}
                          onChange={(e) => setDay12QuizSuccessNote(e.target.value)}
                          placeholder="Reward message unlocked after solving..."
                          className="w-full bg-white border border-[#0a0a0a] px-2 py-1 font-type text-xs"
                        />
                      </div>
                    )}

                    <label className="block font-type text-xs font-bold">
                      Message / Caption Shown Inside {unitPrefixInput} 12
                      <textarea
                        rows={2}
                        value={day12Caption}
                        onChange={(e) => setDay12Caption(e.target.value)}
                        maxLength={500}
                        placeholder={`Write what she will read when ${unitPrefixInput} 12 opens...`}
                        className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={day12StampLabel}
                        onChange={(e) => setDay12StampLabel(e.target.value)}
                        placeholder={isHourlyInput ? 'Passport Stamp Label (e.g. Hour 1 · Lantern)' : 'Passport Stamp Label (e.g. Night 1 · Lantern)'}
                        className="bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                      />
                      <input
                        type="text"
                        value={day12ClueFragment}
                        onChange={(e) => setDay12ClueFragment(e.target.value)}
                        placeholder={`Clue #1/12 (for ${unitPrefixInput} 0 Final Vault)`}
                        className="bg-white border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <label className="block font-type text-xs font-bold">
                        Photo / Video URL (optional)
                        <div className="mt-1 flex gap-1.5">
                          <input
                            type="text"
                            value={day12MediaUrl}
                            onChange={(e) => setDay12MediaUrl(e.target.value)}
                            placeholder="/api/media/... or https://..."
                            className="flex-1 min-w-0 bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPaperTap();
                              setDay12LibraryOpen(true);
                            }}
                            className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-2 cursor-pointer shrink-0"
                          >
                            ⊞ Library ({mediaLibrary.length})
                          </button>
                        </div>
                      </label>
                      {day12Type === 'reel' ? (
                        <label className="block font-type text-xs font-bold">
                          {day12VideoUploading
                            ? `Uploading ${unitPrefixInput} 12 Video…`
                            : 'Or Upload Short Video (Passcode Session Only)'}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            disabled={day12VideoUploading || !hasServerAuth}
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              if (!hasServerAuth) {
                                setBirthdayError(
                                  'Video file upload requires a Host Passcode session, or paste a public HTTPS .mp4 link on the left for Shared App links.'
                                );
                                return;
                              }
                              setBirthdayError('');
                              setDay12VideoUploading(true);
                              try {
                                const res = await uploadCheckpointVideo(
                                  f,
                                  sessionToken
                                );
                                setDay12MediaUrl(res.mediaUrl);
                                soundEngine.playUnlockChime();
                              } catch (err) {
                                setBirthdayError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not upload video.'
                                );
                              } finally {
                                setDay12VideoUploading(false);
                              }
                            }}
                            className="mt-1 block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-1.5 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      ) : (
                        <label className="block font-type text-xs font-bold">
                          Or Upload Image for {unitPrefixInput} 12
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setBirthdayError('');
                              try {
                                const dataUrl = await compressDay12Image(f);
                                setDay12MediaUrl(dataUrl);
                              } catch (err) {
                                setBirthdayError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not read image.'
                                );
                              }
                            }}
                            className="mt-1 block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-1.5 cursor-pointer"
                          />
                        </label>
                      )}
                    </div>

                    {day12Type === 'reel' && (
                      <p className="font-type text-[10.5px] leading-relaxed text-[#525252] bg-[#fefce8] border border-[#0a0a0a]/40 px-2.5 py-1.5 m-0">
                        <b>Shared Link tip:</b> Photos, wax letters, and quizzes sync straight to Cloud DB across every link. For a video reel on your Shared App link, paste a public <code className="bg-white px-1">https://...mp4</code> URL above (server video uploads only stay on this container).
                      </p>
                    )}

                    {/* Live Opening Door 12 Visitor Preview */}
                    <div className="bg-[#fffefa] border-2 border-dashed border-[#0a0a0a]/55 p-3">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                          {unitPrefixInput} 12 Card Preview · New Moon
                        </span>
                        <span className="font-type text-[9px] font-bold uppercase bg-[#0a0a0a] text-[#facc15] px-2 py-0.5">
                          {day12Mode === 'public' ? 'Direct Open' : 'Code Locked'} · {day12Type}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {day12MediaUrl.trim() && day12Type === 'photo' && (
                          <img
                            src={day12MediaUrl.trim()}
                            alt={`${unitPrefixInput} 12 preview`}
                            className="w-16 h-16 object-cover border border-[#0a0a0a] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] m-0">
                            {day12Title || `${unitPrefixInput} 12 · The Road Begins`}
                          </p>
                          <p className="font-type text-[11px] text-[#262626] mt-0.5 mb-0 line-clamp-2">
                            {day12Caption ||
                              (isHourlyInput
                                ? 'Welcome to the first door on the twelve-hour road.'
                                : 'Welcome to the first door on the twelve-day road.')}
                          </p>
                        </div>
                      </div>
                    </div>

                    {birthdayError && (
                      <p className="font-type text-xs font-bold text-[#dc2626] m-0">
                        {birthdayError}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={birthdaySaving}
                      onClick={() =>
                        handleSaveBirthdayAndDay12({ saveDay12: true })
                      }
                      className="w-full bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[42px]"
                    >
                      {birthdaySaving
                        ? `Saving ${unitPrefixInput} 12 & Birthday Date...`
                        : `Save Birthday Date & ${unitPrefixInput} 12 Reveal →`}
                    </button>
                  </div>

                  {/* Section C: Day 0 Confetti Intensity Slider (persisted in localStorage) */}
                  {onChangeConfettiIntensity && (() => {
                    const tierLabel =
                      confettiIntensity <= 28
                        ? 'Gentle Dusting'
                        : confettiIntensity <= 64
                        ? 'Festive Burst'
                        : confettiIntensity <= 104
                        ? 'Celebration Shower'
                        : 'Grand Finale';
                    return (
                      <div className="bg-[#fffefa] border-2 border-[#0a0a0a] p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
                          <div>
                            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
                              {unitPrefixInput} 0 Arrival Effect · Saved Locally
                            </span>
                            <label
                              htmlFor="admin-confetti-intensity-slider"
                              className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5 block"
                            >
                              Confetti Intensity
                            </label>
                          </div>
                          <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2.5 py-1 tabular-nums">
                            {confettiIntensity} particles · {tierLabel}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between font-type text-[10px] uppercase tracking-wider text-[#525252]">
                            <span>{MIN_CONFETTI_COUNT} sparse</span>
                            <span>{DEFAULT_CONFETTI_COUNT} default</span>
                            <span>{MAX_CONFETTI_COUNT} max burst</span>
                          </div>
                          <input
                            id="admin-confetti-intensity-slider"
                            type="range"
                            min={MIN_CONFETTI_COUNT}
                            max={MAX_CONFETTI_COUNT}
                            step={4}
                            value={confettiIntensity}
                            aria-label="Confetti Intensity"
                            onChange={(e) => {
                              onChangeConfettiIntensity(Number(e.target.value));
                            }}
                            className="w-full accent-[#dc2626] cursor-pointer"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {onPreviewConfetti && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUnlockChime();
                                onPreviewConfetti();
                                showBanner(
                                  `Previewing ${confettiIntensity} confetti particles without resetting the countdown!`
                                );
                              }}
                              className="flex-1 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2 px-3 cursor-pointer min-h-[40px]"
                            >
                              ✦ Preview Confetti Burst ({confettiIntensity})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPaperTap();
                              onChangeConfettiIntensity(DEFAULT_CONFETTI_COUNT);
                              showBanner(
                                `Confetti Intensity reset to ${DEFAULT_CONFETTI_COUNT} particles.`
                              );
                            }}
                            className="bg-white hover:bg-[#f5f5f5] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-2 cursor-pointer min-h-[40px]"
                          >
                            Reset ({DEFAULT_CONFETTI_COUNT})
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Section D: Midnight Wish Day 0 Secret Wish Toggle */}
                  <div
                    data-inspect-sub-target="midnight-wish"
                    className="bg-[#0a0a0a] text-white border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[3px_3px_0_#facc15]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
                          {unitPrefixInput} 0 Countdown Ritual · Secret Sky Wish
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5">
                          Midnight Wish
                        </h3>
                        <p className="font-type text-[11px] text-white/80 mt-1 mb-0 leading-relaxed">
                          When enabled, visitors reaching {unitPrefixInput} 0 can write a single secret wish that glows and drifts upward off the screen into the night sky.
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={midnightWishLocal}
                        aria-label={`Toggle Midnight Wish ${unitPrefixInput} 0 feature`}
                        disabled={midnightWishBusy}
                        onClick={handleToggleMidnightWish}
                        className={`shrink-0 border-2 px-4 py-2 font-ui font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-colors min-h-[44px] flex items-center gap-2 ${
                          midnightWishLocal
                            ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15] shadow-[0_0_12px_rgba(250,204,21,0.45)]'
                            : 'bg-[#171717] text-white border-white/60 hover:border-[#facc15]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block w-3 h-3 border border-current ${
                            midnightWishLocal ? 'bg-[#0a0a0a]' : 'bg-transparent'
                          }`}
                        />
                        <span>
                          {midnightWishBusy
                            ? 'Saving...'
                            : midnightWishLocal
                            ? 'Midnight Wish: ON'
                            : 'Midnight Wish: OFF'}
                        </span>
                      </button>
                    </div>

                    {midnightWishLocal && onChangeDaysLeft && typeof daysLeft === 'number' && daysLeft > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-2.5">
                        <span className="font-type text-[10.5px] text-white/75">
                          Want to test the drifting wish right now? Preview {unitPrefixInput} 0 without changing your saved birthday date.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            onChangeDaysLeft(0);
                            onClose();
                          }}
                          className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
                        >
                          Preview {unitPrefixInput} 0 Sky →
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Section E: Desk Polaroid Photo, Guestbook Seal & Ready-to-Share Link */}
                  <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-[#0a0a0a]/25 pb-3">
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
                          Landing Page Desk · Hero Polaroid &amp; Ledger Seal
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5">
                          Developing Polaroid &amp; Section Padlocks
                        </h3>
                      </div>
                      <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2.5 py-1">
                        Stars: {countdownModeInput === '12-hour' ? 'Hour 12 → 9 → 6 → 3' : 'Day 12 → 9 → 6 → 3'}
                      </span>
                    </div>

                    {/* Developing Polaroid Photo Upload */}
                    <div
                      data-inspect-sub-target="opening-polaroid"
                      className="bg-white border-2 border-[#0a0a0a] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-type text-xs font-bold uppercase tracking-wider text-[#0a0a0a]">
                          Opening Desk Polaroid Photo
                        </span>
                        {openingPhotoInput.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPaperTap();
                              setOpeningPhotoInput('');
                            }}
                            className="font-type text-[10px] font-bold uppercase text-[#991b1b] underline bg-transparent border-0 cursor-pointer"
                          >
                            Use Default Photo
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-9 space-y-2">
                          <input
                            type="text"
                            value={openingPhotoInput}
                            onChange={(e) => setOpeningPhotoInput(e.target.value)}
                            placeholder="Paste photo URL or upload below..."
                            className="w-full bg-[#fffefa] border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setBirthdayError('');
                                try {
                                  const dataUrl = await compressDay12Image(f);
                                  setOpeningPhotoInput(dataUrl);
                                } catch (err) {
                                  setBirthdayError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Could not read image.'
                                  );
                                }
                              }}
                              className="flex-1 min-w-[180px] font-type text-xs bg-[#f5f3ed] border-2 border-[#0a0a0a] p-1.5 cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPaperTap();
                                setOpeningPhotoLibraryOpen(true);
                              }}
                              className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase px-2.5 py-2 cursor-pointer"
                            >
                              ⊞ Pick from Library ({mediaLibrary.length})
                            </button>
                            <button
                              type="button"
                              disabled={birthdaySaving}
                              onClick={() =>
                                handleSaveBirthdayAndDay12({ saveDay12: false })
                              }
                              className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-2 cursor-pointer"
                            >
                              {birthdaySaving ? 'Saving...' : 'Save Polaroid →'}
                            </button>
                          </div>
                        </div>
                        <div className="sm:col-span-3 flex justify-center">
                          {(openingPhotoInput.trim() || CONFIG.OPENING_PHOTO_URL.trim()) ? (
                            <img
                              src={openingPhotoInput.trim() || CONFIG.OPENING_PHOTO_URL.trim()}
                              alt="Opening desk Polaroid preview"
                              className="w-20 h-20 object-cover border-2 border-[#0a0a0a] shadow-[2px_2px_0_rgba(0,0,0,0.2)]"
                            />
                          ) : (
                            <div
                              aria-label="Opening desk Polaroid placeholder"
                              className="w-20 h-20 bg-[#d7d4cc] border-2 border-[#0a0a0a] shadow-[2px_2px_0_rgba(0,0,0,0.2)] flex items-center justify-center p-2"
                            >
                              <SunflowerSvg className="w-12 h-12" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Guestbook Lock Quick Toggle */}
                    <div
                      className={`border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-3 ${
                        guestbookLockedLocal ? 'bg-[#fef2f2]' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b] block">
                          Chapter III · Sign the Guestbook
                        </span>
                        <p className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] mt-0.5 mb-0">
                          {guestbookLockedLocal
                            ? `Sealed Until Final ${unitPrefixInput} 🔒`
                            : 'Open for Visitor Signing ✒️'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={guestbookLockBusy}
                        onClick={handleToggleGuestbookLock}
                        className={`border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 cursor-pointer min-h-[40px] ${
                          guestbookLockedLocal
                            ? 'bg-[#facc15] text-[#0a0a0a] hover:bg-[#fde047]'
                            : 'bg-[#0a0a0a] text-white hover:bg-[#262626]'
                        }`}
                      >
                        {guestbookLockBusy
                          ? 'Updating...'
                          : guestbookLockedLocal
                          ? 'Remove Lock →'
                          : 'Lock Guestbook 🔒'}
                      </button>
                    </div>

                    {/* Constellation Journal Lock Quick Toggle */}
                    <div
                      data-inspect-sub-target="journal-lock"
                      className={`border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-3 ${
                        journalLockedLocal ? 'bg-[#fef2f2]' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b] block">
                          Chapter IV · Constellation Journal
                        </span>
                        <p className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] mt-0.5 mb-0">
                          {journalLockedLocal
                            ? 'Padlock Active · Sealed 🔒'
                            : 'Open for Sky Memories ✦'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={journalLockBusy}
                        onClick={handleToggleJournalLock}
                        className={`border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 cursor-pointer min-h-[40px] ${
                          journalLockedLocal
                            ? 'bg-[#facc15] text-[#0a0a0a] hover:bg-[#fde047]'
                            : 'bg-[#0a0a0a] text-white hover:bg-[#262626]'
                        }`}
                      >
                        {journalLockBusy
                          ? 'Updating...'
                          : journalLockedLocal
                          ? 'Remove Lock →'
                          : 'Lock Journal 🔒'}
                      </button>
                    </div>

                    {/* Landing Page -> Quick Navigation to Related Sections */}
                    <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="font-type text-[11px] text-[#0a0a0a]">
                        Need Main Page locks, chapter editors, or your shareable QR card?
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setActiveTab('inside');
                            setInsideCategoryFilter('all');
                            setInsideCategorySeq((s) => s + 1);
                          }}
                          className="bg-[#0a0a0a] text-[#facc15] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                        >
                          Main Film Lock &amp; Chapters →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setActiveTab('checkpoints');
                          }}
                          className="bg-white text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                        >
                          Edit {unitPrefixInput}s 11 → 1 →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setActiveTab('share');
                          }}
                          className="bg-white text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                        >
                          Share &amp; QR Invite →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* TAB 1: 12 CHECKPOINT MULTI-FORMAT STUDIO + FINAL VAULT */}
            {activeTab === 'checkpoints' && (
              <AdminCheckpointStudio
                authenticated={authenticated}
                hasServerAuth={hasServerAuth}
                firebaseUser={firebaseUser}
                sessionToken={sessionToken}
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                customizedDays={customizedDays}
                unlockedMap={unlockedMap}
                checkpointActivity={checkpointActivity}
                encryptedMysteries={encryptedMysteries}
                hostDrafts={hostDrafts}
                initialFinalVault={finalVaultAdmin}
                countdownMode={countdownModeInput}
                mediaLibrary={mediaLibrary}
                inspectFocusSeq={
                  inspectFocusRequest?.tab === 'checkpoints'
                    ? inspectFocusRequest.seq
                    : 0
                }
                onClearAdminSession={clearAdminSession}
                onCheckpointSaved={(day, encrypted, draft, nextCustomDays) => {
                  if (Array.isArray(nextCustomDays)) {
                    setCustomizedDays(nextCustomDays);
                  } else {
                    setCustomizedDays((prev) =>
                      prev.includes(day) ? prev : [...prev, day]
                    );
                  }
                  onHostDraftsLoaded?.({
                    ...hostDrafts,
                    [day]: draft,
                  });
                  if (day === 12) {
                    applyDay12DraftToTab0(draft, 'code');
                  }
                  onPublicStateUpdated({
                    checkpointOverrides: [encrypted],
                    ...(day === 12 ? { day12Public: null } : {}),
                  });
                }}
                onResetSingleCard={handleResetSingleCard}
                onFinalVaultSaved={(nextVault, nextPublic) => {
                  setFinalVaultAdmin(nextVault);
                  onPublicStateUpdated({
                    finalVaultPublic: nextPublic,
                  });
                }}
                onShowBanner={showBanner}
                onPreviewDayOnSite={
                  onOpenSiteUnlocked
                    ? () => onOpenSiteUnlocked('landing')
                    : undefined
                }
              />
            )}

            {/* TAB: MAIN INSIDE PHOTOS, VIDEOS & EDITORIAL CAPTIONS */}
            {activeTab === 'inside' && (
              <AdminInsideMediaStudio
                authenticated={authenticated}
                hasServerAuth={hasServerAuth}
                firebaseUser={firebaseUser}
                sessionToken={sessionToken}
                insideMedia={insideMedia}
                openingPhotoUrl={openingPhotoUrl}
                mediaLibrary={mediaLibrary}
                mainFilmUnlocked={mainFilmUnlockedLocal}
                mainFilmLockBusy={mainFilmLockBusy}
                onToggleMainFilmLock={handleToggleMainFilmLock}
                onClearAdminSession={clearAdminSession}
                onBanner={showBanner}
                inspectFocusRequest={inspectFocusRequest}
                activeCategoryFilter={insideCategoryFilter}
                activeCategorySeq={insideCategorySeq}
                onCategoryFilterSync={(mode: InsideFilterMode) => {
                  if (mode === 'all' || mode === 'uploaded' || mode === 'custom' || mode === 'missing') {
                    setInsideCategoryFilter('all');
                  } else {
                    setInsideCategoryFilter(mode);
                  }
                }}
                onOpenFilmPreview={
                  onOpenSiteUnlocked
                    ? () => onOpenSiteUnlocked('film')
                    : undefined
                }
                onInsideMediaUpdated={(nextMap, nextOpening) => {
                  if (nextOpening !== undefined) {
                    setOpeningPhotoInput(nextOpening ?? '');
                  }
                  onPublicStateUpdated({
                    insideMedia: nextMap,
                    ...(nextOpening !== undefined
                      ? { openingPhotoUrl: nextOpening }
                      : {}),
                  });
                }}
              />
            )}

            {/* TAB: GLOBAL MEDIA LIBRARY & BATCH TAGGING */}
            {activeTab === 'media' && (
              <AdminMediaLibraryTab
                authenticated={authenticated}
                hasServerAuth={hasServerAuth}
                firebaseUser={firebaseUser}
                sessionToken={sessionToken}
                mediaLibrary={mediaLibrary}
                onMediaLibraryChange={setMediaLibrary}
                onClearAdminSession={clearAdminSession}
                onShowBanner={showBanner}
                openingPhotoUrl={openingPhotoUrl}
                insideMedia={insideMedia}
                hostDrafts={hostDrafts}
                day12Public={day12Public}
                finalVaultMediaUrl={finalVaultAdmin?.rewardMediaUrl ?? null}
                finalVaultTitle={finalVaultAdmin?.vaultTitle ?? null}
              />
            )}

            {/* TAB: LIVE PREVIEW (12-CHECKPOINT CARDS AS VISITOR, NO CODE REQUIRED) */}
            {activeTab === 'preview' && (
              <AdminLivePreviewSection
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
                hostDrafts={hostDrafts}
                day12Public={day12Public}
                unlockedMap={unlockedMap}
                checkpointActivity={checkpointActivity}
                encryptedMysteries={encryptedMysteries}
                customizedDays={customizedDays}
                daysLeft={daysLeft}
                countdownMode={countdownModeInput}
                onEditDayInStudio={(day) => {
                  setSelectedDay(day);
                  setActiveTab('checkpoints');
                }}
                onOpenHostRoadView={
                  onOpenSiteUnlocked
                    ? () => onOpenSiteUnlocked('landing')
                    : undefined
                }
              />
            )}

            {/* TAB: VISITOR UNLOCK & SEEN ACTIVITY LEDGER */}
            {activeTab === 'activity' && (() => {
              const daysDesc = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
              const codeUnlockedCount = daysDesc.filter(
                (d) => Boolean(checkpointActivity[d]?.unlockedByCode || unlockedMap[d])
              ).length;
              const seenCount = daysDesc.filter(
                (d) => Boolean(checkpointActivity[d]?.seenByVisitor)
              ).length;
              const totalViews = daysDesc.reduce(
                (sum, d) => sum + (checkpointActivity[d]?.viewCount ?? 0),
                0
              );

              return (
                <div className="space-y-4">
                  <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#facc15]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
                          Host Telemetry · Live Visitor Read Receipts
                        </span>
                        <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5 m-0">
                          Which Cards She Unlocked &amp; Opened
                        </h3>
                        <p className="font-type text-[11px] text-[#e5e5e5] mt-1.5 mb-0 leading-relaxed">
                          Tracks whenever a visitor unlocks a checkpoint with its code, cracks the wax seal, and opens the card. Your own Host Work Mode previews never count toward this ledger.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={activityRefreshing}
                        onClick={() => void handleRefreshVisitorActivity()}
                        className="shrink-0 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-2 cursor-pointer disabled:opacity-50"
                      >
                        {activityRefreshing ? 'Refreshing…' : '↻ Refresh Status'}
                      </button>
                    </div>
                  </div>

                  {/* Summary KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-[#e0f2fe] border-2 border-[#0a0a0a] p-3">
                      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#0c4a6e]">
                        Unlocked With Code
                      </span>
                      <span className="block font-hand font-bold text-3xl text-[#0a0a0a] mt-0.5">
                        {codeUnlockedCount} / 12
                      </span>
                    </div>
                    <div className="bg-[#dcfce7] border-2 border-[#0a0a0a] p-3">
                      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#14532d]">
                        Seal Broken &amp; Seen
                      </span>
                      <span className="block font-hand font-bold text-3xl text-[#0a0a0a] mt-0.5">
                        {seenCount} / 12
                      </span>
                    </div>
                    <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
                      <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#713f12]">
                        Total Card Views
                      </span>
                      <span className="block font-hand font-bold text-3xl text-[#0a0a0a] mt-0.5">
                        {totalViews}
                      </span>
                    </div>
                  </div>

                  {/* 12-Day Activity Ledger */}
                  <div className="space-y-2">
                    {daysDesc.map((d) => {
                      const act = checkpointActivity[d];
                      const pubUnlocked = unlockedMap[d];
                      const draft = hostDrafts[d];
                      const unitPrefixAct = formatCheckpointPrefix(countdownModeInput);
                      const title =
                        act?.cardTitle ||
                        draft?.title ||
                        (d === 12 ? day12Public?.title : undefined) ||
                        pubUnlocked?.title ||
                        `${unitPrefixAct} ${d} Checkpoint`;
                      const isSeen = Boolean(act?.seenByVisitor);
                      const isCodeUnlocked = Boolean(
                        act?.unlockedByCode || pubUnlocked
                      );
                      const isPublicDay12 =
                        d === 12 &&
                        day12Mode === 'public' &&
                        Boolean(day12Public) &&
                        !act?.unlockedByCode;

                      const statusBadge = isSeen
                        ? {
                            text: '● Seen & Opened',
                            cls: 'bg-[#dcfce7] border-[#166534] text-[#14532d]',
                          }
                        : isCodeUnlocked
                        ? {
                            text: '◐ Code Unlocked · Wax Seal Uncracked',
                            cls: 'bg-[#e0f2fe] border-[#0369a1] text-[#0c4a6e]',
                          }
                        : isPublicDay12
                        ? {
                            text: '◎ Publicly Open (Waiting for Tap)',
                            cls: 'bg-[#fef9c3] border-[#a16207] text-[#713f12]',
                          }
                        : {
                            text: '○ Waiting for Visitor',
                            cls: 'bg-[#f5f3ed] border-[#0a0a0a]/40 text-[#525252]',
                          };

                      return (
                        <div
                          key={d}
                          className="bg-[#fffefa] border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2 py-0.5">
                                {unitPrefixAct} {d}
                              </span>
                              <span className="font-type text-xs font-bold text-[#0a0a0a] truncate">
                                {title}
                              </span>
                              <span
                                className={`border font-type text-[10px] font-bold px-2 py-0.5 ${statusBadge.cls}`}
                              >
                                {statusBadge.text}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-type text-[10.5px] text-[#525252]">
                              <span>
                                Code Unlocked:{' '}
                                <strong className="text-[#0a0a0a]">
                                  {act?.unlockedAt
                                    ? new Date(act.unlockedAt).toLocaleString()
                                    : isCodeUnlocked
                                    ? 'Yes'
                                    : isPublicDay12
                                    ? 'Public (No Code)'
                                    : 'No'}
                                </strong>
                              </span>
                              <span>
                                First Seen:{' '}
                                <strong className="text-[#0a0a0a]">
                                  {act?.firstSeenAt
                                    ? new Date(act.firstSeenAt).toLocaleString()
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                Last Viewed:{' '}
                                <strong className="text-[#0a0a0a]">
                                  {act?.lastSeenAt
                                    ? new Date(act.lastSeenAt).toLocaleString()
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                Views:{' '}
                                <strong className="text-[#0a0a0a]">
                                  {act?.viewCount ?? 0}
                                </strong>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPaperTap();
                                setSelectedDay(d);
                                setActiveTab('preview');
                              }}
                              className="bg-[#fef08a] hover:bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPaperTap();
                                setSelectedDay(d);
                                setActiveTab('checkpoints');
                              }}
                              className="bg-[#f5f3ed] hover:bg-[#fefce8] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Guestbook Notes Visitor Read Receipts */}
                  <div className="pt-4 border-t-2 border-dashed border-[#0a0a0a]/25 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
                          Guestbook Ledger Telemetry
                        </span>
                        <h4 className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] m-0 mt-0.5">
                          Guestbook Read Receipts ({guestbookNotes.length})
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setGuestbookPrintOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 bg-[#0a0a0a] hover:bg-[#262626] text-[#fef08a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Print Guestbook</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setActiveTab('mailbox');
                          }}
                          className="bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
                        >
                          Manage Mailbox →
                        </button>
                      </div>
                    </div>

                    {guestbookNotes.length === 0 ? (
                      <p className="font-type text-xs text-[#737373] border border-dashed border-[#0a0a0a]/30 p-3 text-center">
                        No guestbook notes have been signed yet. Once visitors leave notes and tap them, read receipts appear here immediately.
                      </p>
                    ) : (
                      <div ref={activityGuestbookListRef} className="space-y-2">
                        {guestbookNotes.map((g) => {
                          const gbAct = guestbookActivity[g.id];
                          const isGbSeen = Boolean(gbAct?.seenByVisitor);
                          const isHostSeen = Boolean(g.seenByHost);
                          return (
                            <div
                              key={g.id}
                              data-host-activity-note-id={g.id}
                              onClick={() => {
                                if (!isHostSeen) void handleMarkGuestbookHostSeen(g);
                              }}
                              className="bg-[#fffefa] border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-type text-xs font-bold text-[#0a0a0a]">
                                    — {g.author}
                                  </span>
                                  <span
                                    className={`border font-type text-[10px] font-bold px-2 py-0.5 ${
                                      isGbSeen
                                        ? 'bg-[#dcfce7] border-[#166534] text-[#14532d]'
                                        : 'bg-[#f5f3ff] border-[#1e1b4b]/40 text-[#1e1b4b]'
                                    }`}
                                  >
                                    {isGbSeen
                                      ? '● Seen by Visitor'
                                      : '○ Unseen · Ink-Blot Waiting'}
                                  </span>
                                  <span
                                    className={`border font-type text-[10px] font-bold px-2 py-0.5 ${
                                      isHostSeen
                                        ? 'bg-[#fef08a] border-[#0a0a0a] text-[#0a0a0a]'
                                        : 'bg-[#f5f3ed] border-[#0a0a0a]/25 text-[#525252]'
                                    }`}
                                  >
                                    {isHostSeen
                                      ? '✓ Seen by Host'
                                      : '○ Host Unseen'}
                                  </span>
                                </div>
                                {g.note && (
                                  <p className="font-hand font-bold text-xl leading-snug text-[#262626] m-0 truncate">
                                    “{g.note}”
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-type text-[10.5px] text-[#525252]">
                                  <span>
                                    First Clicked:{' '}
                                    <strong className="text-[#0a0a0a]">
                                      {gbAct?.firstSeenAt
                                        ? new Date(gbAct.firstSeenAt).toLocaleString()
                                        : '—'}
                                    </strong>
                                  </span>
                                  <span>
                                    Last Clicked:{' '}
                                    <strong className="text-[#0a0a0a]">
                                      {gbAct?.lastSeenAt
                                        ? new Date(gbAct.lastSeenAt).toLocaleString()
                                        : '—'}
                                    </strong>
                                  </span>
                                  <span>
                                    Clicks:{' '}
                                    <strong className="text-[#0a0a0a]">
                                      {gbAct?.viewCount ?? 0}
                                    </strong>
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB: SHARE & QR CODE FOR CURRENT WEBSITE URL */}
            {activeTab === 'share' && (
              <div className="space-y-4">
                <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-2">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
                    Share With Your Guest · Ready-to-Scan QR
                  </span>
                  <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] m-0">
                    Share Website Link or Printable QR Card
                  </h3>
                  <p className="font-type text-[11px] text-[#525252] m-0 leading-relaxed">
                    Generates a scannable QR code for the current website URL (with host controls stripped out). Send the downloaded PNG invite card or QR image directly to your guest so they can scan and open Table No. 27 on their phone.
                  </p>
                </div>

                <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#525252] block">
                      Live Visitor Experience Status
                    </span>
                    <p className="font-type text-[11px] text-[#0a0a0a] mt-0.5 mb-0">
                      Main Birthday Film is {mainFilmUnlockedLocal ? 'unlocked early' : 'sealed until arrival'}, Guestbook is {guestbookLockedLocal ? 'locked' : 'open'}, and Journal is {journalLockedLocal ? 'locked' : 'open'}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      soundEngine.playPaperTap();
                      const shareUrl = `${window.location.origin}${window.location.pathname}`;
                      try {
                        await navigator.clipboard.writeText(shareUrl);
                        setCopiedShareLink(true);
                        showBanner('Copied live visitor link (no preview controls)!');
                        window.setTimeout(() => setCopiedShareLink(false), 2400);
                      } catch {
                        showBanner(`Share this URL: ${shareUrl}`);
                      }
                    }}
                    className="bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {copiedShareLink ? '✓ Link Copied!' : 'Copy Visitor Link'}
                  </button>
                </div>

                <QrInviteCardBox onShowBanner={showBanner} />
              </div>
            )}

            {/* TAB 2: PNG UPLOAD & STICKER MAKER STUDIO */}
            {activeTab === 'stickers' && (
              <div className="space-y-4">
                <form
                  onSubmit={handlePublishSticker}
                  className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-4 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-8 space-y-3">
                      <label className="block">
                        <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-1">
                          1. Upload PNG File
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            setRawFile(f);
                            if (f && !stickerLabel.trim()) {
                              setStickerLabel(
                                f.name.replace(/\.[^/.]+$/, '').slice(0, 20)
                              );
                            }
                          }}
                          className="block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-2 cursor-pointer"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-1">
                            2. Sticker Name
                          </span>
                          <input
                            type="text"
                            value={stickerLabel}
                            onChange={(e) => setStickerLabel(e.target.value)}
                            placeholder="e.g. Advocate Owl"
                            maxLength={24}
                            className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-hand font-bold text-xl"
                          />
                        </label>

                        <label className="block">
                          <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-1">
                            3. Sticker Cut Style
                          </span>
                          <select
                            value={stickerStyle}
                            onChange={(e) =>
                              setStickerStyle(e.target.value as StickerCraftStyle)
                            }
                            className="w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 font-type text-xs"
                          >
                            <option value="diecut">Die-Cut White Paper</option>
                            <option value="circle">Circular Badge Stamp</option>
                            <option value="raw">Transparent Raw PNG</option>
                          </select>
                        </label>
                      </div>
                    </div>

                    <div className="sm:col-span-4 flex flex-col items-center">
                      <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] mb-1">
                        Crafted Preview
                      </span>
                      <div className="w-28 h-28 bg-[#d6d3cb] border-2 border-[#0a0a0a] flex items-center justify-center p-2 shadow-[3px_3px_0_rgba(0,0,0,0.22)]">
                        {stickerPreviewUrl ? (
                          <img
                            src={stickerPreviewUrl}
                            alt="Sticker maker preview"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="font-type text-[10px] text-[#525252] text-center">
                            Choose PNG
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {stickerError && (
                    <p className="font-type text-xs font-bold text-[#dc2626]">
                      {stickerError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={!stickerPreviewUrl || stickerBusy}
                    className="w-full bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer disabled:opacity-50 min-h-[42px]"
                  >
                    {stickerBusy
                      ? 'Publishing Sticker...'
                      : 'Craft & Publish Sticker →'}
                  </button>
                </form>

                {/* Published Stickers Gallery */}
                <div>
                  <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-2">
                    Published Host Stickers ({customStickers.length})
                  </span>
                  {customStickers.length === 0 ? (
                    <p className="font-type text-xs text-[#737373]">
                      No custom PNG stickers published yet. Craft one above — it will automatically appear in the Memory Timeline &amp; Law Locker sticker kits.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 max-h-48 overflow-y-auto pt-2 pr-1">
                      {customStickers.map((st) => (
                        <div
                          key={st.id}
                          className="bg-[#fefce8] border-2 border-[#0a0a0a] p-2 flex flex-col items-center gap-1 relative"
                        >
                          {st.dataUrl?.trim() ? (
                            <img
                              src={st.dataUrl.trim()}
                              alt={st.label}
                              className="w-12 h-12 object-contain"
                            />
                          ) : null}
                          <span className="font-type text-[9px] font-bold uppercase truncate w-full text-center">
                            {st.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSticker(st.id)}
                            aria-label={`Delete ${st.label}`}
                            className="absolute -top-2 -right-2 w-5 h-5 bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-[10px] font-bold flex items-center justify-center cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: CUSTOM DESK BACKGROUND TEXTURES & PATTERNS (--desk) */}
            {activeTab === 'desk' && (
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                      Curated Desk Surface Patterns (updates CSS --desk live)
                    </span>
                    <span className="font-type text-[10px] bg-[#0a0a0a] text-[#facc15] px-2 py-0.5 uppercase">
                      Active: {deskBackground?.label || 'Classic Paper Desk'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {DESK_PRESETS.map((preset) => {
                      const isActive =
                        (!deskBackground && preset.id === 'classic') ||
                        deskBackground?.presetId === preset.id;
                      const previewCss = buildDeskCssValue(
                        {
                          presetId: preset.id,
                          label: preset.name,
                          baseColor: preset.lightColor,
                          updatedAt: 0,
                        },
                        false
                      );
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={deskBusy}
                          onClick={() => handleSaveDeskPreset(preset.id)}
                          className={`p-3 border-2 border-[#0a0a0a] text-left cursor-pointer flex items-center gap-3 transition-transform hover:-translate-y-0.5 ${
                            isActive
                              ? 'bg-[#fef08a] shadow-[2px_3px_0_#0a0a0a]'
                              : 'bg-white hover:bg-[#fefce8]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-12 h-12 shrink-0 border-2 border-[#0a0a0a]"
                            style={{ background: previewCss.deskBg }}
                          />
                          <span className="min-w-0">
                            <span className="block font-hand font-bold text-2xl leading-none text-[#0a0a0a]">
                              {preset.name}
                            </span>
                            <span className="block font-type text-[10px] text-[#525252] mt-1">
                              {preset.subtitle}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Upload Custom Seamless Texture or Pattern Image */}
                <form
                  onSubmit={handleSaveCustomDeskTexture}
                  className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-hand font-bold text-2xl leading-none">
                      Upload Custom Texture / Pattern
                    </h3>
                    <span className="font-type text-[10px] text-[#525252] uppercase">
                      Wood · Velvet · Linen · Stone
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-8 space-y-3">
                      <label className="block">
                        <span className="font-type text-[11px] font-bold uppercase tracking-wider block mb-1">
                          1. Upload Image Texture (PNG, JPG, WebP)
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) =>
                            handleDeskTextureFile(e.target.files?.[0] ?? null)
                          }
                          className="block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-2 cursor-pointer"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="block sm:col-span-1">
                          <span className="font-type text-[10px] font-bold uppercase block mb-1">
                            Label
                          </span>
                          <input
                            type="text"
                            value={deskCustomLabel}
                            onChange={(e) => setDeskCustomLabel(e.target.value)}
                            placeholder="Walnut / Velvet"
                            maxLength={28}
                            className="w-full bg-white border-2 border-[#0a0a0a] px-2 py-1.5 font-type text-xs"
                          />
                        </label>
                        <label className="block sm:col-span-1">
                          <span className="font-type text-[10px] font-bold uppercase block mb-1">
                            Tiling Scale
                          </span>
                          <select
                            value={deskTileSize}
                            onChange={(e) =>
                              setDeskTileSize(
                                e.target.value as '220px 220px' | '320px 320px' | 'cover'
                              )
                            }
                            className="w-full bg-white border-2 border-[#0a0a0a] px-2 py-1.5 font-type text-xs"
                          >
                            <option value="220px 220px">Fine Tile (220px)</option>
                            <option value="320px 320px">Medium Tile (320px)</option>
                            <option value="cover">Full Cover</option>
                          </select>
                        </label>
                        <label className="block sm:col-span-1">
                          <span className="font-type text-[10px] font-bold uppercase block mb-1">
                            Base Tint
                          </span>
                          <input
                            type="color"
                            value={deskBaseColor}
                            onChange={(e) => setDeskBaseColor(e.target.value)}
                            className="w-full h-[34px] bg-white border-2 border-[#0a0a0a] p-0.5 cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="sm:col-span-4 flex flex-col items-center">
                      <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] mb-1">
                        Live --desk Swatch
                      </span>
                      <div
                        className="w-full h-28 border-2 border-[#0a0a0a] flex items-center justify-center p-2 shadow-[3px_3px_0_rgba(0,0,0,0.22)]"
                        style={{
                          background: deskCustomDataUrl
                            ? buildDeskCssValue(
                                {
                                  presetId: 'custom',
                                  label: deskCustomLabel || 'Preview',
                                  baseColor: deskBaseColor,
                                  tileDataUrl: deskCustomDataUrl,
                                  cssSize: deskTileSize,
                                  updatedAt: 0,
                                },
                                false
                              ).deskBg
                            : buildDeskCssValue(deskBackground, false).deskBg,
                        }}
                      >
                        <span className="bg-[#fffefa] border border-[#0a0a0a] px-2 py-0.5 font-type text-[10px] uppercase">
                          Paper Card
                        </span>
                      </div>
                    </div>
                  </div>

                  {deskError && (
                    <p className="font-type text-xs font-bold text-[#dc2626]">
                      {deskError}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={!deskCustomDataUrl || deskBusy}
                      className="flex-1 bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 px-4 cursor-pointer disabled:opacity-50 min-h-[42px]"
                    >
                      {deskBusy ? 'Applying Texture...' : 'Apply Custom Desk Texture →'}
                    </button>
                    <button
                      type="button"
                      disabled={deskBusy}
                      onClick={() => handleSaveDeskPreset('classic')}
                      className="bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase px-3.5 py-2.5 cursor-pointer min-h-[42px]"
                    >
                      Restore Classic
                    </button>
                  </div>
                </form>

                {/* Starry Night Sky Nebula Color Palette (--nebula-color) */}
                <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
                        CSS Variable · --nebula-color
                      </span>
                      <h3 className="font-hand font-bold text-3xl leading-none text-[#fffefa] mt-0.5 m-0">
                        Nebula Pulse Color Palette
                      </h3>
                      <p className="font-type text-[11px] text-[#d4d4d4] mt-1 m-0">
                        Tint the distant pulsing nebula wisps across the pure black starry sky without affecting the obsidian background.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-2 bg-[#171717] border border-[#facc15]/45 px-3 py-1.5 font-type text-[11px] font-bold uppercase">
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-white/80"
                        style={{ backgroundColor: nebulaColor }}
                      />
                      <span>{nebulaColor}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {NEBULA_PRESETS.map((preset) => {
                      const isActive =
                        preset.hex.toLowerCase() === nebulaColor.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={nebulaBusy}
                          onClick={async () => {
                            if (!authenticated || nebulaBusy) return;
                            setNebulaBusy(true);
                            setDeskError('');
                            try {
                              let nextHex = preset.hex;
                              if (hasServerAuth || !cloudReady) {
                                const res = await adminFetch('/api/admin/nebula-color', sessionToken, {
                                  method: 'PUT',
                                  headers: {
                                    'Content-Type': 'application/json',
                                  },
                                  body: JSON.stringify({ nebulaColor: preset.hex }),
                                });
                                const data = (await res.json()) as {
                                  nebulaColor?: string;
                                  error?: string;
                                };
                                if (!res.ok) {
                                  if (res.status === 401 && !cloudReady) clearAdminSession();
                                  if (!cloudReady) {
                                    setDeskError(data.error || 'Could not update nebula color.');
                                    return;
                                  }
                                } else if (data.nebulaColor) {
                                  nextHex = data.nebulaColor;
                                }
                              }
                              if (cloudReady) {
                                await savePublicSiteConfigToFirestore(firebaseUser, {
                                  nebulaColor: nextHex,
                                });
                              }
                              setNebulaPickerHex(nextHex);
                              soundEngine.playCelestialChime();
                              onPublicStateUpdated({ nebulaColor: nextHex });
                              showBanner(`Nebula wisps tuned to ${preset.name} (${nextHex})`);
                            } catch {
                              setDeskError('Network error updating nebula palette.');
                            } finally {
                              setNebulaBusy(false);
                            }
                          }}
                          className={`p-2.5 border text-left cursor-pointer flex items-center gap-2.5 transition-colors ${
                            isActive
                              ? 'bg-[#1f1f1f] border-[#facc15] shadow-[0_0_12px_rgba(250,204,21,0.25)]'
                              : 'bg-[#121212] border-white/20 hover:border-white/55'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-8 h-8 rounded-full shrink-0 border border-white/40"
                            style={{
                              background: `radial-gradient(circle, ${preset.hex} 0%, rgba(0,0,0,0.9) 76%)`,
                            }}
                          />
                          <span className="min-w-0">
                            <span className="block font-hand font-bold text-xl leading-none text-[#fffefa]">
                              {preset.name}
                            </span>
                            <span className="block font-type text-[9px] text-[#a3a3a3] mt-0.5 truncate">
                              {preset.subtitle}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Hex Color + Live Miniature Sky Preview */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                    <div className="flex items-center gap-2.5">
                      <label className="flex items-center gap-2 font-type text-[11px] font-bold uppercase text-[#d4d4d4]">
                        <span>Custom Color:</span>
                        <input
                          type="color"
                          value={nebulaPickerHex}
                          onChange={(e) => setNebulaPickerHex(e.target.value)}
                          className="w-9 h-8 bg-black border border-white/50 p-0.5 cursor-pointer"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={nebulaBusy}
                        onClick={async () => {
                          if (!authenticated || nebulaBusy) return;
                          setNebulaBusy(true);
                          setDeskError('');
                          try {
                            let nextHex = nebulaPickerHex;
                            if (hasServerAuth || !cloudReady) {
                              const res = await adminFetch('/api/admin/nebula-color', sessionToken, {
                                method: 'PUT',
                                headers: {
                                  'Content-Type': 'application/json',
                                },
                                body: JSON.stringify({ nebulaColor: nebulaPickerHex }),
                              });
                              const data = (await res.json()) as {
                                nebulaColor?: string;
                                error?: string;
                              };
                              if (!res.ok) {
                                if (res.status === 401 && !cloudReady) clearAdminSession();
                                if (!cloudReady) {
                                  setDeskError(data.error || 'Could not update nebula color.');
                                  return;
                                }
                              } else if (data.nebulaColor) {
                                nextHex = data.nebulaColor;
                              }
                            }
                            if (cloudReady) {
                              await savePublicSiteConfigToFirestore(firebaseUser, {
                                nebulaColor: nextHex,
                              });
                            }
                            soundEngine.playCelestialChime();
                            onPublicStateUpdated({ nebulaColor: nextHex });
                            showBanner(`Custom nebula palette applied (${nextHex})`);
                          } catch {
                            setDeskError('Network error updating nebula color.');
                          } finally {
                            setNebulaBusy(false);
                          }
                        }}
                        className="bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                      >
                        Apply Hex
                      </button>
                    </div>

                    <div
                      aria-hidden="true"
                      className="h-10 w-36 bg-black border border-white/25 relative overflow-hidden flex items-center justify-center"
                    >
                      <span
                        className="w-24 h-10 rounded-full blur-md"
                        style={{
                          background: `radial-gradient(ellipse, color-mix(in srgb, ${nebulaColor} 36%, transparent) 0%, transparent 72%)`,
                        }}
                      />
                      <span className="relative font-type text-[9px] uppercase tracking-widest text-white/80">
                        Sky Wisp
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: VIRTUAL INKWELL (--custom-ink-color) */}
            {activeTab === 'inkwell' && authenticated && (
              <VirtualInkwellAdmin
                sessionToken={sessionToken}
                hasServerAuth={hasServerAuth}
                firebaseUser={firebaseUser}
                activeInkColor={customInkColor}
                onInkColorChanged={(nextColor) => {
                  onPublicStateUpdated({ customInkColor: nextColor });
                }}
                onSessionExpired={clearAdminSession}
                onBanner={showBanner}
              />
            )}

            {/* TAB 5: VINTAGE MAILBOX, SIGNED GUESTBOOK CARDS & SECRET TELEGRAMS */}
            {activeTab === 'mailbox' && authenticated && (
              <VintageMailboxAdmin
                sessionToken={sessionToken}
                hasServerAuth={hasServerAuth}
                firebaseUser={firebaseUser}
                messages={mailboxMessages}
                guestbookNotes={guestbookNotes}
                guestbookActivity={guestbookActivity}
                guestbookLocked={guestbookLockedLocal}
                guestbookLockBusy={guestbookLockBusy}
                onToggleGuestbookLock={handleToggleGuestbookLock}
                onHostViewedNote={(note) => {
                  void handleMarkGuestbookHostSeen(note);
                }}
                onMessagesChanged={(nextAll, nextPublic) => {
                  setMailboxMessages(nextAll);
                  onPublicStateUpdated({ publicMailbox: nextPublic });
                }}
                onGuestbookChanged={(nextNotes) => {
                  setGuestbookNotes(nextNotes);
                  onPublicStateUpdated({ guestbookNotes: nextNotes });
                }}
                onSessionExpired={clearAdminSession}
                onBanner={showBanner}
              />
            )}

            {/* TAB 5: SECURITY & RESET CHECKPOINTS FROM ZERO */}
            {activeTab === 'reset' && (
              <div className="space-y-4">
                {/* Host Vault Security & Passcode Rotation */}
                <div className="border-2 border-[#0a0a0a] p-4 bg-[#fffefa] space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
                    <div>
                      <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#991b1b] block">
                        Host Authentication · HS256 JWT &amp; Server Session
                      </span>
                      <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5">
                        Vault Passcode &amp; Active Sessions
                      </h3>
                    </div>
                    <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2.5 py-1">
                      {usingEnvPasscode
                        ? 'Env Secret Active'
                        : 'Server-Hashed Passcode'}
                    </span>
                  </div>

                  <p className="font-type text-[11px] text-[#525252] m-0 leading-relaxed">
                    Protected by signed HS256 JWT + server-side session registry + HttpOnly cookies. Sessions expire after 4 hours, failed logins lock after 5 attempts per 15 minutes, and tokens are never written to browser storage.
                  </p>

                  <div className="bg-[#f5f3ed] border border-[#0a0a0a]/40 p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="font-type text-[11px] text-[#0a0a0a] space-y-0.5">
                      <div>
                        <span className="font-bold uppercase tracking-wider text-[10px] text-[#991b1b]">
                          Active Server Session:{' '}
                        </span>
                        <span className="font-bold">
                          {adminSession?.sid ? `Verified (${adminSession.sid.slice(0, 8)}…)` : 'Verified Active'}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#525252]">
                        {adminSession?.authScheme || 'JWT (HS256) + Server Session'}
                        {adminSession?.expiresAt
                          ? ` · Expires ${new Date(adminSession.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={sessionCheckBusy}
                      onClick={handleVerifyServerSession}
                      className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                    >
                      {sessionCheckBusy ? 'Verifying...' : 'Verify Server Session ✓'}
                    </button>
                  </div>

                  {usingEnvPasscode ? (
                    <div className="space-y-2.5">
                      <div className="bg-[#fefce8] border border-[#0a0a0a]/40 p-3 font-type text-[11px] text-[#0a0a0a]">
                        Your Host Passcode is locked to the server <strong>ADMIN_PASSCODE</strong> secret in Settings → Secrets. Update it there anytime to rotate access.
                      </div>
                      <button
                        type="button"
                        onClick={handleLockVault}
                        className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                      >
                        Revoke Active Sessions &amp; Lock Vault 🔒
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleChangePasscode} className="space-y-2.5 bg-[#f5f3ed] border border-[#0a0a0a]/35 p-3">
                      <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] block">
                        Change Host Passcode (Revokes Older Sessions)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="password"
                          value={currentPasscodeInput}
                          onChange={(e) => setCurrentPasscodeInput(e.target.value)}
                          placeholder="Current passcode"
                          autoComplete="current-password"
                          required
                          className="bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                        />
                        <input
                          type="password"
                          value={newPasscodeInput}
                          onChange={(e) => setNewPasscodeInput(e.target.value)}
                          placeholder="New (8+ chars, A-z & 0-9)"
                          autoComplete="new-password"
                          minLength={8}
                          required
                          className="bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                        />
                        <input
                          type="password"
                          value={confirmNewPasscodeInput}
                          onChange={(e) => setConfirmNewPasscodeInput(e.target.value)}
                          placeholder="Confirm new passcode"
                          autoComplete="new-password"
                          minLength={8}
                          required
                          className="bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
                        />
                      </div>
                      {passcodeRotateErr && (
                        <p className="font-type text-[11px] font-bold text-[#dc2626] m-0">
                          {passcodeRotateErr}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={passcodeRotateBusy}
                          className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                        >
                          {passcodeRotateBusy ? 'Updating...' : 'Update Passcode →'}
                        </button>
                        <button
                          type="button"
                          onClick={handleLockVault}
                          className="bg-white hover:bg-[#fef2f2] text-[#991b1b] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                        >
                          Revoke Sessions &amp; Lock Vault 🔒
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#dc2626]">
                      Current Road Progress
                    </span>
                    <span className="bg-[#0a0a0a] text-[#facc15] font-type text-xs font-bold px-2.5 py-0.5 tabular-nums">
                      {unlockedDaysCount} / 12 UNLOCKED
                    </span>
                  </div>
                  <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a]">
                    Reset all 12 road checkpoints back to zero so every door starts locked again from {formatCheckpointPrefix(countdownModeInput)} 12.
                  </p>
                </div>

                <div className="border-2 border-[#0a0a0a] p-4 bg-[#fffefa] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2">
                    <div>
                      <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b] block">
                        Single Checkpoint Reset · {countdownModeInput === '12-hour' ? 'Hours 1–12' : 'Days 1–12'}
                      </span>
                      <h3 className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] mt-0.5">
                        Reset a Specific Card
                      </h3>
                    </div>
                    <select
                      aria-label="Select checkpoint to reset"
                      value={singleResetDay}
                      onChange={(e) => {
                        setSingleResetDay(Number(e.target.value));
                        setConfirmSingleCardErase(false);
                      }}
                      className="bg-white border-2 border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs font-bold"
                    >
                      {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((d) => (
                        <option key={d} value={d}>
                          {formatCheckpointPrefix(countdownModeInput)} {d} {unlockedMap[d] ? '(Unlocked)' : '(Locked)'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="font-type text-[11px] text-[#525252] m-0 leading-relaxed">
                    Re-lock a single card to test entering its code again (keeps your saved content &amp; code), or completely erase that one card without touching the other 11 doors.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={singleCardResetBusy}
                      onClick={() => handleResetSingleCard(singleResetDay, 'progress')}
                      className="flex-1 min-w-[200px] bg-[#fef08a] hover:bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2 px-3 cursor-pointer"
                    >
                      {singleCardResetBusy
                        ? 'Updating...'
                        : `↻ Re-lock ${formatCheckpointPrefix(countdownModeInput)} ${singleResetDay} (Keep Code)`}
                    </button>
                    {!confirmSingleCardErase ? (
                      <button
                        type="button"
                        disabled={singleCardResetBusy}
                        onClick={() => setConfirmSingleCardErase(true)}
                        className="bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] border-2 border-[#991b1b] font-ui font-extrabold text-xs uppercase tracking-wider py-2 px-3 cursor-pointer"
                      >
                        Erase {formatCheckpointPrefix(countdownModeInput)} {singleResetDay}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={singleCardResetBusy}
                          onClick={() => handleResetSingleCard(singleResetDay, 'all')}
                          className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-2 cursor-pointer"
                        >
                          Confirm Erase {formatCheckpointPrefix(countdownModeInput)} {singleResetDay}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSingleCardErase(false)}
                          className="bg-white border-2 border-[#0a0a0a] font-type text-[11px] px-3 py-2 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border-2 border-[#0a0a0a] p-4 bg-white flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-hand font-bold text-2xl leading-none">
                        Reset Progress Only (0 / 12)
                      </h3>
                      <p className="font-type text-[11px] text-[#525252] mt-1.5 leading-relaxed">
                        Clears all unlocked checkpoint stamps back to zero across browsers while keeping your custom checkpoint codes intact.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={resetBusy}
                      onClick={() => handleResetCheckpoints('progress')}
                      className="w-full bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[42px]"
                    >
                      {resetBusy ? 'Resetting...' : 'Reset Checkpoints to 0 →'}
                    </button>
                  </div>

                  <div className="border-2 border-[#0a0a0a] p-4 bg-[#fef2f2] flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-hand font-bold text-2xl leading-none text-[#991b1b]">
                        Full Factory Reset
                      </h3>
                      <p className="font-type text-[11px] text-[#525252] mt-1.5 leading-relaxed">
                        Resets unlocked progress to 0 / 12 AND clears all custom checkpoint codes from the host vault.
                      </p>
                    </div>
                    {!confirmFullReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmFullReset(true)}
                        className="w-full bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer min-h-[42px]"
                      >
                        Reset Progress + Codes
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={resetBusy}
                          onClick={() => handleResetCheckpoints('all')}
                          className="flex-1 bg-[#7f1d1d] text-white border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase py-2 cursor-pointer"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmFullReset(false)}
                          className="bg-white border-2 border-[#0a0a0a] font-type text-[11px] px-3 py-2 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {onChangeDaysLeft && typeof daysLeft === 'number' && (
                  <div className="border-2 border-[#0a0a0a] p-4 bg-[#f5f3ed] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-hand font-bold text-2xl leading-none">
                          Host Preview Controls
                        </h3>
                        <p className="font-type text-[11px] text-[#525252] mt-1">
                          Test any countdown {countdownModeInput === '12-hour' ? 'hour' : 'day'} or open the birthday surprise directly ({formatOpenWait(daysLeft, countdownModeInput)} left).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onToggleCreatorBar && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPaperTap();
                              onToggleCreatorBar();
                            }}
                            className="bg-white text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                          >
                            {showCreatorBar ? 'Hide Preview Bar' : 'Show Preview Bar'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            onChangeDaysLeft(0);
                          }}
                          className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                        >
                          Jump to Birthday ({countdownModeInput === '12-hour' ? '0h' : '0d'})
                        </button>
                        {onEnterFilm && !enteredFilm && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onEnterFilm();
                            }}
                            className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                          >
                            Open Surprise →
                          </button>
                        )}
                      </div>
                    </div>

                    {onChangeConfettiIntensity && (
                      <div className="border-t border-dashed border-[#0a0a0a]/30 pt-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="admin-confetti-preview-slider"
                            className="font-type text-xs font-bold uppercase tracking-wider text-[#0a0a0a]"
                          >
                            Confetti Intensity
                          </label>
                          <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase px-2 py-0.5 tabular-nums">
                            {confettiIntensity} particles
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            id="admin-confetti-preview-slider"
                            type="range"
                            min={MIN_CONFETTI_COUNT}
                            max={MAX_CONFETTI_COUNT}
                            step={4}
                            value={confettiIntensity}
                            aria-label="Confetti Intensity Preview"
                            onChange={(e) => {
                              onChangeConfettiIntensity(Number(e.target.value));
                            }}
                            className="flex-1 min-w-[160px] accent-[#dc2626] cursor-pointer"
                          />
                          {onPreviewConfetti && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playUnlockChime();
                                onPreviewConfetti();
                                showBanner(
                                  `Previewing ${confettiIntensity} confetti particles!`
                                );
                              }}
                              className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                            >
                              ✦ Preview Burst
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {guestbookPrintOpen && (
        <Suspense fallback={null}>
          <GuestbookPrintModal
            open={guestbookPrintOpen}
            onClose={() => setGuestbookPrintOpen(false)}
            notes={guestbookNotes}
            onBanner={showBanner}
          />
        </Suspense>
      )}

      <GlobalMediaPickerModal
        open={day12LibraryOpen}
        onClose={() => setDay12LibraryOpen(false)}
        assets={mediaLibrary}
        allowedKinds={day12Type === 'reel' ? ['video'] : ['photo', 'video']}
        defaultUsageFilter="Road Day"
        heading={`Select Media for ${countdownModeInput === '12-hour' ? 'Hour 12' : 'Day 12'} Reveal`}
        onSelectAsset={(asset) => {
          setDay12MediaUrl(asset.mediaUrl);
          showBanner(`Selected "${asset.title}" for ${formatCheckpointPrefix(countdownModeInput)} 12!`);
        }}
      />

      <GlobalMediaPickerModal
        open={openingPhotoLibraryOpen}
        onClose={() => setOpeningPhotoLibraryOpen(false)}
        assets={mediaLibrary}
        allowedKinds={['photo']}
        defaultUsageFilter="General Gallery"
        heading="Select Opening Desk Polaroid Photo"
        onSelectAsset={(asset) => {
          setOpeningPhotoInput(asset.mediaUrl);
          showBanner(`Selected "${asset.title}" for Opening Polaroid — click Save Polaroid to publish!`);
        }}
      />
    </div>
  );
}
