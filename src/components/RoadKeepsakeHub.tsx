import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Share2 } from 'lucide-react';
import {
  decryptMystery,
  type FinalVaultPublicConfig,
  type FinalVaultRewardPayload,
  type MoonDiaryEntry,
  type MysteryPayload,
} from '../lib/crypto';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCountdownUnit,
  formatOpenWait,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import {
  getFormatMeta,
  isDirectVideoUrl,
  isSafeMediaSrc,
} from './CheckpointExperienceFormats';
import { MoonPhaseCalendar } from './MoonPhaseCalendar';
import {
  getMoonPhaseInfo,
  MoonInkTideBackdrop,
  MoonPhaseIcon,
  triggerMoonHoverAudio,
} from './MoonPhaseIcon';
import { PassportShareModal } from './PassportShareModal';
import {
  buildPresetSpotifyUrls,
  CURATED_BIRTHDAY_PLAYLISTS,
  loadSavedCustomSpotifyUrl,
  loadSavedPlaylistId,
  parseSafeSpotifyUrl,
  saveCustomSpotifyUrl,
  savePlaylistId,
} from '../lib/playlist';

export type NavigationTabId =
  | 'passport'
  | 'diary'
  | 'calendar'
  | 'legend'
  | 'playlist';

export interface Tab {
  id: NavigationTabId;
  icon: string;
  label: string;
  meta: string;
}

const STORAGE_KEY_NAV_TAB = 'tfy-road-nav-tab-v1';
const VALID_NAV_TABS: readonly NavigationTabId[] = [
  'passport',
  'diary',
  'calendar',
  'legend',
  'playlist',
];

function isValidNavTab(value: unknown): value is NavigationTabId {
  return (
    typeof value === 'string' &&
    (VALID_NAV_TABS as readonly string[]).includes(value)
  );
}

function loadSavedNavTab(): NavigationTabId | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_NAV_TAB);
    if (saved === 'none') return null;
    if (saved === null) return 'passport';
    return isValidNavTab(saved) ? saved : 'passport';
  } catch {
    return 'passport';
  }
}

function persistNavTab(tab: NavigationTabId | null): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_NAV_TAB, tab ?? 'none');
  } catch {
    // Ignore storage failure in restricted environments
  }
}

interface RoadKeepsakeHubProps {
  daysLeft: number;
  countdownMode?: CountdownMode;
  birthdayIso?: string;
  unlockedMap: Record<number, MysteryPayload>;
  brokenWaxSeals: Record<number, boolean>;
  solvedQuizDays?: Record<number, boolean>;
  moonDiary: Record<number, MoonDiaryEntry>;
  onSaveDiaryThought: (day: number, text: string) => void;
  onJumpToRoadDay: (day: number) => void;
  openTabRequest?: { tab: NavigationTabId; seq: number } | null;
  resetVersion?: number;
  finalVaultPublic?: FinalVaultPublicConfig | null;
  unlockedVaultReward?: FinalVaultRewardPayload | null;
  onUnlockFinalVault?: (reward: FinalVaultRewardPayload) => void;
  hostUnlockAll?: boolean;
}

export function RoadKeepsakeHub({
  daysLeft,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  birthdayIso,
  unlockedMap,
  brokenWaxSeals,
  solvedQuizDays = {},
  moonDiary,
  onSaveDiaryThought,
  onJumpToRoadDay,
  openTabRequest = null,
  resetVersion = 0,
  finalVaultPublic = null,
  unlockedVaultReward = null,
  onUnlockFinalVault,
  hostUnlockAll = false,
}: RoadKeepsakeHubProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const isHourly = countdownMode === '12-hour';
  const [activeNavTab, setActiveNavTab] = useState<NavigationTabId | null>(() =>
    loadSavedNavTab()
  );
  const [tappedTabId, setTappedTabId] = useState<NavigationTabId | null>(null);
  const tapTimerRef = useRef<number | null>(null);
  const [tabSwipeDir, setTabSwipeDir] = useState<'left' | 'right' | null>(null);
  const [swipeDragX, setSwipeDragX] = useState(0);
  const [diaryDrafts, setDiaryDrafts] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const [k, v] of Object.entries(moonDiary)) {
      initial[Number(k)] = v.text;
    }
    return initial;
  });
  const [diarySavedDay, setDiarySavedDay] = useState<number | null>(null);
  const [vaultAnswerInput, setVaultAnswerInput] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [vaultChecking, setVaultChecking] = useState(false);
  const [passportShareOpen, setPassportShareOpen] = useState(false);
  const [slammedDays, setSlammedDays] = useState<Record<number, boolean>>({});
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(() =>
    loadSavedPlaylistId()
  );
  const [customSpotifyUrl, setCustomSpotifyUrl] = useState<string>(() =>
    loadSavedCustomSpotifyUrl()
  );
  const [customSpotifyDraft, setCustomSpotifyDraft] = useState<string>(() =>
    loadSavedCustomSpotifyUrl()
  );
  const [customSpotifyError, setCustomSpotifyError] = useState('');

  const hubSectionRef = useRef<HTMLElement | null>(null);
  const prevStampedMapRef = useRef<Record<number, boolean> | null>(null);
  const pendingSlamDaysRef = useRef<Set<number>>(new Set());
  const prevResetRef = useRef(resetVersion);
  const swipeTouchRef = useRef<{
    startX: number;
    startY: number;
    active: boolean;
    lockedAxis: 'h' | 'v' | null;
  }>({ startX: 0, startY: 0, active: false, lockedAxis: null });

  // Sync drafts if moonDiary updates from inside a road modal
  useEffect(() => {
    setDiaryDrafts((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(moonDiary)) {
        const dayNum = Number(k);
        if (next[dayNum] === undefined || next[dayNum] === '') {
          next[dayNum] = v.text;
        }
      }
      return next;
    });
  }, [moonDiary]);

  useEffect(() => {
    if (resetVersion !== prevResetRef.current) {
      prevResetRef.current = resetVersion;
      setDiaryDrafts({});
      setDiarySavedDay(null);
      setActiveNavTab('passport');
      persistNavTab('passport');
    }
  }, [resetVersion]);

  useEffect(() => {
    if (!openTabRequest) return;
    setTabSwipeDir(null);
    setActiveNavTab(openTabRequest.tab);
    persistNavTab(openTabRequest.tab);
    const el = document.getElementById('road-navigation-hub');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [openTabRequest]);

  // Keep saved tab synchronized across tabs or bfcache restores
  useEffect(() => {
    const syncFromStorage = () => {
      setActiveNavTab(loadSavedNavTab());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_NAV_TAB) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', syncFromStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', syncFromStorage);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const flushPendingSlams = useCallback(() => {
    if (activeNavTab !== 'passport' || pendingSlamDaysRef.current.size === 0) {
      return;
    }
    const daysToSlam = Array.from(pendingSlamDaysRef.current);
    pendingSlamDaysRef.current.clear();
    soundEngine.playInkThump();
    setSlammedDays((prev) => {
      const next = { ...prev };
      for (const d of daysToSlam) next[d] = true;
      return next;
    });
    window.setTimeout(() => {
      setSlammedDays((prev) => {
        const next = { ...prev };
        for (const d of daysToSlam) delete next[d];
        return next;
      });
    }, 1800);
  }, [activeNavTab]);

  // Detect newly unlocked/stamped Keepsake Stamps and slam them onto the Passport grid
  useEffect(() => {
    const currentStamped: Record<number, boolean> = {};
    for (let d = 1; d <= 12; d++) {
      const p = unlockedMap[d];
      currentStamped[d] = Boolean(
        p && brokenWaxSeals[d] && (p.type !== 'quiz' || solvedQuizDays[d])
      );
    }

    if (prevStampedMapRef.current === null) {
      prevStampedMapRef.current = currentStamped;
      return;
    }

    let added = false;
    for (let d = 1; d <= 12; d++) {
      if (currentStamped[d] && !prevStampedMapRef.current[d]) {
        pendingSlamDaysRef.current.add(d);
        added = true;
      }
    }
    prevStampedMapRef.current = currentStamped;

    if (added && activeNavTab === 'passport' && hubSectionRef.current) {
      const rect = hubSectionRef.current.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        flushPendingSlams();
      }
    }
  }, [unlockedMap, brokenWaxSeals, solvedQuizDays, activeNavTab, flushPendingSlams]);

  useEffect(() => {
    const el = hubSectionRef.current;
    if (!el || activeNavTab !== 'passport') return;
    if (pendingSlamDaysRef.current.size === 0) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      flushPendingSlams();
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      flushPendingSlams();
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          flushPendingSlams();
          obs.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [activeNavTab, flushPendingSlams]);

  const triggerHapticTap = useCallback((tab: NavigationTabId) => {
    setTappedTabId(null);
    window.requestAnimationFrame(() => {
      setTappedTabId(tab);
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
      tapTimerRef.current = window.setTimeout(() => {
        setTappedTabId((cur) => (cur === tab ? null : cur));
      }, 220);
    });
  }, []);

  const selectNavTab = useCallback(
    (tab: NavigationTabId | null, direction?: 'left' | 'right') => {
      if (tab) {
        soundEngine.playInkThump();
        triggerHapticTap(tab);
      } else {
        soundEngine.playPaperTap();
      }
      setTabSwipeDir(direction ?? null);
      setActiveNavTab(tab);
      persistNavTab(tab);
    },
    [triggerHapticTap]
  );

  const toggleNavTab = useCallback(
    (tab: NavigationTabId) => {
      soundEngine.playInkThump();
      triggerHapticTap(tab);
      setTabSwipeDir(null);
      setActiveNavTab((cur) => {
        const next = cur === tab ? null : tab;
        persistNavTab(next);
        return next;
      });
    },
    [triggerHapticTap]
  );

  const handleNavTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [role="slider"]')) {
        swipeTouchRef.current.active = false;
        return;
      }
      const touch = e.touches[0];
      swipeTouchRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        active: true,
        lockedAxis: null,
      };
    },
    []
  );

  const handleNavTouchMove = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const state = swipeTouchRef.current;
      if (!state.active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;

      if (state.lockedAxis === null) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          state.lockedAxis = 'v';
          return;
        }
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          state.lockedAxis = 'h';
        }
      }

      if (state.lockedAxis === 'h') {
        const clamped = Math.max(-42, Math.min(42, dx * 0.45));
        setSwipeDragX(clamped);
      }
    },
    []
  );

  const handleNavTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const state = swipeTouchRef.current;
      if (!state.active) return;
      state.active = false;
      setSwipeDragX(0);

      const touch = e.changedTouches[0];
      if (!touch || state.lockedAxis === 'v') return;
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;
      if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy) * 1.15) return;

      const curIdx = activeNavTab ? VALID_NAV_TABS.indexOf(activeNavTab) : -1;
      if (dx < 0) {
        const nextIdx = curIdx === -1 ? 0 : (curIdx + 1) % VALID_NAV_TABS.length;
        selectNavTab(VALID_NAV_TABS[nextIdx], 'left');
      } else {
        const prevIdx =
          curIdx === -1
            ? VALID_NAV_TABS.length - 1
            : (curIdx - 1 + VALID_NAV_TABS.length) % VALID_NAV_TABS.length;
        selectNavTab(VALID_NAV_TABS[prevIdx], 'right');
      }
    },
    [activeNavTab, selectNavTab]
  );

  const handleNavTouchCancel = useCallback(() => {
    swipeTouchRef.current.active = false;
    setSwipeDragX(0);
  }, []);

  const handleSaveThought = (day: number) => {
    const text = (diaryDrafts[day] ?? moonDiary[day]?.text ?? '').trim();
    soundEngine.playTypewriterBurst(6);
    onSaveDiaryThought(day, text);
    setDiaryDrafts((prev) => ({ ...prev, [day]: text }));
    setDiarySavedDay(day);
    window.setTimeout(() => {
      setDiarySavedDay((cur) => (cur === day ? null : cur));
    }, 2200);
  };

  const unlockedCount = Object.keys(unlockedMap).filter((k) => {
    const n = Number(k);
    return n >= 1 && n <= 12;
  }).length;

  const diarySavedCount = Object.keys(moonDiary).filter((k) => {
    const n = Number(k);
    return n >= 1 && n <= 12 && Boolean(moonDiary[n]?.text?.trim());
  }).length;

  const isFinalThreeDays = daysLeft <= 3;
  const tideIntensity =
    daysLeft <= 0 ? 1 : daysLeft === 1 ? 0.9 : daysLeft === 2 ? 0.65 : 0.42;

  const navigationTabs: (Tab & { shortLabel: string })[] = [
    {
      id: 'passport',
      icon: '✉',
      label: 'Stamp Passport',
      shortLabel: 'Passport',
      meta: `${unlockedCount}/12`,
    },
    {
      id: 'diary',
      icon: '☾',
      label: 'Moon Phase Diary',
      shortLabel: 'Diary',
      meta: `${diarySavedCount}/12`,
    },
    {
      id: 'calendar',
      icon: '🗓',
      label: 'Moon Phase Calendar',
      shortLabel: 'Calendar',
      meta: 'Cycle',
    },
    {
      id: 'legend',
      icon: 'ⓘ',
      label: 'Lunar Legend',
      shortLabel: 'Legend',
      meta: '5 phases',
    },
    {
      id: 'playlist',
      icon: '♫',
      label: 'Birthday Lo-Fi',
      shortLabel: 'Playlist',
      meta: `${CURATED_BIRTHDAY_PLAYLISTS.length} mixes`,
    },
  ];

  const activeTabIndex = activeNavTab
    ? navigationTabs.findIndex((t) => t.id === activeNavTab)
    : -1;
  const activeTabObj =
    activeTabIndex >= 0 ? navigationTabs[activeTabIndex] : null;
  const panelAnimClass =
    tabSwipeDir === 'left'
      ? 'anim-tab-slide-left'
      : tabSwipeDir === 'right'
      ? 'anim-tab-slide-right'
      : '';

  const renderHandDrawnIcon = (id: NavigationTabId, active: boolean) => {
    const stroke = active ? '#facc15' : '#0a0a0a';
    const accent = active ? '#fef08a' : '#dc2626';
    switch (id) {
      case 'passport':
        return (
          <svg
            viewBox="0 0 28 24"
            className="w-6 h-5 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M2.5 5.5 Q14 4.2 25.5 5.8 L25 19.2 Q14 20.4 3 19 Z"
              fill="none"
              stroke={stroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M3.2 6.4 L14 13.5 L24.8 6.4"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="20.5"
              cy="14.5"
              r="3.1"
              fill="none"
              stroke={accent}
              strokeWidth="1.3"
              strokeDasharray="2 1.5"
            />
          </svg>
        );
      case 'diary':
        return (
          <svg
            viewBox="0 0 28 24"
            className="w-6 h-5 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M15.5 4.2 C10.2 5.2 7.5 10.2 9.2 15.2 C10.8 19.6 15.8 20.8 19.8 18.6 C15.2 18.8 12.6 15.5 12.8 11.4 C13 8.1 14 5.9 15.5 4.2 Z"
              fill="none"
              stroke={stroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M19.5 5.5 L22.5 2.8 M19.5 10.2 L24 10.2"
              fill="none"
              stroke={accent}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'calendar':
        return (
          <svg
            viewBox="0 0 28 24"
            className="w-6 h-5 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M4 6.5 Q14 5.5 24 6.5 L23.5 20.5 Q14 21.5 4.5 20.5 Z"
              fill="none"
              stroke={stroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M4.2 10.2 L23.8 10"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M9 3.5 L9 7.2 M19 3.5 L19 7.2"
              fill="none"
              stroke={stroke}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle cx="10.2" cy="15.2" r="1.4" fill={accent} />
            <circle cx="17.8" cy="15.2" r="1.4" fill={stroke} />
          </svg>
        );
      case 'playlist':
        return (
          <svg
            viewBox="0 0 28 24"
            className="w-6 h-5 shrink-0"
            aria-hidden="true"
          >
            <rect
              x="2.8"
              y="5"
              width="22.4"
              height="14"
              rx="1.8"
              fill="none"
              stroke={stroke}
              strokeWidth="1.8"
            />
            <circle
              cx="9.5"
              cy="11.8"
              r="2.4"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
            />
            <circle
              cx="18.5"
              cy="11.8"
              r="2.4"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
            />
            <path
              d="M11.9 11.8 L16.1 11.8 M7 16.5 L21 16.5"
              fill="none"
              stroke={stroke}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'legend':
      default:
        return (
          <svg
            viewBox="0 0 28 24"
            className="w-6 h-5 shrink-0"
            aria-hidden="true"
          >
            <circle
              cx="14"
              cy="12"
              r="7.8"
              fill="none"
              stroke={stroke}
              strokeWidth="1.8"
              strokeDasharray="16 2.5"
            />
            <path
              d="M14 4.4 A7.6 7.6 0 0 1 14 19.6 Z"
              fill={accent}
              fillOpacity={active ? '0.85' : '0.75'}
            />
            <path
              d="M3.5 12 L5.8 12 M22.2 12 L24.5 12"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        );
    }
  };

  const getHandDrawnCardStyle = (
    id: NavigationTabId,
    isSelected: boolean
  ): string => {
    if (isSelected) {
      return 'bg-[#11100f] text-white border-[3px] border-[#0a0a0a] ring-2 ring-[#facc15] ring-inset shadow-[4px_5px_0_#991b1b] -translate-y-0.5';
    }
    switch (id) {
      case 'passport':
        return 'bg-[#fefce8] text-[#0a0a0a] border-2 border-dashed border-[#991b1b]/80 shadow-[2px_3px_0_rgba(10,10,10,0.22)] -rotate-[0.6deg] hover:rotate-0 hover:border-solid hover:border-[#0a0a0a] hover:bg-[#fef9c3] hover:shadow-[3px_4px_0_rgba(10,10,10,0.45)] active:rotate-0 active:border-solid active:border-[#0a0a0a] active:bg-[#171412] active:text-white active:shadow-[1px_1px_0_#0a0a0a] active:translate-y-[1px]';
      case 'diary':
        return 'bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a]/75 shadow-[3px_3px_0_rgba(10,10,10,0.2)] rotate-[0.55deg] hover:rotate-0 hover:border-[#0a0a0a] hover:bg-[#fefce8] hover:shadow-[3px_4px_0_rgba(10,10,10,0.45)] active:rotate-0 active:border-[#0a0a0a] active:bg-[#171412] active:text-white active:shadow-[1px_1px_0_#0a0a0a] active:translate-y-[1px]';
      case 'calendar':
        return 'bg-[#fef9c3]/75 text-[#0a0a0a] border-2 border-[#0a0a0a]/75 shadow-[2px_3px_0_rgba(153,27,27,0.24)] -rotate-[0.45deg] hover:rotate-0 hover:border-[#0a0a0a] hover:bg-[#fef08a]/85 hover:shadow-[3px_4px_0_rgba(10,10,10,0.45)] active:rotate-0 active:border-[#0a0a0a] active:bg-[#171412] active:text-white active:shadow-[1px_1px_0_#0a0a0a] active:translate-y-[1px]';
      case 'playlist':
        return 'bg-[#fef2f2] text-[#0a0a0a] border-2 border-[#991b1b]/75 shadow-[2px_3px_0_rgba(10,10,10,0.22)] -rotate-[0.5deg] hover:rotate-0 hover:border-[#0a0a0a] hover:bg-[#fee2e2] hover:shadow-[3px_4px_0_rgba(10,10,10,0.45)] active:rotate-0 active:border-[#0a0a0a] active:bg-[#171412] active:text-white active:shadow-[1px_1px_0_#0a0a0a] active:translate-y-[1px]';
      case 'legend':
      default:
        return 'bg-[#f5f0e1] text-[#0a0a0a] border-2 border-[#0a0a0a]/70 shadow-[2px_3px_0_rgba(10,10,10,0.24)] rotate-[0.6deg] hover:rotate-0 hover:border-[#0a0a0a] hover:bg-[#fefce8] hover:shadow-[3px_4px_0_rgba(10,10,10,0.45)] active:rotate-0 active:border-[#0a0a0a] active:bg-[#171412] active:text-white active:shadow-[1px_1px_0_#0a0a0a] active:translate-y-[1px]';
    }
  };

  return (
    <section
      ref={hubSectionRef}
      id="road-navigation-hub"
      aria-label="Road Keepsakes & Lunar Ledger"
      onTouchStart={handleNavTouchStart}
      onTouchMove={handleNavTouchMove}
      onTouchEnd={handleNavTouchEnd}
      onTouchCancel={handleNavTouchCancel}
      className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-8 pt-2 pb-10 scroll-mt-10"
    >
      <div className="paper-card-strong ruled-paper bg-[#fffefa] border-[3px] border-[#0a0a0a] shadow-[5px_6px_0_rgba(0,0,0,0.65)] text-[#0a0a0a] relative overflow-x-clip">
        <i className="paper-tape" />

        {/* Section Ledger Header */}
        <div className="px-4 sm:px-6 pt-5 pb-3 border-b border-dashed border-[#0a0a0a]/25 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#991b1b]">
              Roadside Keepsakes · Table No. 27
            </span>
            <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#0a0a0a] mt-0.5 m-0">
              Passport, Lunar Diary &amp; Cycle Atlas
            </h3>
          </div>
          {activeNavTab && activeTabObj && (
            <div className="flex items-center gap-2">
              <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] tabular-nums">
                {activeTabIndex + 1} / {navigationTabs.length} · {activeTabObj.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => selectNavTab(null)}
                aria-label="Collapse keepsake panel"
                className="font-type text-[9.5px] font-bold uppercase tracking-wider px-2.5 py-1 border border-[#0a0a0a]/55 bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fef08a] active:scale-[0.94] transition-transform cursor-pointer min-h-[34px] whitespace-nowrap"
              >
                Collapse
              </button>
            </div>
          )}
        </div>

        {/* Balanced Responsive Split Grid: Compact Sticky Top Rail on Mobile -> Sticky Left Rail + Wide Content Grid on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] items-start">
          {/* Reachable Sticky Hand-Drawn Tab Navigation Rail */}
          <aside className="sticky top-7 lg:top-10 lg:self-start z-20 bg-[#fffefa] border-b-2 lg:border-b-0 lg:border-r-2 border-[#0a0a0a] p-2.5 sm:p-3 lg:p-4">
            {/* 5-Slot Active Tab Progress Indicator */}
            <div
              role="progressbar"
              aria-label="Active keepsake tab indicator"
              aria-valuemin={0}
              aria-valuemax={navigationTabs.length}
              aria-valuenow={activeTabIndex >= 0 ? activeTabIndex + 1 : 0}
              aria-valuetext={
                activeTabObj
                  ? `${activeTabObj.label} (${activeTabIndex + 1} of ${navigationTabs.length})`
                  : `Collapsed (0 of ${navigationTabs.length})`
              }
              className="relative h-1.5 bg-[#0a0a0a]/10 border border-[#0a0a0a]/25 mb-2.5 overflow-hidden"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 grid grid-cols-5 pointer-events-none z-10"
              >
                <span className="border-r border-[#0a0a0a]/15" />
                <span className="border-r border-[#0a0a0a]/15" />
                <span className="border-r border-[#0a0a0a]/15" />
                <span className="border-r border-[#0a0a0a]/15" />
                <span />
              </div>
              <span
                aria-hidden="true"
                style={{
                  transform:
                    activeTabIndex >= 0
                      ? `translateX(${activeTabIndex * 100}%)`
                      : 'translateX(-100%)',
                  opacity: activeTabIndex >= 0 ? 1 : 0,
                }}
                className="block w-1/5 h-full bg-[#dc2626] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] relative"
              >
                <span className="absolute right-0 inset-y-0 w-2 bg-[#facc15]" />
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Countdown Keepsake Views"
              className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-2 sm:gap-2.5 select-none"
            >
              {navigationTabs.map((tab, idx) => {
                const isSelected = activeNavTab === tab.id;
                const isTapped = tappedTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`nav-tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-label={tab.label}
                    aria-selected={isSelected}
                    aria-controls={`nav-panel-${tab.id}`}
                    onClick={() => toggleNavTab(tab.id)}
                    onKeyDown={(e) => {
                      let nextIdx: number | null = null;
                      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                        nextIdx = (idx + 1) % navigationTabs.length;
                      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                        nextIdx =
                          (idx - 1 + navigationTabs.length) %
                          navigationTabs.length;
                      } else if (e.key === 'Home') {
                        nextIdx = 0;
                      } else if (e.key === 'End') {
                        nextIdx = navigationTabs.length - 1;
                      }
                      if (nextIdx !== null) {
                        e.preventDefault();
                        const nextTab = navigationTabs[nextIdx];
                        selectNavTab(
                          nextTab.id,
                          nextIdx > idx ? 'left' : 'right'
                        );
                        document
                          .getElementById(`nav-tab-${nextTab.id}`)
                          ?.focus();
                      }
                    }}
                    className={`group relative overflow-visible min-h-[54px] lg:min-h-[60px] px-2.5 py-2 text-left cursor-pointer transform-gpu transition-[transform,background-color,color,box-shadow,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] active:duration-75 ${
                      isTapped ? 'anim-haptic-tap' : ''
                    } ${getHandDrawnCardStyle(tab.id, isSelected)}`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-2 right-2 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] px-1.5 py-[1px] font-type text-[7.5px] font-extrabold uppercase tracking-widest shadow-[1px_2px_0_#0a0a0a] z-20"
                      >
                        ✓ Active
                      </span>
                    )}
                    {/* Distinct subtle inner corner / perforated paper motif per category */}
                    {tab.id === 'passport' && !isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 right-1.5 font-type text-[7.5px] font-bold uppercase tracking-widest text-[#991b1b]/80 group-active:text-[#fef08a]"
                      >
                        AIR MAIL
                      </span>
                    )}
                    {tab.id === 'diary' && !isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-1 left-2 w-[1.5px] bg-[#dc2626]/40 group-active:bg-[#facc15]"
                      />
                    )}
                    {tab.id === 'calendar' && !isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 top-0.5 h-[2px] border-t border-dotted border-[#0a0a0a]/45 group-active:border-[#facc15]"
                      />
                    )}
                    {tab.id === 'legend' && !isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 right-1.5 font-type text-[8px] font-bold text-[#991b1b]/75 group-active:text-[#facc15]"
                      >
                        ✦
                      </span>
                    )}
                    {tab.id === 'playlist' && !isSelected && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 right-1.5 font-type text-[7.5px] font-bold uppercase tracking-widest text-[#991b1b]/80 group-active:text-[#facc15]"
                      >
                        LO-FI
                      </span>
                    )}

                    <div
                      className={`relative z-10 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 ${
                        tab.id === 'diary' && !isSelected ? 'pl-1.5' : ''
                      }`}
                    >
                      {renderHandDrawnIcon(tab.id, isSelected)}
                      <div className="min-w-0">
                        <span
                          className={`block font-hand font-bold text-[1.25rem] sm:text-[1.35rem] leading-none truncate ${
                            isSelected
                              ? 'text-white'
                              : 'text-[#0a0a0a] group-active:text-white'
                          }`}
                        >
                          <span
                            className={`lg:hidden ${
                              isSelected
                                ? 'text-white'
                                : 'text-[#0a0a0a] group-active:text-white'
                            }`}
                          >
                            {tab.shortLabel}
                          </span>
                          <span
                            className={`hidden lg:inline ${
                              isSelected
                                ? 'text-white'
                                : 'text-[#0a0a0a] group-active:text-white'
                            }`}
                          >
                            {tab.label}
                          </span>
                        </span>
                        <span
                          className={`block font-type text-[9px] uppercase tracking-wider tabular-nums mt-0.5 leading-none ${
                            isSelected
                              ? 'text-[#fef08a] font-bold'
                              : 'text-[#171717] font-semibold group-active:text-[#fef08a]'
                          }`}
                        >
                          {tab.meta}
                        </span>
                      </div>
                    </div>

                    {/* Subtle Hand-Drawn Paper-Tear Active Indicator */}
                    {isSelected && (
                      <svg
                        viewBox="0 0 180 12"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-[7px] left-0 right-0 w-full h-[9px] z-20 overflow-visible"
                      >
                        <path
                          d="M 0 0 L 180 0 L 180 5 L 168 9 L 154 4 L 140 10 L 126 5 L 112 9 L 98 4 L 84 10 L 70 5 L 56 9 L 42 4 L 28 10 L 14 5 L 0 9 Z"
                          fill="#facc15"
                          stroke="#0a0a0a"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M 6 3.2 L 24 2.8 L 44 3.6 L 68 2.9 L 94 3.5 L 122 2.8 L 150 3.6 L 174 3"
                          fill="none"
                          stroke="#dc2626"
                          strokeWidth="1.2"
                          strokeDasharray="6 4"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Panel Content (One View Open at a Time, Staggered Entrance & Swipeable) */}
          <div className="min-w-0 p-4 sm:p-6 touch-pan-y">
            {!activeNavTab || !activeTabObj ? (
              <div className="py-10 px-4 text-center border-2 border-dashed border-[#0a0a0a]/25 bg-[#fefce8]/50">
                <p className="font-hand font-bold text-2xl text-[#0a0a0a] m-0">
                  Select any keepsake tab to open its ledger page.
                </p>
                <p className="font-type text-[10.5px] text-[#171717] mt-1 mb-0">
                  Your last selected tab stays remembered automatically across scrolls &amp; reloads.
                </p>
              </div>
            ) : (
              <>
                <div className="sm:hidden flex items-center justify-between gap-2 pb-2 mb-3 border-b border-dashed border-[#0a0a0a]/25">
                  <span className="font-type font-bold text-[10px] uppercase tracking-[0.16em] text-[#991b1b]">
                    {activeTabObj.label}
                  </span>
                  <span className="font-type text-[9.5px] font-bold text-[#171717]">
                    ← Swipe →
                  </span>
                </div>

                <div
                  style={
                    swipeDragX !== 0
                      ? {
                          transform: `translate3d(${swipeDragX.toFixed(1)}px, 0, 0)`,
                        }
                      : undefined
                  }
                  className="transition-transform duration-150 ease-out"
                >
                  {activeNavTab === 'passport' && (
                    <div
                      key="passport"
                      id="nav-panel-passport"
                      role="tabpanel"
                      aria-labelledby="nav-tab-passport"
                      className={`text-left ${panelAnimClass}`}
                    >
                      <div
                        style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
                        className="anim-tab-stagger flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#0a0a0a]/20"
                      >
                        <div>
                          <span className="block font-type text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                            Collector’s Route Passport &amp; 12 Clue Cipher · {isHourly ? 'Hours 12 → 1' : 'Days 12 → 1'}
                          </span>
                          <span className="block font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a] tabular-nums mt-0.5">
                            {unlockedCount} of 12 postmarked
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playPaperTap();
                            setPassportShareOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-1.5 cursor-pointer shadow-[2px_3px_0_#0a0a0a] whitespace-nowrap min-h-[38px]"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share Passport</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-stretch">
                        {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((d, idx) => {
                          const payload = unlockedMap[d];
                          const moon = getMoonPhaseInfo(d);
                          const sealBroken = Boolean(brokenWaxSeals[d]);
                          const isStamped = Boolean(
                            payload &&
                              sealBroken &&
                              (payload.type !== 'quiz' || solvedQuizDays[d])
                          );
                          const clueOrder = 13 - d;
                          const fmt = payload ? getFormatMeta(payload.type) : null;
                          const isFutureLocked = !hostUnlockAll && d < daysLeft;
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onJumpToRoadDay(d)}
                              style={
                                {
                                  '--stagger-delay': `${45 + idx * 28}ms`,
                                } as React.CSSProperties
                              }
                              className={`anim-tab-stagger p-3 border text-left grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 transition-colors cursor-pointer ${
                                isStamped
                                  ? 'bg-[#fefce8] border-2 border-[#991b1b] text-[#0a0a0a] hover:bg-[#fef08a]/70'
                                  : payload
                                  ? 'bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] hover:bg-[#fefce8]'
                                  : !isFutureLocked
                                  ? 'bg-[#fffefa] border border-[#0a0a0a]/75 text-[#0a0a0a] hover:bg-[#fefce8]'
                                  : 'bg-[#f5f3ec] border-dashed border-[#0a0a0a]/60 text-[#0a0a0a] hover:border-[#0a0a0a]'
                              }`}
                            >
                              <span
                                onMouseEnter={() =>
                                  triggerMoonHoverAudio(d, 'waxing')
                                }
                                className="group/moon relative shrink-0 inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-1 border border-[#0a0a0a] cursor-help"
                              >
                                {isFinalThreeDays && (
                                  <MoonInkTideBackdrop
                                    active
                                    intensity={tideIntensity}
                                    opacityScale={1}
                                    tone="gold"
                                    className="absolute -inset-1 rounded-full z-0"
                                  />
                                )}
                                <span className="relative z-10 inline-flex">
                                  <MoonPhaseIcon day={d} size={18} pulse />
                                </span>
                                <span
                                  role="tooltip"
                                  className="pointer-events-none opacity-0 scale-95 group-hover/moon:opacity-100 group-hover/moon:scale-100 transition-all duration-200 absolute left-0 bottom-full mb-2 w-48 z-30 bg-[#0a0a0a] text-white border border-[#facc15]/80 p-2 text-left shadow-[3px_4px_0_rgba(0,0,0,0.45)]"
                                >
                                  <span className="block font-type text-[8px] font-bold uppercase tracking-[0.14em] text-[#fef08a]">
                                    {moon.name}
                                  </span>
                                  <span className="block font-type text-[10px] leading-snug text-white mt-0.5">
                                    {moon.myth}
                                  </span>
                                </span>
                              </span>
                              <div className="min-w-0">
                                <span className="block font-type text-[9.5px] font-bold uppercase tracking-wider text-[#525252] tabular-nums truncate">
                                  {unitPrefix} {String(d).padStart(2, '0')} · Clue {clueOrder}/12
                                  {fmt ? ` · ${fmt.icon} ${fmt.shortTag}` : ''}
                                </span>
                                <span className="block font-hand font-bold text-lg leading-tight truncate text-[#0a0a0a]">
                                  {payload
                                    ? payload.stampLabel?.trim() || payload.title
                                    : !isFutureLocked
                                    ? 'Open · Enter code'
                                    : isHourly
                                    ? 'Awaiting hour'
                                    : 'Awaiting day'}
                                </span>
                                {isStamped && payload?.clueFragment?.trim() && (
                                  <span className="block font-type text-[10px] text-[#991b1b] font-bold truncate mt-0.5">
                                    “{payload.clueFragment.trim()}”
                                  </span>
                                )}
                              </div>
                              {isStamped ? (
                                <span className="relative shrink-0 inline-flex items-center justify-center">
                                  {slammedDays[d] && (
                                    <span
                                      aria-hidden="true"
                                      className="anim-ink-halo pointer-events-none absolute -inset-1.5 border-2 border-[#dc2626]"
                                    />
                                  )}
                                  <span
                                    aria-label={`Keepsake Stamp for ${unitPrefix} ${d}`}
                                    className={`relative border border-[#dc2626] bg-[#fffefa] text-[#991b1b] font-type text-[8px] font-bold uppercase px-1.5 py-0.5 ${
                                      slammedDays[d]
                                        ? 'anim-keepsake-ink-slam shadow-[1px_1px_0_rgba(153,27,27,0.35)]'
                                        : '-rotate-6'
                                    }`}
                                  >
                                    STAMP ✓
                                  </span>
                                </span>
                              ) : payload ? (
                                <span className="shrink-0 bg-[#facc15] border border-[#0a0a0a] text-[#0a0a0a] font-type text-[8px] font-bold uppercase px-1.5 py-0.5">
                                  Unseal
                                </span>
                              ) : !isFutureLocked ? (
                                <span className="shrink-0 border border-[#0a0a0a] bg-[#fefce8] font-type text-[8.5px] font-bold uppercase tracking-wider text-[#991b1b] px-1.5 py-0.5">
                                  Open
                                </span>
                              ) : (
                                <span className="shrink-0 font-type text-[9px] font-bold uppercase tracking-wider text-[#171717]">
                                  Locked
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Day 0 Final Birthday Vault / 12-Clue Cipher Finale */}
                      {finalVaultPublic?.enabled && (() => {
                        const stampedCount = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].filter(
                          (d) => {
                            const p = unlockedMap[d];
                            return Boolean(
                              p &&
                                brokenWaxSeals[d] &&
                                (p.type !== 'quiz' || solvedQuizDays[d])
                            );
                          }
                        ).length;

                        const allStampsReady = stampedCount >= 12 || hostUnlockAll;
                        const activeReward: FinalVaultRewardPayload | null =
                          finalVaultPublic.unlockMode === 'all-stamps'
                            ? allStampsReady
                              ? finalVaultPublic.directReward ?? null
                              : null
                            : unlockedVaultReward;

                        const handleUnlockVault = async (e: React.FormEvent) => {
                          e.preventDefault();
                          if (
                            !finalVaultPublic.encryptedReward ||
                            vaultChecking ||
                            !vaultAnswerInput.trim()
                          ) {
                            return;
                          }
                          setVaultChecking(true);
                          setVaultError('');
                          const dec = await decryptMystery(
                            vaultAnswerInput,
                            finalVaultPublic.encryptedReward
                          );
                          setVaultChecking(false);
                          if (!dec) {
                            soundEngine.playLockRattle();
                            setVaultError(
                              'That cipher answer does not quite match the 12 clues.'
                            );
                            return;
                          }
                          soundEngine.playUnlockChime();
                          soundEngine.playGrandfatherClockChime();
                          onUnlockFinalVault?.({
                            rewardType:
                              dec.type === 'photo' || dec.type === 'reel'
                                ? dec.type
                                : 'letter',
                            title: dec.title,
                            body: dec.letterBody || dec.caption,
                            mediaUrl: dec.mediaUrl,
                            signoff: dec.letterSignoff,
                          });
                        };

                        return (
                          <div className="mt-5 border-[3px] border-[#0a0a0a] bg-[#11100f] text-[#fffefa] p-4 sm:p-5 relative shadow-[4px_5px_0_#991b1b]">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5 mb-3">
                              <div>
                                <span className="block font-type text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#facc15]">
                                  ★ {isHourly ? 'Hour 0' : 'Day 0'} Finale · {stampedCount}/12 Stamps Collected
                                </span>
                                <h4 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-white mt-0.5 m-0">
                                  {finalVaultPublic.vaultTitle}
                                </h4>
                              </div>
                              <span className="font-type text-[9px] font-bold uppercase tracking-wider bg-[#dc2626] text-white px-2 py-1 border border-white/30">
                                {activeReward ? 'Vault Open ✓' : 'Final Mystery'}
                              </span>
                            </div>

                            {activeReward ? (
                              <div className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#facc15] p-4 ruled-paper anim-treat-pop">
                                <span className="inline-block border-2 border-[#dc2626] text-[#dc2626] font-type text-[9px] font-extrabold uppercase tracking-[0.16em] px-2 py-0.5 mb-2">
                                  {isHourly ? 'Hour 0' : 'Day 0'} Vault Unlocked
                                </span>
                                {isSafeMediaSrc(activeReward.mediaUrl) && (
                                  <div className="my-2.5 border-2 border-[#0a0a0a] bg-black overflow-hidden">
                                    {isDirectVideoUrl(activeReward.mediaUrl) ? (
                                      <video
                                        src={activeReward.mediaUrl}
                                        controls
                                        playsInline
                                        className="w-full max-h-72 object-contain mx-auto"
                                      />
                                    ) : (
                                      <img
                                        src={activeReward.mediaUrl}
                                        alt={activeReward.title}
                                        referrerPolicy="no-referrer"
                                        className="w-full max-h-72 object-cover"
                                      />
                                    )}
                                  </div>
                                )}
                                <h5 className="font-hand font-bold text-3xl text-[#0a0a0a] leading-tight mt-1 mb-2">
                                  {activeReward.title}
                                </h5>
                                <p className="font-type text-xs leading-relaxed text-[#171717] whitespace-pre-wrap m-0">
                                  {activeReward.body}
                                </p>
                                {activeReward.signoff && (
                                  <p className="font-hand font-bold text-2xl text-[#991b1b] mt-3 mb-0">
                                    {activeReward.signoff}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <p className="font-type text-xs leading-relaxed text-[#fef9c3] m-0">
                                  {finalVaultPublic.vaultRiddlePrompt}
                                </p>
                                {finalVaultPublic.unlockMode === 'all-stamps' ? (
                                    <div className="bg-white/10 border border-[#facc15]/50 p-3 font-type text-[11px] text-white">
                                      Gather all <strong>12 Passport Stamps</strong> across {isHourly ? 'Hours 12 → 1' : 'Days 12 → 1'} to open this Birthday Vault automatically ({stampedCount}/12 collected so far).
                                    </div>
                                ) : (
                                  <form
                                    onSubmit={handleUnlockVault}
                                    className="flex flex-col sm:flex-row gap-2"
                                  >
                                      <input
                                        type="text"
                                        value={vaultAnswerInput}
                                        onChange={(e) => setVaultAnswerInput(e.target.value)}
                                        placeholder="Enter the final combined secret answer..."
                                        aria-label={`${isHourly ? 'Hour 0' : 'Day 0'} Final Vault secret answer`}
                                        className="flex-1 bg-white text-[#0a0a0a] border-2 border-[#facc15] px-3 py-2 font-type text-xs uppercase tracking-wider"
                                      />
                                      <button
                                        type="submit"
                                        disabled={vaultChecking || !vaultAnswerInput.trim()}
                                        className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                      >
                                        {vaultChecking
                                          ? 'Unlocking…'
                                          : `Open ${isHourly ? 'Hour 0' : 'Day 0'} Vault →`}
                                      </button>
                                  </form>
                                )}
                                {vaultError && (
                                  <p className="font-type text-xs font-bold text-[#fca5a5] m-0">
                                    {vaultError}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {activeNavTab === 'diary' && (
                    <div
                      key="diary"
                      id="nav-panel-diary"
                      role="tabpanel"
                      aria-labelledby="nav-tab-diary"
                      className={`text-left ${panelAnimClass}`}
                    >
                      <div
                        style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
                        className="anim-tab-stagger grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-start sm:items-center gap-2 pb-2 mb-3 border-b border-[#0a0a0a]/20"
                      >
                        <div>
                          <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                            ☾ Moon Phase Diary · {isHourly ? '12 Hours to Birthday' : '12 Nights to Birthday'}
                          </span>
                          <p className="font-type text-[10.5px] text-[#171717] mt-0.5 mb-0">
                            Jot a personal thought under each {isHourly ? 'hour’s' : 'night’s'} moon once its crimson wax seal is cracked open.
                          </p>
                        </div>
                        <span className="font-type text-[10.5px] font-bold uppercase tracking-wider text-[#0a0a0a] tabular-nums">
                          {diarySavedCount} of 12 recorded
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                        {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((d, idx) => {
                          const moon = getMoonPhaseInfo(d);
                          const payload = unlockedMap[d];
                          const sealBroken = Boolean(brokenWaxSeals[d]);
                          const canJournal = Boolean(payload && sealBroken);
                          const draftValue =
                            diaryDrafts[d] ?? moonDiary[d]?.text ?? '';
                          const savedEntry = moonDiary[d];
                          const isJustSaved = diarySavedDay === d;

                          return (
                            <div
                              key={d}
                              style={
                                {
                                  '--stagger-delay': `${45 + idx * 28}ms`,
                                } as React.CSSProperties
                              }
                              className={`anim-tab-stagger p-3 border transition-colors grid grid-rows-[auto_1fr] gap-2.5 ${
                                canJournal
                                  ? 'bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] shadow-[2px_3px_0_rgba(0,0,0,0.18)]'
                                  : 'bg-[#f5f3ec] border-dashed border-[#0a0a0a]/45 text-[#171717]'
                              }`}
                            >
                              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
                                <span
                                  onMouseEnter={() =>
                                    triggerMoonHoverAudio(d, 'waxing')
                                  }
                                  className="shrink-0 inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-1 border border-[#0a0a0a] cursor-help"
                                >
                                  <MoonPhaseIcon day={d} size={20} pulse />
                                </span>
                                <div className="min-w-0">
                                  <span className="block font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b] truncate">
                                    {unitPrefix} {d} · {moon.name}
                                  </span>
                                  <span className="block font-type text-[10px] font-semibold text-[#0a0a0a] leading-snug truncate">
                                    {payload
                                      ? payload.title
                                      : d < daysLeft
                                      ? `Opens in ${formatOpenWait(daysLeft - d, countdownMode)}`
                                      : 'Code awaiting on the road'}
                                  </span>
                                </div>
                                {savedEntry?.text && (
                                  <span className="shrink-0 font-type text-[9px] font-bold uppercase tracking-wider bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 text-[#0a0a0a]">
                                    Recorded
                                  </span>
                                )}
                              </div>

                              {canJournal ? (
                                <div>
                                  <textarea
                                    rows={2}
                                    value={draftValue}
                                    onChange={(e) =>
                                      setDiaryDrafts((prev) => ({
                                        ...prev,
                                        [d]: e.target.value,
                                      }))
                                    }
                                    placeholder={`Write a personal thought beneath ${unitPrefix} ${d}’s ${moon.name.toLowerCase()}…`}
                                    aria-label={`Personal diary thought for ${unitPrefix} ${d}`}
                                    className="w-full border border-[#0a0a0a]/60 bg-[#fefce8] px-2.5 py-1.5 font-hand font-bold text-xl leading-snug text-[#0a0a0a] focus:outline-2 focus:outline-[#dc2626] resize-y"
                                  />
                                  <div className="mt-2 flex items-center justify-between gap-2">
                                    <span className="font-type text-[9px] font-semibold text-[#171717]">
                                      {isJustSaved
                                        ? '✦ Saved to your lunar diary!'
                                        : savedEntry?.updatedAt
                                        ? `Last saved ${new Date(
                                            savedEntry.updatedAt
                                          ).toLocaleDateString(undefined, {
                                            month: 'short',
                                            day: 'numeric',
                                          })}`
                                        : 'Private on this browser'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveThought(d)}
                                      className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 cursor-pointer active:scale-95 transition-transform"
                                    >
                                      {savedEntry?.text
                                        ? 'Update Note'
                                        : 'Save Note'}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="py-2 px-2.5 bg-[#0a0a0a]/[0.06] border border-dashed border-[#0a0a0a]/35 font-type text-[10.5px] leading-relaxed text-[#0a0a0a]">
                                  {payload
                                    ? `${unitPrefix} ${d} is unlocked — tap checkpoint ${d} on the road and break its crimson wax seal to open this diary page.`
                                    : d < daysLeft
                                    ? `Sealed until ${unitPrefix} ${d} arrives (${daysLeft - d} ${formatCountdownUnit(daysLeft - d, countdownMode)} left).`
                                    : `Unlock ${unitPrefix} ${d} on the road and crack its wax seal to write here.`}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeNavTab === 'calendar' && (
                    <div
                      key="calendar"
                      id="nav-panel-calendar"
                      role="tabpanel"
                      aria-labelledby="nav-tab-calendar"
                      className={panelAnimClass}
                    >
                      <MoonPhaseCalendar
                        embedded
                        staggerEntrance
                        daysLeft={daysLeft}
                        countdownMode={countdownMode}
                        birthdayIso={birthdayIso}
                        unlockedMap={unlockedMap}
                        brokenWaxSeals={brokenWaxSeals}
                        onSelectDay={(day) => {
                          onJumpToRoadDay(day);
                        }}
                      />
                    </div>
                  )}

                  {activeNavTab === 'legend' && (
                    <div
                      key="legend"
                      id="nav-panel-legend"
                      role="tabpanel"
                      aria-labelledby="nav-tab-legend"
                      className={`text-left ${panelAnimClass}`}
                    >
                      {(() => {
                        const currentDay = Math.max(0, Math.min(12, daysLeft));
                        const currentMoon = getMoonPhaseInfo(currentDay);
                        const cycleStops = [
                          {
                            day: 12,
                            range: `${unitPrefix} 12`,
                            title: 'New Moon · Seed in Dark',
                            desc: 'Dark sky stillness where the countdown begins and wishes take root unseen.',
                          },
                          {
                            day: 9,
                            range: isHourly ? 'Hours 11–8' : 'Days 11–8',
                            title: 'Waxing Crescent · First Glimmer',
                            desc: isHourly
                              ? 'Slender silver light grows each hour as early wax-sealed letters open.'
                              : 'Slender silver light grows each evening as early wax-sealed letters open.',
                          },
                          {
                            day: 7,
                            range: `${unitPrefix} 7`,
                            title: 'First Quarter · Balanced Meridian',
                            desc: isHourly
                              ? 'Half shadow, half sun—marking the midpoint of the twelve-hour road.'
                              : 'Half shadow, half sun—marking the midpoint of the twelve-day road.',
                          },
                          {
                            day: 4,
                            range: isHourly ? 'Hours 6–2' : 'Days 6–2',
                            title: 'Waxing Gibbous · Rising Bloom',
                            desc: isHourly
                              ? 'Swelling golden-pearl radiance intensifies each hour toward arrival.'
                              : 'Swelling golden-pearl radiance intensifies each night toward Birthday Eve.',
                          },
                          {
                            day: 0,
                            range: `${unitPrefix} 1 → 0`,
                            title: 'Full Glowing Moon · Birthday Halo',
                            desc: '100% illumination with a shimmering halo when the car reaches Table No. 27.',
                          },
                        ];

                        return (
                          <>
                            <div
                              style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
                              className="anim-tab-stagger flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-[#0a0a0a]/20"
                            >
                              <div>
                                <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                                  ⓘ Lunar Cycle Legend · {isHourly ? 'Hours 12 → 0' : 'Days 12 → 0'}
                                </span>
                                <p className="font-type text-[10.5px] text-[#171717] mt-0.5 mb-0">
                                  How each moon badge maps the waxing celestial cycle from dark stillness to birthday fullness.
                                </p>
                              </div>
                            </div>

                            {/* Current Position Cycle Spotlight */}
                            <div
                              style={{ '--stagger-delay': '45ms' } as React.CSSProperties}
                              className="anim-tab-stagger bg-[#0a0a0a] text-white border-2 border-[#0a0a0a] p-3.5 mb-3 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 relative overflow-hidden"
                            >
                              <MoonInkTideBackdrop
                                active={isFinalThreeDays}
                                intensity={tideIntensity}
                                opacityScale={0.9}
                                tone="gold"
                                className="absolute inset-0 z-0"
                              />
                              <span
                                onMouseEnter={() =>
                                  triggerMoonHoverAudio(currentDay, 'waxing')
                                }
                                className="relative z-10 justify-self-start inline-flex items-center justify-center rounded-full bg-[#121212] p-1.5 border border-[#facc15]/60 cursor-help"
                              >
                                <MoonPhaseIcon day={currentDay} size={28} pulse />
                              </span>
                              <div className="min-w-0 relative z-10">
                                <span className="block font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#fef08a]">
                                  Current Cycle Position · {unitPrefix} {currentDay} (
                                  {Math.round(currentMoon.illumination * 100)}% Lit)
                                </span>
                                <p className="font-hand font-bold text-2xl leading-none text-white mt-0.5 mb-1">
                                  {currentMoon.name} — {currentMoon.cycleStage}
                                </p>
                                <p className="font-type text-[10.5px] text-white leading-snug m-0">
                                  {currentMoon.myth}
                                </p>
                              </div>
                            </div>

                            {/* 5 Stage Cycle Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 items-stretch">
                              {cycleStops.map((stop, idx) => (
                                <div
                                  key={stop.range}
                                  style={
                                    {
                                      '--stagger-delay': `${95 + idx * 45}ms`,
                                    } as React.CSSProperties
                                  }
                                  onMouseEnter={() =>
                                    triggerMoonHoverAudio(stop.day, 'waxing')
                                  }
                                  className="anim-tab-stagger p-3 bg-[#fffefa] border border-[#0a0a0a]/45 text-[#0a0a0a] grid grid-rows-[auto_auto_1fr] gap-1.5 cursor-help hover:border-[#0a0a0a]"
                                >
                                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                                    <span className="inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-0.5 shrink-0">
                                      <MoonPhaseIcon day={stop.day} size={18} pulse />
                                    </span>
                                    <span className="font-type text-[9px] font-bold uppercase tracking-wider text-[#991b1b] truncate">
                                      {stop.range}
                                    </span>
                                  </div>
                                  <span className="font-hand font-bold text-lg leading-none text-[#0a0a0a]">
                                    {stop.title}
                                  </span>
                                  <span className="font-type text-[10px] leading-snug text-[#171717]">
                                    {stop.desc}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                  {activeNavTab === 'playlist' && (
                    <div
                      key="playlist"
                      id="nav-panel-playlist"
                      role="tabpanel"
                      aria-labelledby="nav-tab-playlist"
                      className={`text-left ${panelAnimClass}`}
                    >
                      {(() => {
                        const activePreset =
                          CURATED_BIRTHDAY_PLAYLISTS.find(
                            (p) => p.id === selectedPlaylistId
                          ) ?? CURATED_BIRTHDAY_PLAYLISTS[0];
                        const customParsed =
                          selectedPlaylistId === 'custom'
                            ? parseSafeSpotifyUrl(customSpotifyUrl)
                            : null;
                        const activeUrls =
                          customParsed ?? buildPresetSpotifyUrls(activePreset);
                        const isCustomActive = Boolean(customParsed);

                        const handlePickPreset = (presetId: string) => {
                          soundEngine.playPaperTap();
                          setSelectedPlaylistId(presetId);
                          savePlaylistId(presetId);
                          setCustomSpotifyError('');
                        };

                        const handleApplyCustomSpotify = (e: React.FormEvent) => {
                          e.preventDefault();
                          const parsed = parseSafeSpotifyUrl(customSpotifyDraft);
                          if (!parsed) {
                            soundEngine.playLockRattle();
                            setCustomSpotifyError(
                              'Paste a valid https://open.spotify.com/playlist/..., /album/..., or /track/... link.'
                            );
                            return;
                          }
                          soundEngine.playInkThump();
                          const normalized = parsed.externalUrl;
                          setCustomSpotifyUrl(normalized);
                          setCustomSpotifyDraft(normalized);
                          saveCustomSpotifyUrl(normalized);
                          setSelectedPlaylistId('custom');
                          savePlaylistId('custom');
                          setCustomSpotifyError('');
                        };

                        return (
                          <>
                            <div
                              style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
                              className="anim-tab-stagger flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#0a0a0a]/20"
                            >
                              <div>
                                <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                                  ♫ Curated Birthday Mixtape · Spotify &amp; Lo-Fi Sessions
                                </span>
                                <p className="font-type text-[10.5px] text-[#171717] mt-0.5 mb-0">
                                  Spin a warm lo-fi birthday session alongside the rainy cafe desk atmosphere.
                                </p>
                              </div>
                              <a
                                href={activeUrls.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 bg-[#0a0a0a] hover:bg-[#dc2626] text-white border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase tracking-wider px-2.5 py-1.5 transition-colors no-underline whitespace-nowrap"
                              >
                                <span>Open in Spotify</span>
                                <span aria-hidden="true">↗</span>
                              </a>
                            </div>

                            {/* Preset Selector Cards */}
                            <div
                              style={{ '--stagger-delay': '45ms' } as React.CSSProperties}
                              className="anim-tab-stagger grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-3.5"
                            >
                              {CURATED_BIRTHDAY_PLAYLISTS.map((preset) => {
                                const isSelected =
                                  !isCustomActive && selectedPlaylistId === preset.id;
                                return (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => handlePickPreset(preset.id)}
                                    aria-pressed={isSelected}
                                    className={`text-left p-3 border-2 cursor-pointer transition-all active:scale-[0.98] ${
                                      isSelected
                                        ? 'bg-[#0a0a0a] text-white border-[#0a0a0a] shadow-[3px_4px_0_#dc2626]'
                                        : 'bg-[#fffefa] text-[#0a0a0a] border-[#0a0a0a]/55 hover:border-[#0a0a0a] hover:bg-[#fefce8]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <span
                                        className={`font-type text-[8.5px] font-bold uppercase tracking-[0.14em] px-1.5 py-0.5 border ${
                                          isSelected
                                            ? 'bg-[#facc15] text-[#0a0a0a] border-[#facc15]'
                                            : 'bg-[#fefce8] text-[#991b1b] border-[#991b1b]/35'
                                        }`}
                                      >
                                        {preset.vibeTag}
                                      </span>
                                      <span
                                        className={`font-type text-[9px] font-bold uppercase ${
                                          isSelected ? 'text-[#facc15]' : 'text-[#525252]'
                                        }`}
                                      >
                                        {isSelected ? 'Spinning ♪' : 'Load'}
                                      </span>
                                    </div>
                                    <span
                                      className={`block font-hand font-bold text-xl leading-tight ${
                                        isSelected ? 'text-white' : 'text-[#0a0a0a]'
                                      }`}
                                    >
                                      {preset.title}
                                    </span>
                                    <span
                                      className={`block font-type text-[10px] leading-snug mt-1 ${
                                        isSelected ? 'text-[#fef9c3]' : 'text-[#525252]'
                                      }`}
                                    >
                                      {preset.subtitle}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Dark Cassette Deck Spotify Embed Frame */}
                            <div
                              style={{ '--stagger-delay': '90ms' } as React.CSSProperties}
                              className="anim-tab-stagger bg-[#11100f] text-white border-[2.5px] border-[#0a0a0a] p-3.5 sm:p-4 shadow-[4px_5px_0_#991b1b] mb-3.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-white/15">
                                <div className="min-w-0">
                                  <span className="block font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                                    {isCustomActive
                                      ? '★ Custom Table Mixtape Loaded'
                                      : `★ Side A · ${activePreset.title}`}
                                  </span>
                                  <p className="font-type text-[10.5px] text-white/85 m-0 mt-0.5">
                                    {isCustomActive
                                      ? 'Playing your pasted Spotify playlist inside the keepsake cassette deck.'
                                      : activePreset.trackNote}
                                  </p>
                                </div>
                                {isCustomActive && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePickPreset(CURATED_BIRTHDAY_PLAYLISTS[0].id)
                                    }
                                    className="font-type text-[9.5px] font-bold uppercase tracking-wider px-2.5 py-1 border border-[#facc15] bg-[#171412] text-[#facc15] hover:bg-[#facc15] hover:text-[#0a0a0a] cursor-pointer"
                                  >
                                    Back to Curated Mixes
                                  </button>
                                )}
                              </div>

                              <div className="bg-black border border-white/20 overflow-hidden">
                                <iframe
                                  title={
                                    isCustomActive
                                      ? 'Custom Birthday Spotify Player'
                                      : `${activePreset.title} Spotify Player`
                                  }
                                  src={activeUrls.embedUrl}
                                  width="100%"
                                  height="352"
                                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                  loading="lazy"
                                  className="w-full block border-0"
                                />
                              </div>
                            </div>

                            {/* Custom Spotify URL Paste Bar */}
                            <form
                              onSubmit={handleApplyCustomSpotify}
                              style={{ '--stagger-delay': '135ms' } as React.CSSProperties}
                              className="anim-tab-stagger bg-[#fefce8] border border-dashed border-[#0a0a0a]/45 p-3"
                            >
                              <label
                                htmlFor="custom-spotify-url-input"
                                className="block font-type text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#991b1b] mb-1.5"
                              >
                                Optional · Swap in your own Spotify Playlist / Album / Track link
                              </label>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  id="custom-spotify-url-input"
                                  type="url"
                                  value={customSpotifyDraft}
                                  onChange={(e) => {
                                    setCustomSpotifyDraft(e.target.value);
                                    if (customSpotifyError) setCustomSpotifyError('');
                                  }}
                                  placeholder="https://open.spotify.com/playlist/..."
                                  className="flex-1 bg-white text-[#0a0a0a] border border-[#0a0a0a]/60 px-2.5 py-1.5 font-type text-xs focus:outline-2 focus:outline-[#dc2626]"
                                />
                                <button
                                  type="submit"
                                  className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3.5 py-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  Load Mixtape →
                                </button>
                              </div>
                              {customSpotifyError && (
                                <p className="font-type text-[10px] font-bold text-[#dc2626] mt-1.5 mb-0">
                                  {customSpotifyError}
                                </p>
                              )}
                            </form>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <PassportShareModal
        open={passportShareOpen}
        onClose={() => setPassportShareOpen(false)}
        countdownMode={countdownMode}
        unlockedMap={unlockedMap}
        brokenWaxSeals={brokenWaxSeals}
        solvedQuizDays={solvedQuizDays}
      />
    </section>
  );
}

export const TwelveDayRoadTabs = RoadKeepsakeHub;

