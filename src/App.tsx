import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Contrast } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AdminTab } from './components/AdminPanelModal';
import { adminFetch, type AdminSessionInfo } from './lib/adminAuth';
import { isVerifiedHostFirebaseUser } from './lib/hostAllowlist';
import type {
  HostCheckpointDraft,
  PublicSiteSnapshot,
  PublicUnlockRecord,
} from './lib/firestoreStore';
import { loadHostDraftBackup } from './lib/hostDraftBackup';
import { DeferredViewportSection } from './components/DeferredViewportSection';
import { DeskLockScreen } from './components/DeskLockScreen';
import { DustMotesOverlay } from './components/DustMotesOverlay';
import { BirthdayInkBlotCard } from './components/BirthdayInkBlotCard';
import { MidnightWishComposer } from './components/MidnightWishComposer';
import { clearDailyFortunes } from './components/DailyFortune';
import { GuestbookReadTimeBadge } from './components/GuestbookReadTimeBadge';
import { PageSectionHeading } from './components/PageSectionHeading';
import { PaperStainDripLayer } from './components/PaperStainDripLayer';
import { PaperTearDivider } from './components/PaperMotifs';
import type { NavigationTabId } from './components/RoadKeepsakeHub';
import { SoundMoodSelector } from './components/SoundMoodSelector';
import { StarryNightSky } from './components/StarryNightSky';
import { TwelveDayRoad } from './components/TwelveDayRoad';
import { CONFIG } from './config';
import {
  computeBirthdayCountdown,
  DEFAULT_COUNTDOWN_MODE,
  type CountdownMode,
} from './lib/countdown';
import {
  clearCardLocalProgress,
  clearUnlockedMap,
  loadBrokenWaxSeals,
  loadCardResetVersions,
  loadCompletedMiniGameDays,
  loadFinalVaultReward,
  loadMoonDiary,
  loadResetVersion,
  loadSolvedQuizDays,
  loadUnlockedMap,
  saveBrokenWaxSeals,
  saveCardResetVersions,
  saveCompletedMiniGameDays,
  saveFinalVaultReward,
  saveMoonDiary,
  saveResetVersion,
  saveSolvedQuizDays,
  saveUnlockedMap,
  type EncryptedMystery,
  type FinalVaultPublicConfig,
  type FinalVaultRewardPayload,
  type MoonDiaryEntry,
  type MysteryPayload,
} from './lib/crypto';
import {
  clampConfettiCount,
  loadConfettiCount,
  saveConfettiCount,
} from './lib/confetti';
import {
  loadSavedSoundMood,
  soundEngine,
  type SoundMood,
} from './lib/sound';
import {
  buildDeskCssValue,
  type DeskBackgroundConfig,
} from './lib/deskTextures';
import type { StoryShareInput } from './components/SecretTelegramToast';
import type { ReelCheckpointItem } from './components/InstagramReelViewer';
import {
  loadSeenMailboxIds,
  markMailboxIdsSeen,
  type MailboxMessage,
  type SecretTelegramMessage,
} from './lib/mailbox';
import {
  applyCustomInkCss,
  DEFAULT_CUSTOM_INK_COLOR,
  mergeGuestbookNotes,
  type GuestbookNote,
} from './lib/guestbook';
import {
  applyNebulaColorCss,
  DEFAULT_NEBULA_COLOR,
} from './lib/constellations';
import {
  CUSTOM_STICKERS_EVENT,
  CustomPngSticker,
  loadCustomStickers,
  setServerStickers,
} from './lib/stickers';
import {
  insideMediaListToMap,
  mergeInsideMediaMaps,
  resolveInsideProfileAndFinale,
  type InsideMediaEntry,
} from './lib/insideMedia';
import {
  inspectAttrs,
  type AdminInspectTarget,
  type InspectFocusRequest,
} from './lib/adminInspect';

const AdminPanelModal = lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({
    default: m.AdminPanelModal,
  }))
);
const BirthdayFilm = lazy(() =>
  import('./components/BirthdayFilm').then((m) => ({
    default: m.BirthdayFilm,
  }))
);
const BirthdayGiftReveal = lazy(() =>
  import('./components/BirthdayGiftReveal').then((m) => ({
    default: m.BirthdayGiftReveal,
  }))
);
const BirthdayPhotoCarousel = lazy(() =>
  import('./components/BirthdayPhotoCarousel').then((m) => ({
    default: m.BirthdayPhotoCarousel,
  }))
);
const ConstellationJournal = lazy(() =>
  import('./components/ConstellationJournal').then((m) => ({
    default: m.ConstellationJournal,
  }))
);
const GuestbookSection = lazy(() =>
  import('./components/GuestbookSection').then((m) => ({
    default: m.GuestbookSection,
  }))
);
const HostInspectOverlay = lazy(() =>
  import('./components/HostInspectOverlay').then((m) => ({
    default: m.HostInspectOverlay,
  }))
);
const InstagramReelViewer = lazy(() =>
  import('./components/InstagramReelViewer').then((m) => ({
    default: m.InstagramReelViewer,
  }))
);
const RoadKeepsakeHub = lazy(() =>
  import('./components/RoadKeepsakeHub').then((m) => ({
    default: m.RoadKeepsakeHub,
  }))
);
const ShareToStoryModal = lazy(() =>
  import('./components/ShareToStoryModal').then((m) => ({
    default: m.ShareToStoryModal,
  }))
);
const CreatorBar = lazy(() =>
  import('./components/CreatorBar').then((m) => ({
    default: m.CreatorBar,
  }))
);
const PaperCursorLayer = lazy(() =>
  import('./components/PaperCursorLayer').then((m) => ({
    default: m.PaperCursorLayer,
  }))
);
const QuillInkCursorLayer = lazy(() =>
  import('./components/QuillInkCursorLayer').then((m) => ({
    default: m.QuillInkCursorLayer,
  }))
);
const SecretTelegramToast = lazy(() =>
  import('./components/SecretTelegramToast').then((m) => ({
    default: m.SecretTelegramToast,
  }))
);

let firebaseSyncPromise: Promise<typeof import('./lib/firebaseSync')> | null =
  null;
function getFirebaseSync() {
  if (!firebaseSyncPromise) {
    firebaseSyncPromise = import('./lib/firebaseSync');
  }
  return firebaseSyncPromise;
}

const LIVE_BIRTHDAY_STORAGE_KEY = 'tfy-live-birthday-date-v1';
const COUNTDOWN_MODE_STORAGE_KEY = 'tfy-countdown-mode-v1';
const MIDNIGHT_WISH_ENABLED_STORAGE_KEY = 'tfy-midnight-wish-enabled-v1';
const GUESTBOOK_LOCKED_STORAGE_KEY = 'tfy-guestbook-locked-v1';
const JOURNAL_LOCKED_STORAGE_KEY = 'tfy-journal-locked-v1';
const MAIN_FILM_UNLOCKED_STORAGE_KEY = 'tfy-main-film-unlocked-v1';

function loadSavedMainFilmUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MAIN_FILM_UNLOCKED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMainFilmUnlockedLocal(unlocked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MAIN_FILM_UNLOCKED_STORAGE_KEY,
      unlocked ? '1' : '0'
    );
  } catch {
    // Ignore storage failure
  }
}

function loadSavedCountdownMode(): CountdownMode {
  return DEFAULT_COUNTDOWN_MODE;
}

function saveCountdownModeLocal(mode: CountdownMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COUNTDOWN_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage failure
  }
}

function loadSavedGuestbookLocked(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(GUESTBOOK_LOCKED_STORAGE_KEY);
    return saved === null ? true : saved === '1';
  } catch {
    return true;
  }
}

function saveGuestbookLockedLocal(locked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUESTBOOK_LOCKED_STORAGE_KEY, locked ? '1' : '0');
  } catch {
    // Ignore storage failure
  }
}

function loadSavedJournalLocked(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(JOURNAL_LOCKED_STORAGE_KEY);
    return saved === null ? true : saved === '1';
  } catch {
    return true;
  }
}

function saveJournalLockedLocal(locked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JOURNAL_LOCKED_STORAGE_KEY, locked ? '1' : '0');
  } catch {
    // Ignore storage failure
  }
}

function loadSavedMidnightWishEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MIDNIGHT_WISH_ENABLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMidnightWishEnabledLocal(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MIDNIGHT_WISH_ENABLED_STORAGE_KEY,
      enabled ? '1' : '0'
    );
  } catch {
    // Ignore storage failure
  }
}

function loadSavedBirthdayDate(): string {
  if (typeof window === 'undefined') return CONFIG.BIRTHDAY;
  try {
    const saved = window.localStorage.getItem(LIVE_BIRTHDAY_STORAGE_KEY);
    if (saved && !Number.isNaN(new Date(saved).getTime())) {
      return saved;
    }
  } catch {
    // Ignore storage failure
  }
  return CONFIG.BIRTHDAY;
}

function saveBirthdayDateLocal(dateIso: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (dateIso) {
      window.localStorage.setItem(LIVE_BIRTHDAY_STORAGE_KEY, dateIso);
    } else {
      window.localStorage.removeItem(LIVE_BIRTHDAY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failure
  }
}

const PUBLIC_SITE_CACHE_KEY = 'tfy-public-site-cache-v1';

interface CachedPublicSiteState {
  birthdayDate?: string | null;
  countdownMode?: CountdownMode;
  day12Mode?: 'public' | 'code' | 'unset';
  day12Public?: MysteryPayload | null;
  finalVaultPublic?: FinalVaultPublicConfig | null;
  checkpointOverrides?: EncryptedMystery[];
  deskBackground?: DeskBackgroundConfig | null;
  openingPhotoUrl?: string | null;
  insideMedia?: InsideMediaEntry[];
  customInkColor?: string;
  nebulaColor?: string;
  mainFilmUnlocked?: boolean;
  updatedAt?: number;
}

function loadCachedPublicSiteState(): CachedPublicSiteState {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PUBLIC_SITE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CachedPublicSiteState;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCachedPublicSiteState(patch: Partial<CachedPublicSiteState>): void {
  if (typeof window === 'undefined') return;
  try {
    const cur = loadCachedPublicSiteState();
    const next: CachedPublicSiteState = {
      ...cur,
      ...patch,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(PUBLIC_SITE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failure
  }
}

function clearCachedPublicSiteState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PUBLIC_SITE_CACHE_KEY);
  } catch {
    // Ignore storage failure
  }
}

function computeRealCountdown(
  birthdayIso: string,
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
) {
  return computeBirthdayCountdown(birthdayIso, Date.now(), mode);
}

export default function App() {
  const initialPublicCache = useMemo(() => loadCachedPublicSiteState(), []);
  const initialCountdownMode: CountdownMode = DEFAULT_COUNTDOWN_MODE;
  const [countdownMode, setCountdownMode] = useState<CountdownMode>(
    () => initialCountdownMode
  );
  const [birthdayIso, setBirthdayIso] = useState<string>(() =>
    loadSavedBirthdayDate()
  );
  const [day12Public, setDay12Public] = useState<MysteryPayload | null>(
    () => initialPublicCache.day12Public ?? null
  );
  const [finalVaultPublic, setFinalVaultPublic] =
    useState<FinalVaultPublicConfig | null>(
      () => initialPublicCache.finalVaultPublic ?? null
    );
  const [unlockedVaultReward, setUnlockedVaultReward] =
    useState<FinalVaultRewardPayload | null>(() => loadFinalVaultReward());
  const [solvedQuizDays, setSolvedQuizDays] = useState<Record<number, boolean>>(
    () => loadSolvedQuizDays()
  );
  const [completedMiniGameDays, setCompletedMiniGameDays] = useState<
    Record<number, boolean>
  >(() => loadCompletedMiniGameDays());
  const [midnightWishEnabled, setMidnightWishEnabled] = useState<boolean>(() =>
    loadSavedMidnightWishEnabled()
  );
  const [guestbookLocked, setGuestbookLocked] = useState<boolean>(() =>
    loadSavedGuestbookLocked()
  );
  const [journalLocked, setJournalLocked] = useState<boolean>(() =>
    loadSavedJournalLocked()
  );
  const [mainFilmUnlocked, setMainFilmUnlocked] = useState<boolean>(() =>
    typeof initialPublicCache.mainFilmUnlocked === 'boolean'
      ? initialPublicCache.mainFilmUnlocked
      : loadSavedMainFilmUnlocked()
  );
  const [openingPhotoUrl, setOpeningPhotoUrl] = useState<string | null>(
    () => initialPublicCache.openingPhotoUrl ?? null
  );
  const [insideMedia, setInsideMedia] = useState<
    Record<string, InsideMediaEntry>
  >(() => insideMediaListToMap(initialPublicCache.insideMedia));
  const [realTime, setRealTime] = useState(() =>
    computeRealCountdown(loadSavedBirthdayDate(), initialCountdownMode)
  );
  const [demoDaysLeft, setDemoDaysLeft] = useState<number | null>(null);
  const [enteredFilm, setEnteredFilm] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [unlockedMap, setUnlockedMap] = useState<Record<number, MysteryPayload>>(
    () => loadUnlockedMap()
  );
  const [checkpointOverrides, setCheckpointOverrides] = useState<
    EncryptedMystery[]
  >(() =>
    Array.isArray(initialPublicCache.checkpointOverrides)
      ? initialPublicCache.checkpointOverrides
      : []
  );
  const [customStickers, setCustomStickers] = useState<CustomPngSticker[]>(() =>
    loadCustomStickers()
  );
  const [deskBackground, setDeskBackground] =
    useState<DeskBackgroundConfig | null>(
      () => initialPublicCache.deskBackground ?? null
    );
  const [publicMailbox, setPublicMailbox] = useState<MailboxMessage[]>([]);
  const [seenMailboxIds, setSeenMailboxIds] = useState<string[]>(() =>
    loadSeenMailboxIds()
  );
  const [unlockedDispatches, setUnlockedDispatches] = useState<
    SecretTelegramMessage[]
  >([]);
  const [activeTelegram, setActiveTelegram] =
    useState<SecretTelegramMessage | null>(null);
  const [telegramDrawerOpen, setTelegramDrawerOpen] = useState(false);
  const [storySharePayload, setStorySharePayload] =
    useState<StoryShareInput | null>(null);
  const [activeReelDay, setActiveReelDay] = useState<number | null>(null);
  const [guestbookNotes, setGuestbookNotes] = useState<GuestbookNote[]>([]);
  const [guestbookCount, setGuestbookCount] = useState<number>(0);
  const [customInkColor, setCustomInkColor] = useState<string>(
    () => initialPublicCache.customInkColor || DEFAULT_CUSTOM_INK_COLOR
  );
  const [nebulaColor, setNebulaColor] = useState<string>(
    () => initialPublicCache.nebulaColor || DEFAULT_NEBULA_COLOR
  );
  const [resetVersion, setResetVersion] = useState<number>(() =>
    loadResetVersion()
  );
  const [brokenWaxSeals, setBrokenWaxSeals] = useState<Record<number, boolean>>(
    () => loadBrokenWaxSeals()
  );
  const [moonDiary, setMoonDiary] = useState<Record<number, MoonDiaryEntry>>(
    () => loadMoonDiary()
  );
  const [tideSyncEnabled, setTideSyncEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('tfy-tide-sync-v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [jumpToDayRequest, setJumpToDayRequest] = useState<{
    day: number;
    seq: number;
  } | null>(null);
  const [openTabRequest, setOpenTabRequest] = useState<{
    tab: NavigationTabId;
    seq: number;
  } | null>(null);
  const [muted, setMuted] = useState(false);
  const [soundMood, setSoundMood] = useState<SoundMood>(() =>
    loadSavedSoundMood()
  );
  const [confettiIntensity, setConfettiIntensity] = useState<number>(() =>
    loadConfettiCount()
  );
  const [previewConfettiKey, setPreviewConfettiKey] = useState(0);
  const previewConfettiTimerRef = useRef<number | null>(null);

  // Private Host Admin state (Requires BOTH verified Host Gmail via Firebase Auth AND Server Host Code JWT session)
  const [adminOpen, setAdminOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('admin') === '1';
  });
  const [hasServerAuth, setHasServerAuth] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [, setFirebaseAuthVersion] = useState(0);
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem('tfy-admin-jwt-session');
      } catch {
        // Ignore storage failure
      }
    }
    return null;
  });
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(
    null
  );
  const [hostWorkMode, setHostWorkMode] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [inspectFocusRequest, setInspectFocusRequest] =
    useState<InspectFocusRequest | null>(null);
  const [hostDrafts, setHostDrafts] = useState<Record<number, HostCheckpointDraft>>({});
  const [adminTargetTab, setAdminTargetTab] = useState<AdminTab | null>(null);
  const [adminTargetDay, setAdminTargetDay] = useState<number | null>(null);

  const firebaseAdmin = isVerifiedHostFirebaseUser(firebaseUser);
  const adminAuthenticated = hasServerAuth;
  const hostUnlockAll = adminAuthenticated && hostWorkMode;

  useEffect(() => {
    if (!hostUnlockAll) {
      setInspectMode(false);
    }
  }, [hostUnlockAll]);

  const [forceMountBelowFold, setForceMountBelowFold] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return ['#section-carousel', '#section-gift', '#section-guestbook', '#section-journal', '#section-road'].includes(
      window.location.hash
    );
  });
  const [isDesktopFinePointer, setIsDesktopFinePointer] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
  });

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (!mq) return;
    const sync = () => setIsDesktopFinePointer(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const [showCreatorBar, setShowCreatorBar] = useState(() => {
    if (typeof window === 'undefined') return CONFIG.DEMO_MODE;
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === '1') return true;
    return CONFIG.DEMO_MODE && params.get('live') !== '1';
  });

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [highContrastMode, setHighContrastMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('tfy-high-contrast-v1') === '1';
    } catch {
      return false;
    }
  });

  // Sync .dark, .high-contrast on <html> and update --desk / --desk-tint dynamically across the app
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.classList.toggle('high-contrast', highContrastMode);
    document.documentElement.setAttribute(
      'data-high-contrast',
      highContrastMode ? 'true' : 'false'
    );
    const { deskBg, deskTint } = buildDeskCssValue(deskBackground, darkMode);
    document.documentElement.style.setProperty(
      '--desk',
      highContrastMode ? '#000000' : deskBg
    );
    document.documentElement.style.setProperty(
      '--desk-tint',
      highContrastMode ? '#000000' : deskTint
    );
  }, [darkMode, deskBackground, highContrastMode]);

  const handleToggleHighContrast = useCallback(() => {
    soundEngine.playPaperTap();
    setHighContrastMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('tfy-high-contrast-v1', next ? '1' : '0');
      } catch {
        // Ignore storage failure
      }
      return next;
    });
  }, []);

  // Sync Virtual Inkwell color via --custom-ink-color across the application
  useEffect(() => {
    applyCustomInkCss(customInkColor);
  }, [customInkColor]);

  // Sync Starry Sky nebula pulse color via --nebula-color across the application
  useEffect(() => {
    applyNebulaColorCss(nebulaColor);
  }, [nebulaColor]);

  // Sync custom sticker list events
  useEffect(() => {
    const syncStickers = () => setCustomStickers(loadCustomStickers());
    window.addEventListener(CUSTOM_STICKERS_EVENT, syncStickers);
    return () => window.removeEventListener(CUSTOM_STICKERS_EVENT, syncStickers);
  }, []);

  // Load & gently refresh shared public state (Cloud Firestore + server API)
  const knownMailboxIdsRef = useRef<Set<string>>(new Set());
  const knownCloudInsideKeysRef = useRef<Set<string>>(new Set());
  const publicStateRef = useRef<{
    day12Public: MysteryPayload | null;
    finalVaultPublic: FinalVaultPublicConfig | null;
    checkpointOverrides: EncryptedMystery[];
    openingPhotoUrl: string | null;
    deskBackground: DeskBackgroundConfig | null;
  }>({
    day12Public,
    finalVaultPublic,
    checkpointOverrides,
    openingPhotoUrl,
    deskBackground,
  });

  useEffect(() => {
    publicStateRef.current = {
      day12Public,
      finalVaultPublic,
      checkpointOverrides,
      openingPhotoUrl,
      deskBackground,
    };
  }, [day12Public, finalVaultPublic, checkpointOverrides, openingPhotoUrl, deskBackground]);

  useEffect(() => {
    let active = true;
    let inFlightFetch: Promise<void> | null = null;
    let pendingResyncSource: 'mount' | 'onSnapshot' | 'poll' | null = null;
    let lastFetchCompletedAt = 0;
    let latestServerData: (PublicSiteSnapshot & { guestbookCount?: number }) | null =
      null;
    let latestCloudData: PublicSiteSnapshot | null = null;

    const applyMergedSnapshot = (
      serverData: (PublicSiteSnapshot & { guestbookCount?: number }) | null,
      cloudData: PublicSiteSnapshot | null
    ) => {
      if (!active || (!serverData && !cloudData)) return;

        const mergedResetVer = Math.max(
          serverData?.resetVersion || 0,
          cloudData?.resetVersion || 0
        );
        const localResetVer = loadResetVersion();
        const wasRemotelyReset = localResetVer > 0 && mergedResetVer > localResetVer;

        const mergedCardResetVersions: Record<string, number> = {
          ...(serverData?.cardResetVersions ?? {}),
        };
        for (const [k, v] of Object.entries(cloudData?.cardResetVersions ?? {})) {
          if (typeof v === 'number' && v > (mergedCardResetVersions[k] ?? 0)) {
            mergedCardResetVersions[k] = v;
          }
        }
        const localCardResetVersions = loadCardResetVersions();
        const newlyResetDays: number[] = [];
        for (let d = 1; d <= 12; d++) {
          const remoteCardVer = mergedCardResetVersions[String(d)] || 0;
          const localCardVer = localCardResetVersions[String(d)] || 0;
          if (remoteCardVer > localCardVer) {
            newlyResetDays.push(d);
            localCardResetVersions[String(d)] = remoteCardVer;
          }
        }
        if (newlyResetDays.length > 0 && !wasRemotelyReset) {
          for (const d of newlyResetDays) {
            clearCardLocalProgress(d);
          }
          saveCardResetVersions(localCardResetVersions);
          setUnlockedMap((prev) => {
            const next = { ...prev };
            for (const d of newlyResetDays) delete next[d];
            return next;
          });
          setBrokenWaxSeals((prev) => {
            const next = { ...prev };
            for (const d of newlyResetDays) delete next[d];
            return next;
          });
          setSolvedQuizDays((prev) => {
            const next = { ...prev };
            for (const d of newlyResetDays) delete next[d];
            return next;
          });
          setCompletedMiniGameDays((prev) => {
            const next = { ...prev };
            for (const d of newlyResetDays) delete next[d];
            return next;
          });
        }

        const mergedCountdownMode: CountdownMode = DEFAULT_COUNTDOWN_MODE;
        const effectiveMode = mergedCountdownMode;
        setCountdownMode(mergedCountdownMode);
        saveCountdownModeLocal(mergedCountdownMode);
        saveCachedPublicSiteState({ countdownMode: mergedCountdownMode });

        const mergedBirthdayDate =
          cloudData?.birthdayDate ?? serverData?.birthdayDate;
        if (mergedBirthdayDate) {
          saveBirthdayDateLocal(mergedBirthdayDate);
          setBirthdayIso(mergedBirthdayDate);
          setRealTime(computeRealCountdown(mergedBirthdayDate, effectiveMode));
          saveCachedPublicSiteState({ birthdayDate: mergedBirthdayDate });
        } else if (wasRemotelyReset) {
          saveBirthdayDateLocal(null);
          setBirthdayIso(CONFIG.BIRTHDAY);
          setRealTime(computeRealCountdown(CONFIG.BIRTHDAY, effectiveMode));
        } else if (mergedCountdownMode) {
          setRealTime(computeRealCountdown(loadSavedBirthdayDate(), effectiveMode));
        }

        const mergedMidnightWish =
          typeof cloudData?.midnightWishEnabled === 'boolean'
            ? cloudData.midnightWishEnabled
            : serverData?.midnightWishEnabled;
        if (typeof mergedMidnightWish === 'boolean') {
          setMidnightWishEnabled(mergedMidnightWish);
          saveMidnightWishEnabledLocal(mergedMidnightWish);
        }

        const mergedGuestbookLocked =
          typeof cloudData?.guestbookLocked === 'boolean'
            ? cloudData.guestbookLocked
            : serverData?.guestbookLocked;
        if (typeof mergedGuestbookLocked === 'boolean') {
          setGuestbookLocked(mergedGuestbookLocked);
          saveGuestbookLockedLocal(mergedGuestbookLocked);
        }

        const mergedJournalLocked =
          typeof cloudData?.journalLocked === 'boolean'
            ? cloudData.journalLocked
            : serverData?.journalLocked;
        if (typeof mergedJournalLocked === 'boolean') {
          setJournalLocked(mergedJournalLocked);
          saveJournalLockedLocal(mergedJournalLocked);
        }

        const mergedMainFilmUnlocked =
          typeof cloudData?.mainFilmUnlocked === 'boolean'
            ? cloudData.mainFilmUnlocked
            : serverData?.mainFilmUnlocked;
        if (typeof mergedMainFilmUnlocked === 'boolean') {
          setMainFilmUnlocked(mergedMainFilmUnlocked);
          saveMainFilmUnlockedLocal(mergedMainFilmUnlocked);
          saveCachedPublicSiteState({ mainFilmUnlocked: mergedMainFilmUnlocked });
        } else if (wasRemotelyReset) {
          setMainFilmUnlocked(false);
          saveMainFilmUnlockedLocal(false);
          saveCachedPublicSiteState({ mainFilmUnlocked: false });
        }

        const hasExplicitCloudOpening = Boolean(cloudData && 'openingPhotoUrl' in cloudData);
        const hasExplicitServerOpening = Boolean(serverData && 'openingPhotoUrl' in serverData);
        const mergedOpeningPhoto =
          cloudData && typeof cloudData.openingPhotoUrl === 'string' && cloudData.openingPhotoUrl
            ? cloudData.openingPhotoUrl
            : serverData && typeof serverData.openingPhotoUrl === 'string' && serverData.openingPhotoUrl
            ? serverData.openingPhotoUrl
            : wasRemotelyReset ||
              (hasExplicitCloudOpening &&
                cloudData?.openingPhotoUrl === null &&
                !serverData?.openingPhotoUrl) ||
              (hasExplicitServerOpening &&
                serverData?.openingPhotoUrl === null &&
                !cloudData?.openingPhotoUrl)
            ? null
            : undefined;
        if (mergedOpeningPhoto !== undefined) {
          setOpeningPhotoUrl(mergedOpeningPhoto);
          saveCachedPublicSiteState({ openingPhotoUrl: mergedOpeningPhoto });
        }

        const serverInsideMap = insideMediaListToMap(serverData?.insideMedia);
        const cloudInsideMap = insideMediaListToMap(cloudData?.insideMedia);
        if (cloudData !== null && Array.isArray(cloudData.insideMedia)) {
          knownCloudInsideKeysRef.current = new Set(Object.keys(cloudInsideMap));
        }
        const hasInsideMediaPayload =
          Array.isArray(serverData?.insideMedia) ||
          Array.isArray(cloudData?.insideMedia);
        if (hasInsideMediaPayload) {
          const mergedInsideMap = mergeInsideMediaMaps(
            serverInsideMap,
            cloudInsideMap
          );
          setInsideMedia(mergedInsideMap);
          saveCachedPublicSiteState({
            insideMedia: Object.values(mergedInsideMap),
          });
          if (
            mergedOpeningPhoto === undefined &&
            mergedInsideMap['opening-polaroid']?.mediaUrl
          ) {
            const slotOpening = mergedInsideMap['opening-polaroid'].mediaUrl;
            setOpeningPhotoUrl(slotOpening);
            saveCachedPublicSiteState({ openingPhotoUrl: slotOpening });
          }
        }

        const cloudHasExplicitDay12 =
          cloudData?.day12Mode === 'public' || cloudData?.day12Mode === 'code';
        const serverHasExplicitDay12 =
          serverData?.day12Mode === 'public' || serverData?.day12Mode === 'code';

        let mergedDay12Public: MysteryPayload | null | undefined = undefined;
        let resolvedDay12Mode: 'public' | 'code' | 'unset' = 'unset';
        if (cloudHasExplicitDay12) {
          resolvedDay12Mode = cloudData!.day12Mode!;
          mergedDay12Public =
            cloudData!.day12Mode === 'public'
              ? cloudData!.day12Public ?? null
              : null;
        } else if (serverHasExplicitDay12) {
          resolvedDay12Mode = serverData!.day12Mode!;
          mergedDay12Public =
            serverData!.day12Mode === 'public'
              ? serverData!.day12Public ?? null
              : null;
        } else if (wasRemotelyReset) {
          resolvedDay12Mode = 'unset';
          mergedDay12Public = null;
        } else if (cloudData?.day12Public) {
          resolvedDay12Mode = 'public';
          mergedDay12Public = cloudData.day12Public;
        } else if (serverData?.day12Public) {
          resolvedDay12Mode = 'public';
          mergedDay12Public = serverData.day12Public;
        }

        if (mergedDay12Public !== undefined) {
          setDay12Public(mergedDay12Public ?? null);
          saveCachedPublicSiteState({
            day12Mode: resolvedDay12Mode,
            day12Public: mergedDay12Public ?? null,
          });
          if (mergedDay12Public) {
            setUnlockedMap((prev) => {
              if (!prev[12]) return prev;
              const next = { ...prev, [12]: mergedDay12Public };
              saveUnlockedMap(next);
              return next;
            });
          }
        } else if (publicStateRef.current.day12Public) {
          console.info(
            '[App fetchPublicState] Preserving existing day12Public because neither Cloud nor Server explicitly cleared it.'
          );
        }

        const mergedFinalVault =
          cloudData && 'finalVaultPublic' in cloudData && cloudData.finalVaultPublic
            ? cloudData.finalVaultPublic
            : serverData && 'finalVaultPublic' in serverData && serverData.finalVaultPublic
            ? serverData.finalVaultPublic
            : wasRemotelyReset
            ? null
            : undefined;
        if (mergedFinalVault !== undefined) {
          setFinalVaultPublic(mergedFinalVault ?? null);
          saveCachedPublicSiteState({ finalVaultPublic: mergedFinalVault ?? null });
        }

        const overrideByDay = new Map<number, EncryptedMystery>();
        for (const item of serverData?.checkpointOverrides ?? []) {
          overrideByDay.set(item.day, item);
        }
        for (const item of cloudData?.checkpointOverrides ?? []) {
          overrideByDay.set(item.day, item);
        }
        const mergedOverrides = Array.from(overrideByDay.values());
        if (mergedOverrides.length > 0 || cloudData !== null || wasRemotelyReset) {
          setCheckpointOverrides(mergedOverrides);
          saveCachedPublicSiteState({ checkpointOverrides: mergedOverrides });
        }

        const stickerById = new Map<string, CustomPngSticker>();
        for (const st of cloudData?.customStickers ?? []) {
          stickerById.set(st.id, st);
        }
        for (const st of serverData?.customStickers ?? []) {
          if (!stickerById.has(st.id)) stickerById.set(st.id, st);
        }
        if (
          Array.isArray(serverData?.customStickers) ||
          Array.isArray(cloudData?.customStickers)
        ) {
          setServerStickers(Array.from(stickerById.values()));
          setCustomStickers(loadCustomStickers());
        }

        if (cloudData && 'deskBackground' in cloudData && cloudData.deskBackground) {
          setDeskBackground(cloudData.deskBackground);
          saveCachedPublicSiteState({ deskBackground: cloudData.deskBackground });
        } else if (serverData && 'deskBackground' in serverData && serverData.deskBackground) {
          setDeskBackground(serverData.deskBackground);
          saveCachedPublicSiteState({ deskBackground: serverData.deskBackground });
        } else if (wasRemotelyReset) {
          setDeskBackground(null);
          saveCachedPublicSiteState({ deskBackground: null });
        }

        if (
          Array.isArray(serverData?.guestbookNotes) ||
          Array.isArray(cloudData?.guestbookNotes)
        ) {
          const mergedNotes = mergeGuestbookNotes(
            cloudData?.guestbookNotes ?? [],
            serverData?.guestbookNotes ?? []
          );
          setGuestbookNotes(mergedNotes);
          setGuestbookCount(
            typeof serverData?.guestbookCount === 'number'
              ? Math.max(serverData.guestbookCount, mergedNotes.length)
              : mergedNotes.length
          );
        } else if (typeof serverData?.guestbookCount === 'number') {
          setGuestbookCount(serverData.guestbookCount);
        }

        const mergedInk = cloudData?.customInkColor ?? serverData?.customInkColor;
        if (typeof mergedInk === 'string') {
          setCustomInkColor(mergedInk);
          saveCachedPublicSiteState({ customInkColor: mergedInk });
        }

        const mergedNebula = cloudData?.nebulaColor ?? serverData?.nebulaColor;
        if (typeof mergedNebula === 'string') {
          setNebulaColor(mergedNebula);
          saveCachedPublicSiteState({ nebulaColor: mergedNebula });
        }

        const mailById = new Map<string, MailboxMessage>();
        for (const m of cloudData?.publicMailbox ?? []) {
          mailById.set(m.id, m);
        }
        for (const m of serverData?.publicMailbox ?? []) {
          if (!mailById.has(m.id)) mailById.set(m.id, m);
        }
        if (
          Array.isArray(serverData?.publicMailbox) ||
          Array.isArray(cloudData?.publicMailbox)
        ) {
          const letters = Array.from(mailById.values()).sort(
            (a, b) => b.updatedAt - a.updatedAt
          );
          setPublicMailbox(letters);
          const seenSet = new Set(loadSeenMailboxIds());
          const fresh = letters.find(
            (m) => !seenSet.has(m.id) && !knownMailboxIdsRef.current.has(m.id)
          );
          letters.forEach((m) => knownMailboxIdsRef.current.add(m.id));
          if (fresh) {
            soundEngine.playTelegramTicker();
            setActiveTelegram({
              id: fresh.id,
              source: 'mailbox',
              sender: fresh.sender,
              title: fresh.title,
              body: fresh.body,
              badge: 'VINTAGE MAILBOX',
              receivedAt: fresh.updatedAt || fresh.createdAt,
            });
          }
        }

        const unlockByDay = new Map<number, PublicUnlockRecord>();
        if (cloudData !== null) {
          for (const rec of cloudData.publicUnlocks ?? []) {
            unlockByDay.set(rec.day, rec);
          }
          for (const rec of serverData?.publicUnlocks ?? []) {
            const resetTs = mergedCardResetVersions[String(rec.day)] || 0;
            if (!unlockByDay.has(rec.day) && rec.unlockedAt > resetTs + 5000) {
              unlockByDay.set(rec.day, rec);
            }
          }
        } else {
          for (const rec of serverData?.publicUnlocks ?? []) {
            const resetTs = mergedCardResetVersions[String(rec.day)] || 0;
            if (rec.unlockedAt > resetTs) {
              unlockByDay.set(rec.day, rec);
            }
          }
        }
        if (unlockByDay.size > 0 && !wasRemotelyReset) {
          setUnlockedMap((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [dayNum, rec] of unlockByDay.entries()) {
              if (newlyResetDays.includes(dayNum)) continue;
              const resetTs = mergedCardResetVersions[String(dayNum)] || 0;
              if (rec.unlockedAt && resetTs > 0 && rec.unlockedAt < resetTs) {
                continue;
              }
              if (!next[dayNum]) {
                next[dayNum] = rec.payload;
                changed = true;
              }
            }
            if (changed) {
              saveUnlockedMap(next);
              return next;
            }
            return prev;
          });
        }

        if (mergedResetVer > 0) {
          if (wasRemotelyReset) {
            clearCachedPublicSiteState();
            clearUnlockedMap();
            clearDailyFortunes();
            saveBrokenWaxSeals({});
            saveMoonDiary({});
            saveSolvedQuizDays({});
            saveCompletedMiniGameDays({});
            saveFinalVaultReward(null);
            saveCardResetVersions({});
            setUnlockedMap({});
            setBrokenWaxSeals({});
            setMoonDiary({});
            setSolvedQuizDays({});
            setCompletedMiniGameDays({});
            setUnlockedVaultReward(null);
          }
          saveResetVersion(mergedResetVer);
          setResetVersion(mergedResetVer);
        }
    };

    // Fire server state immediately (~2-4ms), then load Firebase & Firestore asynchronously
    // after first paint so the 1MB+ Firebase SDK never blocks initial landing page rendering.
    const syncServerState = async () => {
      try {
        const res = await fetch('/api/public-state');
        if (!res.ok || !active) return;
        const serverData = (await res.json()) as PublicSiteSnapshot & {
          guestbookCount?: number;
        };
        if (!active || !serverData) return;
        latestServerData = serverData;
        applyMergedSnapshot(latestServerData, latestCloudData);
      } catch {
        // Keep cached/default state alive if offline
      }
    };

    const runFetchPublicState = async (
      source: 'mount' | 'onSnapshot' | 'poll' = 'mount',
      includeCloud = true
    ) => {
      try {
        const serverTask = syncServerState();
        const cloudTask = includeCloud
          ? getFirebaseSync()
              .then(({ fetchPublicSiteFromFirestore }) =>
                fetchPublicSiteFromFirestore()
              )
              .catch(() => null)
              .then((cloudData) => {
                if (!active || !cloudData) return;
                latestCloudData = cloudData;
                applyMergedSnapshot(latestServerData, latestCloudData);
              })
          : Promise.resolve();

        await Promise.allSettled([serverTask, cloudTask]);
      } catch (err) {
        console.warn(`[App fetchPublicState:${source}] Failed cleanly:`, err);
      } finally {
        lastFetchCompletedAt = Date.now();
      }
    };

    const fetchPublicState = (
      source: 'mount' | 'onSnapshot' | 'poll' = 'mount',
      includeCloud = true
    ) => {
      if (!active) return Promise.resolve();
      if (source === 'poll' && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return Promise.resolve();
      }
      if (inFlightFetch) {
        if (source === 'onSnapshot') pendingResyncSource = 'onSnapshot';
        return inFlightFetch;
      }
      if (source === 'onSnapshot' && Date.now() - lastFetchCompletedAt < 900) {
        return Promise.resolve();
      }
      inFlightFetch = runFetchPublicState(source, includeCloud).finally(() => {
        inFlightFetch = null;
        if (pendingResyncSource && active) {
          const nextSource = pendingResyncSource;
          pendingResyncSource = null;
          void fetchPublicState(nextSource);
        }
      });
      return inFlightFetch;
    };

    let unsubSite: (() => void) | null = null;
    let unsubPublicUnlocks: (() => void) | null = null;
    let unsubGuestbookNotes: (() => void) | null = null;
    let unsubInsideMedia: (() => void) | null = null;
    let cloudTimerId: number | null = null;
    let cloudRafId: number | null = null;

    const attachLiveListeners = async () => {
      if (!active) return;
      const fb = await getFirebaseSync();
      if (!active) return;

      let skipFirstSite = true;
      unsubSite = fb.onSnapshot(
        fb.doc(fb.db, 'public_config', 'site'),
        (snap) => {
          if (skipFirstSite) {
            skipFirstSite = false;
            return;
          }
          if (!snap.exists() || !active) return;
          const patch = fb.parsePublicConfigDoc(snap.data() as Record<string, unknown>);
          const wasGuestbookLocked = latestCloudData?.guestbookLocked ?? true;
          latestCloudData = {
            ...(latestCloudData ?? {}),
            ...patch,
          };
          applyMergedSnapshot(latestServerData, latestCloudData);
          if (wasGuestbookLocked && patch.guestbookLocked === false) {
            void fb.fetchPublicGuestbookNotesFromFirestore().then((notes) => {
              if (!active) return;
              latestCloudData = {
                ...(latestCloudData ?? {}),
                guestbookNotes: notes,
              };
              applyMergedSnapshot(latestServerData, latestCloudData);
            });
          }
        },
        (err) => {
          console.error('[Firestore onSnapshot] Listener error for public_config/site:', err);
          try {
            fb.handleFirestoreError(err, fb.OperationType.GET, 'public_config/site');
          } catch {
            // Keep page alive with server fallback
          }
        }
      );

      let skipFirstUnlocks = true;
      unsubPublicUnlocks = fb.onSnapshot(
        fb.query(fb.collection(fb.db, 'public_unlocks'), fb.where('isPublic', '==', true), fb.limit(24)),
        (snap) => {
          if (skipFirstUnlocks) {
            skipFirstUnlocks = false;
            return;
          }
          if (!active) return;
          latestCloudData = {
            ...(latestCloudData ?? {}),
            publicUnlocks: fb.mapPublicUnlockDocs(snap.docs),
          };
          applyMergedSnapshot(latestServerData, latestCloudData);
        },
        () => {
          // Keep page alive with server fallback
        }
      );

      let skipFirstGuestbook = true;
      unsubGuestbookNotes = fb.onSnapshot(
        fb.query(fb.collection(fb.db, 'guestbook_notes'), fb.where('publicVisible', '==', true), fb.limit(120)),
        (snap) => {
          if (skipFirstGuestbook) {
            skipFirstGuestbook = false;
            return;
          }
          if (!active) return;
          latestCloudData = {
            ...(latestCloudData ?? {}),
            guestbookNotes: fb.mapGuestbookNoteDocs(snap.docs),
          };
          applyMergedSnapshot(latestServerData, latestCloudData);
        },
        (err) => {
          try {
            fb.handleFirestoreError(err, fb.OperationType.LIST, 'guestbook_notes');
          } catch {
            // Keep page alive with server fallback
          }
        }
      );

      let skipFirstInside = true;
      unsubInsideMedia = fb.subscribeInsideMediaPublic((items) => {
        if (!active) return;
        if (skipFirstInside && items.length === 0) {
          skipFirstInside = false;
          return;
        }
        skipFirstInside = false;
        const prevKnown = knownCloudInsideKeysRef.current;
        const incomingMap = insideMediaListToMap(items);
        const nextKnown = new Set(Object.keys(incomingMap));
        knownCloudInsideKeysRef.current = nextKnown;
        setInsideMedia((prev) => {
          const cleanedPrev: Record<string, InsideMediaEntry> = { ...prev };
          for (const oldKey of prevKnown) {
            if (!nextKnown.has(oldKey)) {
              delete cleanedPrev[oldKey];
            }
          }
          const merged = mergeInsideMediaMaps(cleanedPrev, incomingMap);
          saveCachedPublicSiteState({ insideMedia: Object.values(merged) });
          return merged;
        });
      });
    };

    // Hydrate fast local server state immediately without waiting for Firebase SDK download
    void syncServerState();

    // Load Firebase SDK & start cloud sync right after first paint
    const startCloudSyncAfterPaint = () => {
      if (!active) return;
      void fetchPublicState('mount', true).finally(() => {
        if (active) {
          void attachLiveListeners();
        }
      });
    };

    cloudRafId = window.requestAnimationFrame(() => {
      cloudTimerId = window.setTimeout(startCloudSyncAfterPaint, 80);
    });

    const pollId = window.setInterval(() => {
      void fetchPublicState('poll');
    }, 90000);
    return () => {
      active = false;
      if (cloudRafId !== null) window.cancelAnimationFrame(cloudRafId);
      if (cloudTimerId !== null) window.clearTimeout(cloudTimerId);
      unsubSite?.();
      unsubPublicUnlocks?.();
      unsubGuestbookNotes?.();
      unsubInsideMedia?.();
      window.clearInterval(pollId);
    };
  }, []);

  // Track Firebase Host Google Sign-In state (deferred after first paint alongside Firebase bundle)
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;
    let timerId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        if (!active) return;
        void getFirebaseSync().then((fb) => {
          if (!active) return;
          unsub = fb.onIdTokenChanged(fb.auth, (user) => {
            console.info('[Auth onIdTokenChanged]', {
              signedIn: Boolean(user),
              isVerifiedHost: isVerifiedHostFirebaseUser(user),
              email: user?.email ?? null,
              emailVerified: user?.emailVerified ?? false,
            });
            setFirebaseUser(user);
            setFirebaseAuthVersion((v) => v + 1);
            if (isVerifiedHostFirebaseUser(user)) {
              fb.fetchHostDraftsFromFirestore(user)
                .then((res) => {
                  console.info('[Auth] Preloaded host drafts from Firestore:', {
                    byDayKeys: Object.keys(res.byDay),
                    hasDay12ShowcaseDraft: Boolean(res.day12ShowcaseDraft),
                    hasFinalVaultDraft: Boolean(res.finalVaultDraft),
                  });
                  setHostDrafts((prev) => {
                    const next: Record<number, HostCheckpointDraft> = {
                      ...prev,
                      ...res.byDay,
                    };
                    if (res.day12ShowcaseDraft) {
                      const existing12 = next[12];
                      if (
                        !existing12 ||
                        (res.day12ShowcaseDraft.updatedAt ?? 0) >= (existing12.updatedAt ?? 0)
                      ) {
                        next[12] = {
                          ...res.day12ShowcaseDraft,
                          draftKind: 'checkpoint',
                        };
                      }
                    }
                    return next;
                  });
                })
                .catch((err) => {
                  console.warn('[Auth] Failed to preload host drafts:', err);
                });
            } else {
              setHostWorkMode(false);
            }
          });
        });
      }, 120);
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      unsub?.();
    };
  }, []);

  // Hydrate hostDrafts from local host backup whenever authenticated
  useEffect(() => {
    if (!adminAuthenticated) return;
    const backup = loadHostDraftBackup();
    if (Object.keys(backup.byDay).length > 0 || backup.day12Showcase) {
      setHostDrafts((prev) => {
        const next: Record<number, HostCheckpointDraft> = { ...prev };
        for (const [k, d] of Object.entries(backup.byDay)) {
          const dayNum = Number(k);
          if (!next[dayNum] || (d.updatedAt ?? 0) > (next[dayNum]?.updatedAt ?? 0)) {
            next[dayNum] = d;
          }
        }
        if (!next[12] && backup.day12Showcase) {
          next[12] = { ...backup.day12Showcase, draftKind: 'checkpoint' };
        }
        return next;
      });
    }
  }, [adminAuthenticated]);

  // Verify server-side HttpOnly/Bearer JWT session on initial mount so reloads preserve verified host status
  useEffect(() => {
    let active = true;
    const checkExistingSession = async () => {
      try {
        const res = await adminFetch('/api/admin/status', adminToken);
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          session?: AdminSessionInfo | null;
        };
        if (!active) return;
        if (data.authenticated) {
          setHasServerAuth(true);
          setAdminSession(data.session ?? null);
        } else if (adminToken) {
          setAdminToken(null);
        }
      } catch {
        // Ignore network errors on mount
      }
    };
    checkExistingSession();
    return () => {
      active = false;
    };
  }, []);

  // Populate sealed guestbook entries & host drafts for the authenticated host when entering Host Work Mode
  useEffect(() => {
    if (!adminAuthenticated || !hostWorkMode) return;
    let active = true;
    const syncHostOverview = async () => {
      try {
        let serverNotes: GuestbookNote[] = [];
        if (hasServerAuth) {
          const res = await adminFetch('/api/admin/overview', adminToken);
          if (res.status === 401) {
            if (active) {
              setHasServerAuth(false);
              setAdminToken(null);
              setAdminSession(null);
              if (!firebaseAdmin) {
                setHostWorkMode(false);
              }
            }
          } else if (res.ok && active) {
            const data = (await res.json()) as {
              guestbookNotes?: GuestbookNote[];
              hostDrafts?: Record<string, HostCheckpointDraft>;
            };
            if (Array.isArray(data.guestbookNotes)) {
              serverNotes = data.guestbookNotes;
              setGuestbookNotes((prev) => mergeGuestbookNotes(prev, serverNotes));
              setGuestbookCount((prevCount) => Math.max(prevCount, serverNotes.length));
            }
            if (data.hostDrafts && typeof data.hostDrafts === 'object') {
              const parsed: Record<number, HostCheckpointDraft> = {};
              for (const [k, v] of Object.entries(data.hostDrafts)) {
                const dayNum = Number(k);
                if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 12 && v) {
                  parsed[dayNum] = v;
                }
              }
              setHostDrafts((prev) => ({ ...prev, ...parsed }));
            }
          }
        }

        if (firebaseAdmin && active) {
          const fb = await getFirebaseSync();
          const [cloudNotes, cloudDrafts] = await Promise.all([
            fb.fetchAllGuestbookNotesAsAdmin(firebaseUser),
            fb.fetchHostDraftsFromFirestore(firebaseUser),
          ]);
          if (active && (cloudNotes.length > 0 || serverNotes.length > 0)) {
            const merged = mergeGuestbookNotes(cloudNotes, serverNotes);
            setGuestbookNotes(merged);
            setGuestbookCount(merged.length);
          }
          if (active && Object.keys(cloudDrafts.byDay).length > 0) {
            setHostDrafts((prev) => ({ ...prev, ...cloudDrafts.byDay }));
          }
        }
      } catch {
        // Ignore offline errors
      }
    };
    syncHostOverview();
    return () => {
      active = false;
    };
  }, [adminAuthenticated, hostWorkMode, hasServerAuth, firebaseAdmin, firebaseUser, adminToken]);

  // Keyboard shortcut Ctrl+Shift+A to open the Private Host Admin Panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        soundEngine.playPaperTap();
        setAdminOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Live 1-second tick + immediate wake-up sync on focus/visibility for crisp midnight rollover
  useEffect(() => {
    const updateNow = () => {
      setRealTime(computeRealCountdown(birthdayIso, countdownMode));
    };
    updateNow();
    const id = window.setInterval(updateNow, 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateNow();
      }
    };
    window.addEventListener('focus', updateNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', updateNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [birthdayIso, countdownMode]);

  // Start low-volume ambient birdsong & cafe chatter on first user interaction
  useEffect(() => {
    let started = false;
    const onFirstInteract = () => {
      if (started) return;
      started = true;
      soundEngine.startAmbient();
      window.removeEventListener('pointerdown', onFirstInteract);
      window.removeEventListener('keydown', onFirstInteract);
    };
    window.addEventListener('pointerdown', onFirstInteract, { passive: true });
    window.addEventListener('keydown', onFirstInteract, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstInteract);
      window.removeEventListener('keydown', onFirstInteract);
      soundEngine.stopAmbient();
    };
  }, []);

  // Scroll progress for Desk parallax
  useEffect(() => {
    const onScroll = () => {
      const h = window.innerHeight || 800;
      setScrollProgress(Math.min(1, window.scrollY / h));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const effectiveMysteries = useMemo(
    () => checkpointOverrides,
    [checkpointOverrides]
  );

  const activeDaysLeft =
    demoDaysLeft !== null ? demoDaysLeft : realTime.daysLeft;

  const activeCountdownSeconds =
    demoDaysLeft !== null
      ? demoDaysLeft * (countdownMode === '12-hour' ? 3600 : 86400)
      : realTime.secondsLeft;

  const birthdayArrived =
    demoDaysLeft !== null
      ? demoDaysLeft <= 0
      : realTime.daysLeft <= 0 || realTime.hasArrived;

  const [countdownConfettiKey, setCountdownConfettiKey] = useState(() =>
    realTime.daysLeft <= 0 || realTime.hasArrived ? 1 : 0
  );

  // Trigger CSS confetti explosion + deep grandfather clock midnight chime when birthday arrives
  const prevArrivedRef = useRef(birthdayArrived);
  useEffect(() => {
    if (!prevArrivedRef.current && birthdayArrived) {
      setCountdownConfettiKey((k) => k + 1);
      soundEngine.playGrandfatherClockChime();
    }
    prevArrivedRef.current = birthdayArrived;
  }, [birthdayArrived]);

  useEffect(() => {
    return () => {
      if (previewConfettiTimerRef.current !== null) {
        window.clearTimeout(previewConfettiTimerRef.current);
      }
    };
  }, []);

  const handleChangeConfettiIntensity = useCallback((count: number) => {
    const clamped = clampConfettiCount(count);
    setConfettiIntensity(clamped);
    saveConfettiCount(clamped);
  }, []);

  const handlePreviewConfetti = useCallback(() => {
    setPreviewConfettiKey((k) => k + 1);
    if (previewConfettiTimerRef.current !== null) {
      window.clearTimeout(previewConfettiTimerRef.current);
    }
    previewConfettiTimerRef.current = window.setTimeout(() => {
      setPreviewConfettiKey(0);
    }, 2400);
  }, []);

  const handleUnlockDay = (
    day: number,
    payload: MysteryPayload,
    options?: { publishGlobal?: boolean }
  ) => {
    setUnlockedMap((prev) => {
      const next = { ...prev, [day]: payload };
      saveUnlockedMap(next);
      return next;
    });
    if (options?.publishGlobal) {
      void getFirebaseSync().then((fb) => {
        void fb.savePublicUnlockToFirestore(
          day,
          payload,
          isVerifiedHostFirebaseUser(firebaseUser)
        );
        if (!hostUnlockAll) {
          void fb.recordCheckpointActivityToFirestore(day, 'unlock', {
            title: payload.title,
            type: payload.type,
            method: 'code',
          });
        }
      });
      void fetch(`/api/public-unlocks/${day}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload }),
      }).catch(() => {});
      if (!hostUnlockAll) {
        void fetch(`/api/checkpoint-activity/${day}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            event: 'unlock',
            title: payload.title,
            type: payload.type,
            method: 'code',
          }),
        }).catch(() => {});
      }
    }
    const tgItem: SecretTelegramMessage = {
      id: `cp-${day}-${Date.now()}`,
      source: 'checkpoint',
      sender: CONFIG.OWNER_NAME,
      title: `Checkpoint ${day} · ${payload.title}`,
      body: payload.caption,
      badge: `DAY ${day} UNLOCKED`,
      photoUrl: payload.mediaUrl,
      receivedAt: Date.now(),
    };
    setUnlockedDispatches((prev) => [tgItem, ...prev.slice(0, 15)]);
    setActiveTelegram(tgItem);
  };

  const handleCardSeen = useCallback(
    (
      day: number,
      payload: MysteryPayload,
      event: 'seal-broken' | 'view',
      method?: 'code' | 'public'
    ) => {
      if (hostUnlockAll) return;
      void getFirebaseSync().then((fb) => {
        void fb.recordCheckpointActivityToFirestore(day, event, {
          title: payload.title,
          type: payload.type,
          method,
        });
      });
      void fetch(`/api/checkpoint-activity/${day}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          event,
          title: payload.title,
          type: payload.type,
          method,
        }),
      }).catch(() => {});
    },
    [hostUnlockAll]
  );

  const handleGuestbookNoteSeen = useCallback(
    (note: GuestbookNote) => {
      if (hostUnlockAll) return;
      void getFirebaseSync().then((fb) => {
        void fb.recordGuestbookActivityToFirestore(note.id, note.author);
      });
      void fetch(`/api/guestbook/${encodeURIComponent(note.id)}/seen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ author: note.author }),
      }).catch(() => {});
    },
    [hostUnlockAll]
  );

  const handleBreakWaxSeal = useCallback((day: number) => {
    setBrokenWaxSeals((prev) => {
      const next = { ...prev, [day]: true };
      saveBrokenWaxSeals(next);
      return next;
    });
  }, []);

  const handleSolveQuizDay = useCallback((day: number) => {
    setSolvedQuizDays((prev) => {
      if (prev[day]) return prev;
      const next = { ...prev, [day]: true };
      saveSolvedQuizDays(next);
      return next;
    });
  }, []);

  const handleCompleteMiniGameDay = useCallback((day: number) => {
    setCompletedMiniGameDays((prev) => {
      if (prev[day]) return prev;
      const next = { ...prev, [day]: true };
      saveCompletedMiniGameDays(next);
      return next;
    });
  }, []);

  const handleUnlockFinalVault = useCallback(
    (reward: FinalVaultRewardPayload) => {
      setUnlockedVaultReward(reward);
      saveFinalVaultReward(reward);
    },
    []
  );

  const handleSaveDiaryThought = useCallback((day: number, text: string) => {
    setMoonDiary((prev) => {
      const next = { ...prev };
      if (!text) {
        delete next[day];
      } else {
        next[day] = { text, updatedAt: Date.now() };
      }
      saveMoonDiary(next);
      return next;
    });
  }, []);

  const handleToggleTideSync = useCallback(() => {
    setTideSyncEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('tfy-tide-sync-v1', next ? '1' : '0');
      } catch {
        // Ignore storage failure
      }
      return next;
    });
  }, []);

  const handleJumpToRoadDay = useCallback((day: number) => {
    setForceMountBelowFold(true);
    setJumpToDayRequest((prev) => ({ day, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleOpenKeepsakeTab = useCallback((tab: NavigationTabId) => {
    setForceMountBelowFold(true);
    setOpenTabRequest((prev) => ({ tab, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleSelectSoundMood = useCallback((mood: SoundMood) => {
    setSoundMood(mood);
    setMuted(false);
    soundEngine.setSoundMood(mood, true);
  }, []);

  const handleChangeDaysLeft = (val: number) => {
    setDemoDaysLeft(val);
    if (val > 0 && enteredFilm && !mainFilmUnlocked && !hostWorkMode) {
      setEnteredFilm(false);
    }
  };

  const handleEnterFilm = () => {
    soundEngine.playUnlockChime();
    setEnteredFilm(true);
    window.scrollTo({ top: 0 });
  };

  const handleAdminAuthChange = useCallback(
    (next: {
      authenticated: boolean;
      token: string | null;
      session: AdminSessionInfo | null;
    }) => {
      setHasServerAuth(next.authenticated);
      setAdminToken(next.token);
      setAdminSession(next.session);
      if (!next.authenticated || !firebaseAdmin) {
        setHostWorkMode(false);
        setInspectMode(false);
      }
    },
    [firebaseAdmin]
  );

  const handleOpenSiteUnlocked = useCallback(
    async (target: 'landing' | 'film') => {
      if (!adminAuthenticated) return;
      try {
        const res = await adminFetch('/api/admin/session', adminToken);
        if (res.status === 401) {
          handleAdminAuthChange({
            authenticated: false,
            token: null,
            session: null,
          });
          return;
        } else if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            session?: AdminSessionInfo | null;
          };
          if (data.session) setAdminSession(data.session);
        }
      } catch {
        // Proceed with verified state if temporarily offline
      }
      setHostWorkMode(true);
      setEnteredFilm(target === 'film');
      setAdminOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [adminAuthenticated, adminToken, handleAdminAuthChange]
  );

  const handleStartInspectMode = useCallback(
    async (target: 'landing' | 'film') => {
      await handleOpenSiteUnlocked(target);
      setInspectMode(true);
    },
    [handleOpenSiteUnlocked]
  );

  const handleSelectInspectTarget = useCallback((target: AdminInspectTarget) => {
    setAdminTargetTab(target.tab);
    setAdminTargetDay(target.day ?? null);
    setInspectFocusRequest((prev) => ({
      ...target,
      seq: (prev?.seq ?? 0) + 1,
    }));
    setAdminOpen(true);
  }, []);

  const handleHostEditRoadDay = useCallback((day: number) => {
    setInspectFocusRequest(null);
    setAdminTargetTab('checkpoints');
    setAdminTargetDay(day);
    setAdminOpen(true);
  }, []);

  const handleAdminPublicStateUpdated = useCallback(
    (next: {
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
    }) => {
      console.info('[App handleAdminPublicStateUpdated] Received update:', {
        keys: Object.keys(next),
        birthdayDate: 'birthdayDate' in next ? next.birthdayDate ?? null : undefined,
        countdownMode: next.countdownMode,
        hasDay12Public: 'day12Public' in next ? Boolean(next.day12Public) : undefined,
        day12Title: next.day12Public?.title ?? null,
        day12Type: next.day12Public?.type ?? null,
        checkpointOverrideDays: next.checkpointOverrides?.map((c) => c.day),
        hasFinalVaultPublic:
          'finalVaultPublic' in next ? Boolean(next.finalVaultPublic) : undefined,
        hasOpeningPhotoUrl:
          'openingPhotoUrl' in next ? Boolean(next.openingPhotoUrl) : undefined,
        resetVersion: next.resetVersion,
        clearLocalProgress: Boolean(next.clearLocalProgress),
      });

      const resolvedMode: CountdownMode = DEFAULT_COUNTDOWN_MODE;
      setCountdownMode(DEFAULT_COUNTDOWN_MODE);
      saveCountdownModeLocal(DEFAULT_COUNTDOWN_MODE);
      saveCachedPublicSiteState({ countdownMode: DEFAULT_COUNTDOWN_MODE });
      if ('finalVaultPublic' in next) {
        setFinalVaultPublic(next.finalVaultPublic ?? null);
        saveCachedPublicSiteState({ finalVaultPublic: next.finalVaultPublic ?? null });
      }
      if (typeof next.midnightWishEnabled === 'boolean') {
        setMidnightWishEnabled(next.midnightWishEnabled);
        saveMidnightWishEnabledLocal(next.midnightWishEnabled);
      }
      if (typeof next.guestbookLocked === 'boolean') {
        setGuestbookLocked(next.guestbookLocked);
        saveGuestbookLockedLocal(next.guestbookLocked);
      }
      if (typeof next.journalLocked === 'boolean') {
        setJournalLocked(next.journalLocked);
        saveJournalLockedLocal(next.journalLocked);
      }
      const effectiveMainFilmUnlocked =
        typeof next.mainFilmUnlocked === 'boolean'
          ? next.mainFilmUnlocked
          : mainFilmUnlocked;
      if (typeof next.mainFilmUnlocked === 'boolean') {
        setMainFilmUnlocked(next.mainFilmUnlocked);
        saveMainFilmUnlockedLocal(next.mainFilmUnlocked);
        saveCachedPublicSiteState({ mainFilmUnlocked: next.mainFilmUnlocked });
      }
      if ('openingPhotoUrl' in next) {
        setOpeningPhotoUrl(next.openingPhotoUrl ?? null);
        saveCachedPublicSiteState({ openingPhotoUrl: next.openingPhotoUrl ?? null });
        if (!next.insideMedia) {
          setInsideMedia((prev) => {
            const copy = { ...prev };
            const cleanUrl = (next.openingPhotoUrl ?? '').trim();
            if (cleanUrl) {
              copy['opening-polaroid'] = {
                slotId: 'opening-polaroid',
                category: 'hero_clips',
                kind: 'photo',
                mediaUrl: cleanUrl,
                title: copy['opening-polaroid']?.title || 'Opening Polaroid',
                caption:
                  copy['opening-polaroid']?.caption || CONFIG.OPENING_PHOTO_CAPTION,
                isPublic: true,
                updatedAt: Date.now(),
              };
            } else {
              delete copy['opening-polaroid'];
            }
            saveCachedPublicSiteState({ insideMedia: Object.values(copy) });
            return copy;
          });
        }
      }
      if (next.insideMedia && typeof next.insideMedia === 'object') {
        const nextMap = next.insideMedia;
        setInsideMedia(nextMap);
        saveCachedPublicSiteState({
          insideMedia: Object.values(nextMap),
        });
      }
      if ('birthdayDate' in next || next.countdownMode) {
        const nextDate =
          'birthdayDate' in next
            ? next.birthdayDate || CONFIG.BIRTHDAY
            : birthdayIso;
        if ('birthdayDate' in next) {
          saveBirthdayDateLocal(next.birthdayDate ?? null);
          saveCachedPublicSiteState({ birthdayDate: next.birthdayDate ?? null });
          setBirthdayIso(nextDate);
        }
        const recalculated = computeRealCountdown(nextDate, resolvedMode);
        setRealTime(recalculated);
        if (
          recalculated.daysLeft > 0 &&
          !recalculated.hasArrived &&
          !effectiveMainFilmUnlocked &&
          !hostWorkMode
        ) {
          setEnteredFilm(false);
        }
      }
      if (next.useLiveCountdown) {
        setDemoDaysLeft(null);
        const liveCheck = computeRealCountdown(
          'birthdayDate' in next
            ? next.birthdayDate || CONFIG.BIRTHDAY
            : birthdayIso,
          resolvedMode
        );
        if (
          liveCheck.daysLeft > 0 &&
          !liveCheck.hasArrived &&
          !effectiveMainFilmUnlocked &&
          !hostWorkMode
        ) {
          setEnteredFilm(false);
        }
      }
      if ('day12Public' in next) {
        setDay12Public(next.day12Public ?? null);
        saveCachedPublicSiteState({
          day12Mode: next.day12Public ? 'public' : next.checkpointOverrides?.some((c) => c.day === 12) ? 'code' : 'unset',
          day12Public: next.day12Public ?? null,
        });
        if (next.day12Public) {
          setUnlockedMap((prev) => {
            if (!prev[12]) return prev;
            const updated = { ...prev, [12]: next.day12Public! };
            saveUnlockedMap(updated);
            return updated;
          });
        }
      }
      if (Array.isArray(next.checkpointOverrides)) {
        if (next.clearLocalProgress || next.clearedCardDay?.mode === 'all') {
          setCheckpointOverrides(next.checkpointOverrides);
          saveCachedPublicSiteState({ checkpointOverrides: next.checkpointOverrides });
        } else {
          setCheckpointOverrides((prev) => {
            const byDay = new Map<number, EncryptedMystery>();
            for (const item of prev) byDay.set(item.day, item);
            for (const item of next.checkpointOverrides!) byDay.set(item.day, item);
            const merged = Array.from(byDay.values());
            saveCachedPublicSiteState({ checkpointOverrides: merged });
            return merged;
          });
        }
      }
      if (Array.isArray(next.customStickers)) {
        setServerStickers(next.customStickers);
        setCustomStickers(loadCustomStickers());
      }
      if ('deskBackground' in next) {
        setDeskBackground(next.deskBackground ?? null);
        saveCachedPublicSiteState({ deskBackground: next.deskBackground ?? null });
      }
      if (Array.isArray(next.guestbookNotes)) {
        setGuestbookNotes(next.guestbookNotes);
        setGuestbookCount(next.guestbookNotes.length);
      }
      if (typeof next.customInkColor === 'string') {
        setCustomInkColor(next.customInkColor);
        saveCachedPublicSiteState({ customInkColor: next.customInkColor });
      }
      if (typeof next.nebulaColor === 'string') {
        setNebulaColor(next.nebulaColor);
        saveCachedPublicSiteState({ nebulaColor: next.nebulaColor });
      }
      if (Array.isArray(next.publicMailbox)) {
        const letters = next.publicMailbox;
        setPublicMailbox(letters);
        const newest = letters.find((m) => !knownMailboxIdsRef.current.has(m.id));
        letters.forEach((m) => knownMailboxIdsRef.current.add(m.id));
        if (newest) {
          soundEngine.playTelegramTicker();
          setActiveTelegram({
            id: newest.id,
            source: 'mailbox',
            sender: newest.sender,
            title: newest.title,
            body: newest.body,
            badge: 'VINTAGE MAILBOX',
            receivedAt: newest.updatedAt || newest.createdAt,
          });
        }
      }
      if (typeof next.resetVersion === 'number' && next.resetVersion > 0) {
        saveResetVersion(next.resetVersion);
        setResetVersion(next.resetVersion);
      }
      if (next.cardResetVersions) {
        const merged = {
          ...loadCardResetVersions(),
          ...next.cardResetVersions,
        };
        saveCardResetVersions(merged);
      }
      if (next.clearedCardDay) {
        const { day: resetDay, mode: resetMode } = next.clearedCardDay;
        clearCardLocalProgress(resetDay);
        setUnlockedMap((prev) => {
          const copy = { ...prev };
          delete copy[resetDay];
          return copy;
        });
        setBrokenWaxSeals((prev) => {
          const copy = { ...prev };
          delete copy[resetDay];
          return copy;
        });
        setSolvedQuizDays((prev) => {
          const copy = { ...prev };
          delete copy[resetDay];
          return copy;
        });
        setCompletedMiniGameDays((prev) => {
          const copy = { ...prev };
          delete copy[resetDay];
          return copy;
        });
        if (resetMode === 'all' && !Array.isArray(next.checkpointOverrides)) {
          setCheckpointOverrides((prev) => {
            const filtered = prev.filter((c) => c.day !== resetDay);
            saveCachedPublicSiteState({ checkpointOverrides: filtered });
            return filtered;
          });
        }
      }
      if (next.clearLocalProgress) {
        clearCachedPublicSiteState();
        clearUnlockedMap();
        clearDailyFortunes();
        saveBrokenWaxSeals({});
        saveMoonDiary({});
        saveSolvedQuizDays({});
        saveCompletedMiniGameDays({});
        saveFinalVaultReward(null);
        saveCardResetVersions({});
        setUnlockedMap({});
        setBrokenWaxSeals({});
        setMoonDiary({});
        setSolvedQuizDays({});
        setCompletedMiniGameDays({});
        setUnlockedVaultReward(null);
      }
    },
    [birthdayIso, countdownMode]
  );

  const telegramHistory = useMemo<SecretTelegramMessage[]>(() => {
    const mailItems: SecretTelegramMessage[] = publicMailbox.map((m) => ({
      id: m.id,
      source: 'mailbox',
      sender: m.sender,
      title: m.title,
      body: m.body,
      badge: 'MAILBOX LETTER',
      receivedAt: m.updatedAt || m.createdAt,
    }));
    return [...unlockedDispatches, ...mailItems].sort(
      (a, b) => b.receivedAt - a.receivedAt
    );
  }, [publicMailbox, unlockedDispatches]);

  const unreadMailboxCount = useMemo(() => {
    const seenSet = new Set(seenMailboxIds);
    return publicMailbox.filter((m) => !seenSet.has(m.id)).length;
  }, [publicMailbox, seenMailboxIds]);

  const handleOpenTelegramDrawer = () => {
    const ids = publicMailbox.map((m) => m.id);
    if (ids.length > 0) {
      setSeenMailboxIds(markMailboxIdsSeen(ids));
    }
    setActiveTelegram(null);
    setTelegramDrawerOpen(true);
  };

  const insideProfile = useMemo(
    () => resolveInsideProfileAndFinale(insideMedia),
    [insideMedia]
  );

  const unlockedDaysCount = Object.keys(unlockedMap).filter((k) => {
    const n = Number(k);
    return n >= 1 && n <= 12;
  }).length;

  const unlockedReels = useMemo<ReelCheckpointItem[]>(() => {
    const byDay = new Map<number, MysteryPayload>();
    for (const [dayKey, payload] of Object.entries(unlockedMap)) {
      const dayNum = Number(dayKey);
      if (Number.isFinite(dayNum) && dayNum >= 1 && dayNum <= 12) {
        byDay.set(dayNum, payload);
      }
    }
    if (day12Public && (activeDaysLeft <= 12 || hostUnlockAll) && !byDay.has(12)) {
      byDay.set(12, day12Public);
    }
    return Array.from(byDay.entries())
      .map(([day, payload]) => ({
        day,
        title: payload.title,
        caption: payload.caption,
        videoUrl: payload.mediaUrl,
        filterPreset: payload.reelFilter,
      }))
      .sort((a, b) => b.day - a.day);
  }, [unlockedMap, day12Public, activeDaysLeft, hostUnlockAll]);

  return (
    <div className={showCreatorBar ? 'pb-24 sm:pb-16' : 'pb-10'}>
      {/* Pure black starry night sky with warm celestial light glows on the landing page */}
      <StarryNightSky
        active={
          !enteredFilm && (!deskBackground || deskBackground.presetId === 'classic')
        }
        hasBottomBar={showCreatorBar || hostUnlockAll}
        unlockedDays={Object.keys(unlockedMap)
          .map(Number)
          .filter((d) => Number.isFinite(d) && d >= 1 && d <= 12)}
        countdownComplete={birthdayArrived || hostUnlockAll}
        daysLeft={activeDaysLeft}
        countdownMode={countdownMode}
        hostUnlockAll={hostUnlockAll}
      />
      {/* Cozy sunlit dust motes drifting across the desk surface */}
      <DustMotesOverlay />
      {/* Clickable tea/coffee stain drip & hidden handwritten phrase layer */}
      <PaperStainDripLayer />
      {/* Custom quill cursor + SVG ink trace across desk & guestbook (desktop fine-pointer only) */}
      {isDesktopFinePointer &&
        !enteredFilm &&
        !adminOpen &&
        storySharePayload === null &&
        activeReelDay === null &&
        !telegramDrawerOpen && (
          <Suspense fallback={null}>
            <QuillInkCursorLayer inkColor={customInkColor} active />
          </Suspense>
        )}
      {/* Custom folded paper cursor + stepped paper flicks across the Birthday Film */}
      {isDesktopFinePointer &&
        enteredFilm &&
        !adminOpen &&
        storySharePayload === null &&
        activeReelDay === null &&
        !telegramDrawerOpen && (
          <Suspense fallback={null}>
            <PaperCursorLayer active />
          </Suspense>
        )}


      {/* App-Wide Desk Soundscape Selector (top-left) */}
      <SoundMoodSelector
        soundMood={soundMood}
        muted={muted}
        onSelectMood={handleSelectSoundMood}
        onToggleMute={handleToggleMute}
        onOpenPlaylistHub={() => {
          if (enteredFilm) {
            setEnteredFilm(false);
            window.setTimeout(() => handleOpenKeepsakeTab('playlist'), 80);
          } else {
            handleOpenKeepsakeTab('playlist');
          }
        }}
      />

      {/* App-Wide High Contrast Mode Toggle (accessible in both live & preview modes) */}
      <button
        type="button"
        data-inspect-ignore="true"
        onClick={handleToggleHighContrast}
        aria-pressed={highContrastMode}
        aria-label={
          highContrastMode
            ? 'Disable High Contrast mode'
            : 'Enable High Contrast mode'
        }
        title={
          highContrastMode
            ? 'High Contrast: ON (tap to switch to standard)'
            : 'High Contrast: OFF (tap to switch to high contrast)'
        }
        className={`fixed top-8 right-3 sm:right-5 z-40 w-11 h-11 rounded-full flex items-center justify-center border-2 cursor-pointer transition-colors shadow-[2px_3px_0_rgba(0,0,0,0.85)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15] ${
          highContrastMode
            ? 'bg-[#facc15] text-[#0a0a0a] border-white hover:bg-[#fde047]'
            : 'bg-[#000000]/92 text-white border-[#facc15]/80 hover:border-[#facc15] hover:bg-[#facc15] hover:text-[#0a0a0a]'
        }`}
      >
        <Contrast className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
      </button>

      {enteredFilm ? (
        <Suspense
          fallback={
            <div className="min-h-[100svh] flex items-center justify-center bg-[#0a0a0a] text-[#fef9c3] px-6">
              <div className="paper-card-strong bg-[#171717] border-2 border-[#facc15] px-6 py-5 text-center shadow-[5px_6px_0_rgba(250,204,21,0.25)]">
                <span className="block font-type text-[10px] uppercase tracking-[0.2em] text-[#facc15]">
                  Table No. 27 · Stepping Inside
                </span>
                <p className="font-hand font-bold text-3xl text-[#fffefa] mt-1 m-0">
                  Opening your birthday film…
                </p>
              </div>
            </div>
          }
        >
          <BirthdayFilm
            onBackToRoad={() => {
              setEnteredFilm(false);
              window.scrollTo({ top: 0 });
            }}
            onShareToStory={(payload) => setStorySharePayload(payload)}
            confettiIntensity={confettiIntensity}
            hostUnlockAll={hostUnlockAll}
            countdownMode={countdownMode}
            insideMedia={insideMedia}
            openingPhotoUrl={openingPhotoUrl}
            onOpenHostPanel={() => {
              setInspectFocusRequest(null);
              setAdminTargetTab(null);
              setAdminTargetDay(null);
              setAdminOpen(true);
            }}
            onOpenInsideMediaEditor={() => {
              setInspectFocusRequest(null);
              setAdminTargetTab('inside');
              setAdminTargetDay(null);
              setAdminOpen(true);
            }}
          />
        </Suspense>
      ) : (
        <main className="relative">
          {/* Full-screen CSS Confetti Explosion when reaching the birthday */}
          {birthdayArrived && countdownConfettiKey > 0 && (
            <div
              key={`day0-${countdownConfettiKey}`}
              aria-hidden="true"
              className="fixed inset-0 pointer-events-none z-40 overflow-hidden"
            >
              {Array.from({ length: confettiIntensity }, (_, idx) => {
                const palette = ['#dc2626', '#facc15', '#0a0a0a', '#ffffff'];
                const angle =
                  (idx / confettiIntensity) * Math.PI * 2 +
                  ((idx % 3) - 1) * 0.1;
                const radius = 110 + ((idx * 47) % 240);
                const ex = Math.round(Math.cos(angle) * radius);
                const ey = Math.round(Math.sin(angle) * radius - 50);
                const er = ((idx * 137) % 720) - 360;
                return (
                  <span
                    key={idx}
                    className="anim-confetti-explosion absolute left-1/2 top-[28%] block border border-[#0a0a0a]"
                    style={
                      {
                        width: idx % 3 === 0 ? 12 : 8,
                        height: idx % 2 === 0 ? 15 : 10,
                        backgroundColor: palette[idx % 4],
                        '--ex': `${ex}px`,
                        '--ey': `${ey}px`,
                        '--er': `${er}deg`,
                        '--edur': `${1.6 + (idx % 5) * 0.16}s`,
                        '--edel': `${(idx % 6) * 0.04}s`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </div>
          )}

          {/* Opening Page Section Heading between StarryNightSky & DeskLockScreen */}
          <div id="section-sky" className="scroll-mt-10">
            <div
              {...inspectAttrs({
                tab: 'desk',
                label: 'Night Sky & Desk Background',
              })}
            >
              <PageSectionHeading
                eyebrow="Nightfall · Desk Above the City"
                title="Under the Birthday Sky"
                subtitle="Tap the pulsing stars around the desk, then explore the waiting notes below."
                compact
              />
            </div>

            {(birthdayArrived || hostUnlockAll || mainFilmUnlocked) && (
              <div className="max-w-[900px] mx-auto px-5 pt-6 relative z-20">
                <BirthdayInkBlotCard
                  onEnterFilm={handleEnterFilm}
                  onShareToStory={(payload) => setStorySharePayload(payload)}
                />
                {(birthdayArrived || hostUnlockAll) &&
                  (midnightWishEnabled || hostUnlockAll) && (
                    <MidnightWishComposer resetVersion={resetVersion} />
                  )}
              </div>
            )}

            <DeskLockScreen
              daysLeft={activeDaysLeft}
              countdownMode={countdownMode}
              countdownSeconds={activeCountdownSeconds}
              scrollProgress={scrollProgress}
              birthdayIso={birthdayIso}
              openingPhotoUrl={
                insideMedia['opening-polaroid']?.mediaUrl?.trim() || openingPhotoUrl
              }
              insideMedia={insideMedia}
              inkColor={customInkColor}
            />
          </div>

          <div id="section-road" className="scroll-mt-10">
            <TwelveDayRoad
              daysLeft={activeDaysLeft}
              countdownMode={countdownMode}
              birthdayArrived={birthdayArrived}
              mainFilmUnlocked={mainFilmUnlocked}
              unlockedMap={unlockedMap}
              day12Public={day12Public}
              encryptedMysteries={effectiveMysteries}
              brokenWaxSeals={brokenWaxSeals}
              onBreakWaxSeal={handleBreakWaxSeal}
              moonDiary={moonDiary}
              onSaveDiaryThought={handleSaveDiaryThought}
              tideSyncEnabled={tideSyncEnabled}
              onToggleTideSync={handleToggleTideSync}
              jumpToDayRequest={jumpToDayRequest}
              onUnlockDay={handleUnlockDay}
              onEnterFilm={handleEnterFilm}
              onShareToStory={(payload) => setStorySharePayload(payload)}
              onOpenReel={(day) => setActiveReelDay(day)}
              onOpenKeepsakeTab={handleOpenKeepsakeTab}
              resetVersion={resetVersion}
              confettiIntensity={confettiIntensity}
              hostUnlockAll={hostUnlockAll}
              hostDrafts={hostDrafts}
              onHostEditDay={handleHostEditRoadDay}
              onCardSeen={handleCardSeen}
              solvedQuizDays={solvedQuizDays}
              onSolveQuizDay={handleSolveQuizDay}
              completedMiniGameDays={completedMiniGameDays}
              onCompleteMiniGameDay={handleCompleteMiniGameDay}
            />

            <DeferredViewportSection minHeight={260} forceMount={forceMountBelowFold}>
              <RoadKeepsakeHub
                daysLeft={activeDaysLeft}
                countdownMode={countdownMode}
                birthdayIso={birthdayIso}
                unlockedMap={unlockedMap}
                brokenWaxSeals={brokenWaxSeals}
                moonDiary={moonDiary}
                onSaveDiaryThought={handleSaveDiaryThought}
                onJumpToRoadDay={handleJumpToRoadDay}
                openTabRequest={openTabRequest}
                resetVersion={resetVersion}
                solvedQuizDays={solvedQuizDays}
                finalVaultPublic={finalVaultPublic}
                unlockedVaultReward={unlockedVaultReward}
                onUnlockFinalVault={handleUnlockFinalVault}
                hostUnlockAll={hostUnlockAll}
              />
            </DeferredViewportSection>
          </div>

          <PaperTearDivider label="35mm Keepsakes & Gift" />
          <PageSectionHeading
            eyebrow="Keepsake Reel & Surprise"
            title="Snapshots & Confetti Gift"
            subtitle="Let the 35mm carousel drift or flip manually, then unwrap your birthday gift box."
          />

          <div id="section-carousel" className="scroll-mt-10">
            <DeferredViewportSection minHeight={300} forceMount={forceMountBelowFold}>
              <BirthdayPhotoCarousel
                openingPhotoUrl={openingPhotoUrl}
                insideMedia={insideMedia}
                unlockedMap={unlockedMap}
                day12Public={day12Public}
              />
            </DeferredViewportSection>
          </div>

          <div id="section-gift" className="scroll-mt-10">
            <DeferredViewportSection minHeight={300} forceMount={forceMountBelowFold}>
              <BirthdayGiftReveal
                birthdayArrived={birthdayArrived}
                daysLeft={activeDaysLeft}
                countdownMode={countdownMode}
                confettiIntensity={confettiIntensity}
                onShareToStory={(payload) => setStorySharePayload(payload)}
              />
            </DeferredViewportSection>
          </div>

          <PaperTearDivider />
          <PageSectionHeading
            eyebrow="Fountain Pen · Keepsake Ledger"
            title="The Guestbook Table"
            subtitle="Pass the fountain pen around — notes tuck straight into the host’s Vintage Mailbox."
            topMetaNode={
              <GuestbookReadTimeBadge
                notes={guestbookNotes}
                locked={hostUnlockAll ? false : guestbookLocked}
                variant="dark-bar"
              />
            }
          />

          <div
            id="section-guestbook"
            {...inspectAttrs({
              tab: 'mailbox',
              label: 'Guestbook Ledger & Vintage Mailbox',
            })}
            className="scroll-mt-10"
          >
            <DeferredViewportSection minHeight={300} forceMount={forceMountBelowFold}>
              <GuestbookSection
                notes={guestbookNotes}
                sealedCount={guestbookCount}
                inkColor={customInkColor}
                onNoteSubmitted={(nextNotes) => {
                  setGuestbookNotes(nextNotes);
                  setGuestbookCount(nextNotes.length);
                }}
                onNoteSeen={handleGuestbookNoteSeen}
                locked={hostUnlockAll ? false : guestbookLocked}
                daysLeft={activeDaysLeft}
                countdownMode={countdownMode}
                hostUnlockAll={hostUnlockAll}
                hostActuallySealed={guestbookLocked}
                onShareToStory={(payload) => setStorySharePayload(payload)}
              />
            </DeferredViewportSection>
          </div>

          <PaperTearDivider label="Constellation Journal" flip />
          <div
            id="section-journal"
            {...inspectAttrs({
              tab: 'birthday',
              label: 'Constellation Journal & Lock',
              subTarget: 'journal-lock',
            })}
            className="scroll-mt-10"
          >
            <DeferredViewportSection minHeight={300} forceMount={forceMountBelowFold}>
              <ConstellationJournal
                locked={hostUnlockAll ? false : journalLocked}
                daysLeft={activeDaysLeft}
                countdownMode={countdownMode}
                hostUnlockAll={hostUnlockAll}
                hostActuallySealed={journalLocked}
                onShareToStory={(payload) => setStorySharePayload(payload)}
              />
            </DeferredViewportSection>
          </div>
        </main>
      )}

      {/* Discreet Host Desk Mark (opens passcode-gated Admin Panel; invisible clutter-free link) */}
      <footer className="py-6 px-5 text-center relative z-10">
        <button
          type="button"
          onClick={() => {
            soundEngine.playPaperTap();
            setAdminOpen(true);
          }}
          className="bg-black/65 border border-white/20 font-type text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#fef9c3] hover:text-[#facc15] hover:border-[#facc15]/60 cursor-pointer py-1.5 px-3.5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]"
        >
          Table No. 27 · Host Seal
        </button>
      </footer>

      {showCreatorBar && (
        <Suspense fallback={null}>
          <CreatorBar
            daysLeft={activeDaysLeft}
            countdownMode={countdownMode}
            onChangeDaysLeft={handleChangeDaysLeft}
            previewFilm={enteredFilm}
            onToggleFilm={() => {
              if (enteredFilm) {
                setEnteredFilm(false);
              } else {
                handleEnterFilm();
              }
            }}
            darkMode={darkMode}
            onToggleDark={() => setDarkMode((d) => !d)}
            highContrastMode={highContrastMode}
            onToggleHighContrast={handleToggleHighContrast}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenAdmin={() => {
              soundEngine.playPaperTap();
              setAdminOpen(true);
            }}
            onHideBar={() => setShowCreatorBar(false)}
          />
        </Suspense>
      )}

      {hostUnlockAll && !adminOpen && (
        <div
          data-inspect-ignore="true"
          role="region"
          aria-label="Host Work Mode Controls"
          className={`fixed left-1/2 -translate-x-1/2 z-40 max-w-[94vw] bg-[#0a0a0a] text-[#fffefa] border-2 border-[#facc15] px-3 py-2 flex flex-wrap items-center justify-center gap-2 shadow-[4px_4px_0_rgba(0,0,0,0.65)] ${
            showCreatorBar ? 'bottom-16 sm:bottom-14' : 'bottom-3'
          }`}
        >
          <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#facc15]">
            ✦ Host Work Mode · All Unlocked
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setInspectMode((v) => !v);
            }}
            className={`border font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer ${
              inspectMode
                ? 'bg-[#dc2626] text-white border-white/50'
                : 'bg-[#171717] hover:bg-[#262626] text-[#facc15] border-[#facc15]'
            }`}
          >
            {inspectMode ? '⌖ Inspect: ON' : '⌖ Inspect & Edit'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setEnteredFilm((v) => !v);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
          >
            {enteredFilm ? 'View Landing Page →' : 'Open Birthday Film →'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setInspectFocusRequest(null);
              setAdminTargetTab(null);
              setAdminTargetDay(null);
              setAdminOpen(true);
            }}
            className="bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1 cursor-pointer"
          >
            ← Host Panel
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              setInspectMode(false);
              setHostWorkMode(false);
              setEnteredFilm(false);
            }}
            className="bg-transparent hover:bg-white/10 text-[#d4d4d4] border border-white/30 font-type text-[10px] font-bold uppercase px-2 py-1 cursor-pointer"
          >
            Visitor View
          </button>
        </div>
      )}

      {hostUnlockAll && inspectMode && !adminOpen && (
        <Suspense fallback={null}>
          <HostInspectOverlay
            active={hostUnlockAll && inspectMode && !adminOpen}
            enteredFilm={enteredFilm}
            onToggleView={() => {
              setEnteredFilm((v) => !v);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectTarget={handleSelectInspectTarget}
            onExitInspect={() => setInspectMode(false)}
          />
        </Suspense>
      )}

      {adminOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] px-6 py-4 text-center shadow-[5px_6px_0_#0a0a0a]">
                <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#991b1b]">
                  Table No. 27 · Host Seal
                </span>
                <p className="font-hand font-bold text-2xl text-[#0a0a0a] mt-1 m-0">
                  Opening Host Admin Panel…
                </p>
              </div>
            </div>
          }
        >
          <AdminPanelModal
            open={adminOpen}
            onClose={() => {
              setAdminOpen(false);
              setAdminTargetTab(null);
              setAdminTargetDay(null);
              setInspectFocusRequest(null);
            }}
            authenticated={adminAuthenticated}
            hasServerAuth={hasServerAuth}
            firebaseUser={firebaseUser}
            sessionToken={adminToken}
            adminSession={adminSession}
            onAuthChange={handleAdminAuthChange}
            hostWorkMode={hostWorkMode}
            onOpenSiteUnlocked={handleOpenSiteUnlocked}
            inspectMode={inspectMode}
            onStartInspectMode={handleStartInspectMode}
            inspectFocusRequest={inspectFocusRequest}
            initialTab={adminTargetTab}
            initialCheckpointDay={adminTargetDay}
            unlockedDaysCount={unlockedDaysCount}
            unlockedMap={unlockedMap}
            encryptedMysteries={effectiveMysteries}
            hostDrafts={hostDrafts}
            onHostDraftsLoaded={setHostDrafts}
            customStickers={customStickers}
            deskBackground={deskBackground}
            customInkColor={customInkColor}
            nebulaColor={nebulaColor}
            birthdayIso={birthdayIso}
            countdownMode={countdownMode}
            day12Public={day12Public}
            midnightWishEnabled={midnightWishEnabled}
            guestbookLocked={guestbookLocked}
            journalLocked={journalLocked}
            mainFilmUnlocked={mainFilmUnlocked}
            openingPhotoUrl={openingPhotoUrl}
            insideMedia={insideMedia}
            showCreatorBar={showCreatorBar}
            onToggleCreatorBar={() => setShowCreatorBar((v) => !v)}
            isDemoOverrideActive={demoDaysLeft !== null}
            onUseLiveCountdown={() => {
              setDemoDaysLeft(null);
              if (
                realTime.daysLeft > 0 &&
                !realTime.hasArrived &&
                enteredFilm &&
                !mainFilmUnlocked &&
                !hostWorkMode
              ) {
                setEnteredFilm(false);
              }
            }}
            onPublicStateUpdated={handleAdminPublicStateUpdated}
            daysLeft={activeDaysLeft}
            onChangeDaysLeft={handleChangeDaysLeft}
            enteredFilm={enteredFilm}
            onEnterFilm={handleEnterFilm}
            confettiIntensity={confettiIntensity}
            onChangeConfettiIntensity={handleChangeConfettiIntensity}
            onPreviewConfetti={handlePreviewConfetti}
          />
        </Suspense>
      )}

      {/* Non-destructive Host Confetti Preview Overlay (renders above modal without resetting countdown) */}
      {previewConfettiKey > 0 && (
        <div
          key={`preview-confetti-${previewConfettiKey}`}
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[60] overflow-hidden"
        >
          {Array.from({ length: confettiIntensity }, (_, idx) => {
            const palette = ['#dc2626', '#facc15', '#0a0a0a', '#ffffff'];
            const angle =
              (idx / confettiIntensity) * Math.PI * 2 +
              ((idx % 3) - 1) * 0.1;
            const radius = 120 + ((idx * 53) % 280);
            const ex = Math.round(Math.cos(angle) * radius);
            const ey = Math.round(Math.sin(angle) * radius - 45);
            const er = ((idx * 137) % 720) - 360;
            return (
              <span
                key={idx}
                className="anim-confetti-explosion absolute left-1/2 top-[34%] block border border-[#0a0a0a]"
                style={
                  {
                    width: idx % 3 === 0 ? 12 : 8,
                    height: idx % 2 === 0 ? 15 : 10,
                    backgroundColor: palette[idx % 4],
                    '--ex': `${ex}px`,
                    '--ey': `${ey}px`,
                    '--er': `${er}deg`,
                    '--edur': `${1.55 + (idx % 5) * 0.16}s`,
                    '--edel': `${(idx % 6) * 0.035}s`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      )}


      {/* Vintage-Telegram Dispatch Bubble + Animated Mail-Flag Thread Dock */}
      {(activeTelegram !== null ||
        telegramDrawerOpen ||
        telegramHistory.length > 0 ||
        unreadMailboxCount > 0) && (
        <Suspense fallback={null}>
          <SecretTelegramToast
            activeDispatch={activeTelegram}
            history={telegramHistory}
            unreadCount={unreadMailboxCount}
            hasBottomBar={showCreatorBar}
            onDismissActive={() => {
              if (activeTelegram?.source === 'mailbox') {
                setSeenMailboxIds(markMailboxIdsSeen([activeTelegram.id]));
              }
              setActiveTelegram(null);
            }}
            onOpenMailboxThread={handleOpenTelegramDrawer}
            drawerOpen={telegramDrawerOpen}
            onCloseDrawer={() => setTelegramDrawerOpen(false)}
            onShareToStory={(payload) => setStorySharePayload(payload)}
          />
        </Suspense>
      )}

      {/* Looping Analog Instagram Reel Viewer for Unlocked Checkpoints */}
      {activeReelDay !== null && (
        <Suspense fallback={null}>
          <InstagramReelViewer
            open={activeReelDay !== null}
            onClose={() => setActiveReelDay(null)}
            reels={unlockedReels}
            initialDay={activeReelDay}
            countdownMode={countdownMode}
            onShareToStory={(payload) => setStorySharePayload(payload)}
          />
        </Suspense>
      )}

      {/* Instagram Story / Reel 9:16 Memory Card Generator Modal */}
      {storySharePayload !== null && (
        <Suspense fallback={null}>
          <ShareToStoryModal
            open={storySharePayload !== null}
            onClose={() => setStorySharePayload(null)}
            initialPayload={storySharePayload}
            recipientName={insideProfile.name}
            ownerName={insideProfile.ownerName}
          />
        </Suspense>
      )}
    </div>
  );
}
