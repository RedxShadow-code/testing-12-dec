import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import {
  decryptMystery,
  type EncryptedMystery,
  type MoonDiaryEntry,
  type MysteryPayload,
} from '../lib/crypto';
import type { HostCheckpointDraft } from '../lib/firestoreStore';
import { inspectAttrs } from '../lib/adminInspect';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  formatCountdownUnit,
  formatOpenWait,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { DailyFortune } from './DailyFortune';
import { DailyMysteryExperience } from './DailyMysteryExperience';
import {
  CheckpointExperienceBody,
  getFormatMeta,
} from './CheckpointExperienceFormats';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import {
  getMoonPhaseInfo,
  MoonInkTideBackdrop,
  MoonPhaseIcon,
  triggerMoonHoverAudio,
} from './MoonPhaseIcon';
import { MorningNotes } from './MorningNotes';
import { type NavigationTabId } from './RoadKeepsakeHub';
import { type StoryShareInput } from './SecretTelegramToast';
import {
  PadlockSvg,
  PaperCarSvg,
  RubberStampSvg,
  VintageDateStamp,
} from './PaperMotifs';

interface TwelveDayRoadProps {
  daysLeft: number;
  countdownMode?: CountdownMode;
  birthdayArrived?: boolean;
  mainFilmUnlocked?: boolean;
  unlockedMap: Record<number, MysteryPayload>;
  day12Public?: MysteryPayload | null;
  encryptedMysteries?: EncryptedMystery[];
  brokenWaxSeals: Record<number, boolean>;
  onBreakWaxSeal: (day: number) => void;
  solvedQuizDays?: Record<number, boolean>;
  onSolveQuizDay?: (day: number) => void;
  completedMiniGameDays?: Record<number, boolean>;
  onCompleteMiniGameDay?: (day: number) => void;
  moonDiary: Record<number, MoonDiaryEntry>;
  onSaveDiaryThought: (day: number, text: string) => void;
  tideSyncEnabled: boolean;
  onToggleTideSync: () => void;
  jumpToDayRequest?: { day: number; seq: number } | null;
  onUnlockDay: (
    day: number,
    payload: MysteryPayload,
    options?: { publishGlobal?: boolean }
  ) => void;
  onEnterFilm?: () => void;
  onShareToStory?: (payload: StoryShareInput) => void;
  onOpenReel?: (day: number) => void;
  onOpenKeepsakeTab?: (tab: NavigationTabId) => void;
  resetVersion?: number;
  confettiIntensity?: number;
  hostUnlockAll?: boolean;
  hostDrafts?: Record<number, HostCheckpointDraft>;
  onHostEditDay?: (day: number) => void;
  onCardSeen?: (
    day: number,
    payload: MysteryPayload,
    event: 'seal-broken' | 'view',
    method?: 'code' | 'public'
  ) => void;
}

interface ModalOrigin {
  dx: number;
  dy: number;
}

interface DriftPuff {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  size: number;
}

interface SkidMark {
  id: number;
  x: number;
  y: number;
  deg: number;
}

type TreatItem = (typeof CONFIG.UNLOCKED_POPUP_TREATS)[number];

const Y0 = 120;

// Deterministic [0, 1) hash so board scatter feels random yet stays stable across resizes
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function pickRandomTreat(excludeText?: string): TreatItem {
  const pool = CONFIG.UNLOCKED_POPUP_TREATS;
  const filtered =
    pool.length > 1 && excludeText
      ? pool.filter((item) => item.text !== excludeText)
      : pool;
  return filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0];
}


export function TwelveDayRoad({
  daysLeft,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  birthdayArrived = false,
  mainFilmUnlocked = false,
  unlockedMap,
  day12Public = null,
  encryptedMysteries = [],
  brokenWaxSeals,
  onBreakWaxSeal,
  solvedQuizDays = {},
  onSolveQuizDay,
  completedMiniGameDays = {},
  onCompleteMiniGameDay,
  moonDiary,
  onSaveDiaryThought,
  tideSyncEnabled,
  onToggleTideSync,
  jumpToDayRequest = null,
  onUnlockDay,
  onEnterFilm,
  onShareToStory,
  onOpenReel,
  onOpenKeepsakeTab,
  resetVersion = 0,
  confettiIntensity = 48,
  hostUnlockAll = false,
  hostDrafts = {},
  onHostEditDay,
  onCardSeen,
}: TwelveDayRoadProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const shortPrefix = formatCheckpointShortPrefix(countdownMode);
  const isHourly = countdownMode === '12-hour';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(340);
  const [roadSeen, setRoadSeen] = useState(false);
  const [visibleSigns, setVisibleSigns] = useState<Record<number, boolean>>({});
  const [carLen, setCarLen] = useState(28);
  const carLenRef = useRef(28);
  const animIdRef = useRef(0);
  const pathRef = useRef<SVGPathElement | null>(null);
  const dashRef = useRef<SVGPathElement | null>(null);
  const carElRef = useRef<HTMLDivElement | null>(null);
  const finishGateRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const { ref: stageRef, entered } = useSceneReveal<HTMLDivElement>(0.04);
  const [driveReplaySeed, setDriveReplaySeed] = useState(0);
  const [finishConfettiSeed, setFinishConfettiSeed] = useState(0);
  const [roadScrollPct, setRoadScrollPct] = useState(0);

  // Drifting smoke puffs & tire skid marks
  const [driftPuffs, setDriftPuffs] = useState<DriftPuff[]>([]);
  const [skidMarks, setSkidMarks] = useState<SkidMark[]>([]);
  const fxSeqRef = useRef(0);
  const lastFxTimeRef = useRef(0);

  // Sign animations & modal state
  const [shakingDay, setShakingDay] = useState<number | null>(null);
  const [swingingDay, setSwingingDay] = useState<number | null>(null);
  const [stampingDay, setStampingDay] = useState<number | null>(null);
  const [freshStampDay, setFreshStampDay] = useState<number | null>(null);
  const [pendingStampDay, setPendingStampDay] = useState<number | null>(null);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const [modalOrigin, setModalOrigin] = useState<ModalOrigin>({ dx: 0, dy: 0 });
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [checking, setChecking] = useState(false);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [rattleLock, setRattleLock] = useState(false);
  const [confettiSeed, setConfettiSeed] = useState(0);

  // Randomized birthday wish / cafe menu pop-up when clicking an unlocked day
  const [activeTreat, setActiveTreat] = useState<TreatItem | null>(null);
  const [treatKey, setTreatKey] = useState(0);

  const [crackingSealDay, setCrackingSealDay] = useState<number | null>(null);
  const [hostPreviewActive, setHostPreviewActive] = useState(false);
  const [hostPreviewSealed, setHostPreviewSealed] = useState(false);
  const [crackingHostPreview, setCrackingHostPreview] = useState(false);
  const [hostTestCodeMode, setHostTestCodeMode] = useState(false);

  // Moon Phase Diary drafts inside checkpoint modal
  const [modalDiaryOpen, setModalDiaryOpen] = useState(false);
  const [diaryDrafts, setDiaryDrafts] = useState<Record<number, string>>(() => {
    const initial: Record<number, string> = {};
    for (const [k, v] of Object.entries(moonDiary)) {
      initial[Number(k)] = v.text;
    }
    return initial;
  });
  const [diarySavedDay, setDiarySavedDay] = useState<number | null>(null);

  const isBirthdayNow = birthdayArrived || daysLeft <= 0;
  const prevResetVersionRef = useRef(resetVersion);
  const prevBirthdayNowRef = useRef(isBirthdayNow);
  const prevSyncDaysRef = useRef(daysLeft);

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
    if (resetVersion !== prevResetVersionRef.current) {
      prevResetVersionRef.current = resetVersion;
      setCrackingSealDay(null);
      setDiaryDrafts({});
      setDiarySavedDay(null);
    }
  }, [resetVersion]);

  // Trigger the deeper grandfather clock chime when the TwelveDayRoad reaches her birthday
  useEffect(() => {
    if (!prevBirthdayNowRef.current && isBirthdayNow) {
      soundEngine.playGrandfatherClockChime();
    }
    prevBirthdayNowRef.current = isBirthdayNow;
  }, [isBirthdayNow]);

  const closestBirthdayDay =
    daysLeft <= 0 ? 0 : Math.min(12, Math.max(1, daysLeft));

  const scrollToClosestBirthdayDay = useCallback(() => {
    const targetEl =
      closestBirthdayDay === 0
        ? finishGateRef.current
        : containerRef.current?.querySelector<HTMLElement>(
            `[data-day="${closestBirthdayDay}"]`
          ) ?? null;
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [closestBirthdayDay]);

  // Handle jump-to-day requests from RoadKeepsakeHub calendar
  useEffect(() => {
    if (!jumpToDayRequest) return;
    const day = jumpToDayRequest.day;
    const btn = containerRef.current?.querySelector<HTMLButtonElement>(
      `button[data-day="${day}"]`
    );
    if (!btn) return;
    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (day >= daysLeft) {
      setSwingingDay(day);
      window.setTimeout(() => setSwingingDay(null), 500);
    } else {
      soundEngine.playLockRattle();
      setShakingDay(day);
      window.setTimeout(() => setShakingDay(null), 440);
    }
  }, [jumpToDayRequest, daysLeft]);

  // Tide Sync: smoothly scroll to center the day currently closest to the birthday as the countdown moves
  useEffect(() => {
    if (!tideSyncEnabled) {
      prevSyncDaysRef.current = daysLeft;
      return;
    }
    if (prevSyncDaysRef.current !== daysLeft) {
      prevSyncDaysRef.current = daysLeft;
      const timer = window.setTimeout(() => {
        scrollToClosestBirthdayDay();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [daysLeft, tideSyncEnabled, scrollToClosestBirthdayDay]);

  const isFinalThreeDays = daysLeft <= 3;
  const tideIntensity =
    daysLeft <= 0 ? 1 : daysLeft === 1 ? 0.9 : daysLeft === 2 ? 0.65 : 0.42;

  // Measure road width responsively
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setWidth(w);
    };
    updateWidth();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateWidth);
      ro.observe(el);
    }
    window.addEventListener('resize', updateWidth);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  const isDesktop = width >= 768;

  // Responsive road geometry: bigger desktop highway + sweeping drift curves + randomly placed boards
  const geo = useMemo(() => {
    const W = Math.max(280, width);
    const SP = W >= 768 ? 240 : 165;
    const A = W >= 768 ? Math.min(290, W * 0.27) : Math.min(48, W * 0.12);
    const roadStroke = W >= 768 ? 96 : 50;
    const dashStroke = W >= 768 ? 5 : 3;
    const signH = W >= 768 ? 162 : 118;
    const carW = W >= 768 ? 104 : 62;
    const carH = W >= 768 ? 52 : 31;
    const dw =
      W >= 768
        ? 192
        : Math.min(118, Math.max(92, (W - 2 * A - 58) / 2));
    const sideGap = W >= 768 ? 86 : 48;

    const Ye = Y0 + SP * 12;
    const H = Ye + (W >= 768 ? 250 : 185);
    const rx = (y: number) => W / 2 + Math.sin((y / Ye) * Math.PI * 10) * A;

    const cum: number[] = [0];
    let pathD = `M${rx(0).toFixed(1)},0`;
    const steps = Math.floor(Ye / 10);
    for (let i = 1; i <= steps; i++) {
      const y = i * 10;
      const px = rx(y);
      cum[i] = cum[i - 1] + Math.hypot(px - rx(y - 10), 10);
      pathD += ` L${px.toFixed(1)},${y}`;
    }

    const checkpoints = Array.from({ length: 12 }, (_, idx) => {
      const day = 12 - idx;
      const yJitter = Math.round((seededUnit(idx * 31 + 7) - 0.5) * (SP * 0.44));
      const y = Math.max(85, Math.min(Ye - 70, Y0 + idx * SP + yJitter));
      const cx = rx(y);

      const leftSpace = cx - roadStroke / 2 - 14;
      const rightSpace = W - (cx + roadStroke / 2 + 14);
      const preferLeft = seededUnit(idx * 43 + 11) > 0.48;
      let isLeft = preferLeft;
      if (isLeft && leftSpace < dw + sideGap && rightSpace >= dw + sideGap) {
        isLeft = false;
      } else if (!isLeft && rightSpace < dw + sideGap && leftSpace >= dw + sideGap) {
        isLeft = true;
      } else if (leftSpace < dw + sideGap && rightSpace < dw + sideGap) {
        isLeft = leftSpace >= rightSpace;
      }

      const availSpace = isLeft ? leftSpace : rightSpace;
      const maxExtra = Math.max(0, Math.min(W >= 768 ? 145 : 20, availSpace - dw - sideGap));
      const gap = sideGap + Math.round(seededUnit(idx * 59 + 19) * maxExtra);

      const px = isLeft ? cx - gap - dw : cx + gap;
      const left = Math.max(6, Math.min(W - dw - 6, px));
      const tilt = Number(((seededUnit(idx * 71 + 3) - 0.5) * 12).toFixed(1));

      return {
        day,
        idx,
        y,
        isLeft,
        left,
        dw,
        signH,
        tilt,
        cumLen: cum[Math.max(0, Math.min(steps, Math.round(y / 10)))] ?? 0,
      };
    });

    return {
      W,
      A,
      SP,
      Ye,
      H,
      roadStroke,
      dashStroke,
      carW,
      carH,
      pathD,
      checkpoints,
      totalLen: cum[steps] ?? 0,
    };
  }, [width]);

  // Move dashed yellow center line + update top hand-drawn road scroll progress bar
  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      if (dashRef.current) {
        dashRef.current.style.strokeDashoffset = `${-window.scrollY * 0.5}`;
      }
      const sec = sectionRef.current;
      if (sec) {
        const rect = sec.getBoundingClientRect();
        const totalTravel = Math.max(200, sec.offsetHeight - window.innerHeight * 0.65);
        const passed = window.innerHeight * 0.35 - rect.top;
        const pct = Math.max(0, Math.min(1, passed / totalTravel));
        setRoadScrollPct(pct);
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    updateScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Observe when road & individual signposts enter viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const roadObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRoadSeen(true);
          roadObs.disconnect();
        }
      },
      { threshold: 0.06 }
    );
    roadObs.observe(el);

    const signObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const dAttr = entry.target.getAttribute('data-day');
            if (dAttr) {
              const dNum = Number(dAttr);
              setVisibleSigns((prev) =>
                prev[dNum] ? prev : { ...prev, [dNum]: true }
              );
            }
            signObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    const buttons = el.querySelectorAll<HTMLElement>('[data-day]');
    buttons.forEach((btn) => signObs.observe(btn));

    return () => {
      roadObs.disconnect();
      signObs.disconnect();
    };
  }, [geo]);

  // Position car along SVG path, adding controlled drift slip angle + puffs on curves
  const placeCarAtLength = useCallback(
    (len: number, speedFactor = 0) => {
      const pathEl = pathRef.current;
      const carEl = carElRef.current;
      if (!pathEl || !carEl || geo.totalLen <= 8) return;
      try {
        const clamped = Math.max(0, Math.min(geo.totalLen - 6, len));
        const a = pathEl.getPointAtLength(clamped);
        const b = pathEl.getPointAtLength(Math.min(geo.totalLen, clamped + 6));
        const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

        // Calculate curvature to drive realistic counter-steer drift slip angle
        const back = pathEl.getPointAtLength(Math.max(0, clamped - 22));
        const ahead = pathEl.getPointAtLength(
          Math.min(geo.totalLen, clamped + 22)
        );
        const degBack =
          (Math.atan2(a.y - back.y, a.x - back.x) * 180) / Math.PI;
        const degAhead =
          (Math.atan2(ahead.y - a.y, ahead.x - a.x) * 180) / Math.PI;
        let dAng = degAhead - degBack;
        if (dAng > 180) dAng -= 360;
        if (dAng < -180) dAng += 360;

        // Exaggerate tail-out drift angle while moving through curves
        const driftSlip =
          speedFactor > 0.08
            ? Math.max(-28, Math.min(28, dAng * 2.1 * speedFactor))
            : 0;

        carEl.style.transform = `translate(${a.x - geo.carW / 2}px, ${
          a.y - geo.carH / 2
        }px) rotate(${deg + driftSlip}deg)`;

        // Spawn tire smoke puffs & skid marks when drifting through a bend
        const now = performance.now();
        if (
          speedFactor > 0.2 &&
          Math.abs(driftSlip) > 7 &&
          now - lastFxTimeRef.current > 85
        ) {
          lastFxTimeRef.current = now;
          const id = ++fxSeqRef.current;
          const puff: DriftPuff = {
            id,
            x: a.x - Math.cos((deg * Math.PI) / 180) * (geo.carW * 0.35),
            y: a.y - Math.sin((deg * Math.PI) / 180) * (geo.carW * 0.35),
            px: (Math.random() - 0.5) * 26,
            py: -10 - Math.random() * 18,
            size: geo.W >= 768 ? 14 : 10,
          };
          const skid: SkidMark = {
            id,
            x: a.x,
            y: a.y,
            deg: deg + driftSlip * 0.65,
          };
          setDriftPuffs((prev) => [...prev.slice(-10), puff]);
          setSkidMarks((prev) => [...prev.slice(-18), skid]);
          window.setTimeout(() => {
            setDriftPuffs((prev) => prev.filter((p) => p.id !== id));
          }, 560);
          window.setTimeout(() => {
            setSkidMarks((prev) => prev.filter((s) => s.id !== id));
          }, 2200);
        }
      } catch {
        // Ignore before SVG mount
      }
    },
    [geo]
  );

  // Drive (and drift!) car to today's checkpoint whenever road is seen, daysLeft changes, or replay is clicked
  useEffect(() => {
    const targetCheckpoint = geo.checkpoints.find((c) => c.day === daysLeft);
    const targetLen =
      daysLeft > 12
        ? 28
        : daysLeft <= 0
        ? Math.max(0, geo.totalLen - 12)
        : targetCheckpoint
        ? targetCheckpoint.cumLen
        : 28;

    if (!roadSeen) {
      placeCarAtLength(carLenRef.current, 0);
      return;
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      carLenRef.current = targetLen;
      setCarLen(targetLen);
      placeCarAtLength(targetLen, 0);
      return;
    }

    const startLen = driveReplaySeed > 0 ? 28 : carLenRef.current;
    const startTime = performance.now();
    const dist = Math.abs(targetLen - startLen);
    const duration = Math.min(3000, 1000 + dist * 0.9);
    const id = ++animIdRef.current;

    const tick = (now: number) => {
      if (id !== animIdRef.current) return;
      const k = Math.min(1, (now - startTime) / duration);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      // Speed peaks in the middle of the drive for realistic drift slip
      const speedFactor = Math.sin(k * Math.PI);
      const cur = startLen + (targetLen - startLen) * eased;
      carLenRef.current = cur;
      placeCarAtLength(cur, speedFactor);
      if (k < 1) {
        requestAnimationFrame(tick);
      } else {
        setCarLen(targetLen);
        placeCarAtLength(targetLen, 0);
        if (isBirthdayNow) {
          setFinishConfettiSeed((s) => s + 1);
        }
      }
    };

    requestAnimationFrame(tick);
  }, [daysLeft, isBirthdayNow, roadSeen, geo, driveReplaySeed, placeCarAtLength]);

  // Trigger CSS confetti explosion on Finish Gate when scrolled into view on her birthday
  useEffect(() => {
    if (!isBirthdayNow) return;
    const gateEl = finishGateRef.current;
    if (!gateEl) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setFinishConfettiSeed((s) => s + 1);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(gateEl);
    return () => obs.disconnect();
  }, [isBirthdayNow]);

  useEffect(() => {
    placeCarAtLength(carLen, 0);
  }, [geo, carLen, placeCarAtLength]);

  const triggerRoadStamp = useCallback((day: number) => {
    soundEngine.playInkThump();
    setStampingDay(day);
    setFreshStampDay(day);
    window.setTimeout(() => {
      setStampingDay((cur) => (cur === day ? null : cur));
    }, 1250);
    window.setTimeout(() => {
      setFreshStampDay((cur) => (cur === day ? null : cur));
    }, 2400);
  }, []);

  const handleCloseModal = () => {
    const toStamp = pendingStampDay;
    setActiveDay(null);
    setPendingStampDay(null);
    setHostPreviewActive(false);
    setHostPreviewSealed(false);
    setCrackingHostPreview(false);
    setHostTestCodeMode(false);
    if (toStamp !== null) {
      window.setTimeout(() => triggerRoadStamp(toStamp), 120);
    }
  };

  const handleTapSign = (
    day: number,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const isLocked = hostUnlockAll ? false : day < daysLeft;
    if (isLocked) {
      soundEngine.playLockRattle();
      setShakingDay(null);
      window.setTimeout(() => setShakingDay(day), 10);
      window.setTimeout(() => setShakingDay(null), 440);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - window.innerWidth / 2;
    const dy = rect.top + rect.height / 2 - window.innerHeight / 2;
    const shouldAutoOpenDay12 =
      day === 12 && !unlockedMap[12] && Boolean(day12Public);
    const alreadyUnlocked = Boolean(unlockedMap[day]) || shouldAutoOpenDay12;

    if (shouldAutoOpenDay12 && day12Public) {
      soundEngine.playUnlockChime();
      onUnlockDay(12, day12Public, { publishGlobal: false });
      triggerRoadStamp(12);
    } else {
      soundEngine.playPaperTap();
    }

    const immediateSeenPayload =
      unlockedMap[day] ?? (day === 12 ? day12Public : null);
    if (alreadyUnlocked && brokenWaxSeals[day] && !hostUnlockAll && immediateSeenPayload) {
      const isPublicDay12 =
        day === 12 &&
        Boolean(day12Public) &&
        !encryptedMysteries.some((m) => m.day === 12);
      onCardSeen?.(
        day,
        immediateSeenPayload,
        'view',
        isPublicDay12 ? 'public' : 'code'
      );
    }

    setSwingingDay(day);
    window.setTimeout(() => {
      setSwingingDay(null);
      setModalOrigin({ dx, dy });
      setCodeInput('');
      setCodeError('');
      setJustUnlocked(false);
      setRattleLock(false);
      setPendingStampDay(null);
      setHostTestCodeMode(false);
      setHostPreviewSealed(false);
      const hasHostCard =
        hostUnlockAll &&
        !alreadyUnlocked &&
        Boolean(hostDrafts[day] ?? (day === 12 ? day12Public : undefined));
      setHostPreviewActive(hasHostCard);
      if (alreadyUnlocked && brokenWaxSeals[day]) {
        setActiveTreat(pickRandomTreat());
        setTreatKey((k) => k + 1);
        soundEngine.playTypewriterBurst(12);
      } else {
        setActiveTreat(null);
      }
      setCrackingSealDay(null);
      setModalDiaryOpen(false);
      setActiveDay(day);
    }, 360);
  };

  const handleSaveDiaryThought = (day: number) => {
    const text = (diaryDrafts[day] ?? moonDiary[day]?.text ?? '').trim();
    soundEngine.playTypewriterBurst(6);
    onSaveDiaryThought(day, text);
    setDiaryDrafts((prev) => ({ ...prev, [day]: text }));
    setDiarySavedDay(day);
    window.setTimeout(() => {
      setDiarySavedDay((cur) => (cur === day ? null : cur));
    }, 2200);
  };

  const handleBreakWaxSeal = () => {
    if (activeDay === null || crackingSealDay === activeDay) return;
    const targetDay = activeDay;
    soundEngine.playWaxCrack(targetDay);
    setCrackingSealDay(targetDay);

    const seenPayload =
      unlockedMap[targetDay] ?? (targetDay === 12 ? day12Public : null);
    if (!hostUnlockAll && seenPayload) {
      const isPublicDay12 =
        targetDay === 12 &&
        Boolean(day12Public) &&
        !encryptedMysteries.some((m) => m.day === 12);
      onCardSeen?.(
        targetDay,
        seenPayload,
        'seal-broken',
        isPublicDay12 ? 'public' : 'code'
      );
    }

    window.setTimeout(() => {
      onBreakWaxSeal(targetDay);
      setCrackingSealDay((cur) => (cur === targetDay ? null : cur));
      setActiveTreat(pickRandomTreat());
      setTreatKey((k) => k + 1);
      setConfettiSeed((s) => s + 1);
      triggerRoadStamp(targetDay);
      soundEngine.playTypewriterBurst(12);
    }, 540);
  };

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeDay === null || checking) return;

    const encrypted = encryptedMysteries.find((m) => m.day === activeDay);
    if (!encrypted) {
      setCodeError(
        hostUnlockAll
          ? 'No code is set for this checkpoint yet. Set it inside Host Admin or use Host Unlock Preview Card above.'
          : 'Today’s surprise is still being sealed by the host — check back in a little while.'
      );
      return;
    }

    setChecking(true);
    setCodeError('');

    const decrypted = await decryptMystery(codeInput, encrypted);
    setChecking(false);

    if (!decrypted) {
      soundEngine.playLockRattle();
      setCodeError('Not quite. Check today’s code.');
      setRattleLock(false);
      window.setTimeout(() => setRattleLock(true), 10);
      window.setTimeout(() => setRattleLock(false), 450);
      return;
    }

    soundEngine.playUnlockChime();
    soundEngine.playTelegramTicker();
    soundEngine.playTypewriterBurst(15);
    setJustUnlocked(true);
    setConfettiSeed((s) => s + 1);
    const unlockedDayNum = activeDay;

    window.setTimeout(() => {
      setHostPreviewActive(false);
      setHostTestCodeMode(false);
      onUnlockDay(unlockedDayNum, decrypted, { publishGlobal: true });
      // Reveal wax-sealed envelope first so the visitor gets to crack the seal
      setActiveTreat(null);
      setPendingStampDay(unlockedDayNum);
      triggerRoadStamp(unlockedDayNum);
      setConfettiSeed((s) => s + 1);
    }, 850);
  };

  const isTodayDoorOpen =
    daysLeft >= 1 && daysLeft <= 12 && Boolean(unlockedMap[daysLeft]);
  const isDay12AutoReady =
    daysLeft === 12 && Boolean(day12Public) && !unlockedMap[12];
  const isTodayUnconfigured =
    daysLeft >= 1 &&
    daysLeft <= 12 &&
    !unlockedMap[daysLeft] &&
    !(daysLeft === 12 && Boolean(day12Public)) &&
    !encryptedMysteries.some((m) => m.day === daysLeft);

  const statusHeadline =
    daysLeft > 12
      ? `The road starts in ${daysLeft - 12} ${formatCountdownUnit(daysLeft - 12, countdownMode)}`
      : isBirthdayNow
      ? `Today is your birthday! ${unitPrefix} 1 & the final door are open.`
      : isTodayDoorOpen
      ? `The car is at ${unitPrefix} ${daysLeft}. ${isHourly ? 'This hour’s' : 'Today’s'} door is open!`
      : isDay12AutoReady
      ? `The car is at ${unitPrefix} 12. Tap ${unitPrefix} 12 to open this surprise!`
      : isTodayUnconfigured
      ? `The car is at ${unitPrefix} ${daysLeft}. ${isHourly ? 'This hour’s' : 'Today’s'} surprise is being sealed.`
      : daysLeft > 0
      ? `The car is at ${unitPrefix} ${daysLeft}. Enter ${isHourly ? 'this hour’s' : 'today’s'} code.`
      : 'Today. The road ends at the door.';

  const activeUnlockedPayload =
    activeDay !== null ? unlockedMap[activeDay] : undefined;
  const hostSavedCardPayload =
    activeDay !== null && hostUnlockAll
      ? hostDrafts[activeDay] ??
        (activeDay === 12 && day12Public ? day12Public : undefined)
      : undefined;
  const activeHostPreviewPayload: MysteryPayload | undefined =
    activeDay !== null &&
    hostUnlockAll &&
    !activeUnlockedPayload &&
    !hostTestCodeMode &&
    (hostPreviewActive || Boolean(hostSavedCardPayload))
      ? hostSavedCardPayload ?? {
          day: activeDay,
          type: 'line',
          label: `${unitPrefix} ${activeDay}`,
          title: `${unitPrefix} ${activeDay} · Host Preview`,
          caption:
            `No custom surprise is saved for this checkpoint yet. Use “Edit ${unitPrefix} in Host Panel” to add your letter, photo, quiz, or reel.`,
        }
      : undefined;
  const isActiveSealBroken =
    activeDay !== null ? Boolean(brokenWaxSeals[activeDay]) : false;

  return (
    <section
      ref={sectionRef}
      aria-label={isHourly ? 'The 12-hour road' : 'The 12-day road'}
      className="relative z-10 max-w-[1380px] mx-auto px-4 sm:px-8 pt-6 pb-14 text-white"
    >
      {/* Thin, Hand-Drawn Horizontal Progress Bar pinned at the very top of the screen */}
      <div
        aria-label={`Road scroll progress ${Math.round(roadScrollPct * 100)}%`}
        className="fixed top-0 left-0 right-0 z-40 pointer-events-none bg-black/92 border-b border-white/25 px-3 sm:px-6 py-1 flex items-center gap-3 text-white"
      >
        <span className="font-type text-[9px] font-bold uppercase tracking-[0.18em] text-white shrink-0 hidden sm:inline">
          Route 27
        </span>
        <div className="relative flex-1 h-3 flex items-center">
          <svg
            viewBox="0 0 1200 12"
            preserveAspectRatio="none"
            className="w-full h-3 overflow-visible"
            aria-hidden="true"
          >
            {/* Subtle hand-drawn dotted ink track */}
            <path
              d="M 2 6 Q 75 3.5, 150 6 T 300 6 T 450 6 T 600 6 T 750 6 T 900 6 T 1050 6 T 1198 6"
              fill="none"
              stroke="rgba(255, 254, 250, 0.24)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="4 6"
            />
            {/* Hand-drawn crimson fountain-pen stroke filling with scroll */}
            <path
              d="M 2 6 Q 75 3.5, 150 6 T 300 6 T 450 6 T 600 6 T 750 6 T 900 6 T 1050 6 T 1198 6"
              fill="none"
              stroke="#dc2626"
              strokeWidth="2.4"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={Math.max(0, 100 - roadScrollPct * 100)}
            />
          </svg>
          {/* Ink nib / miniature marker gliding along the progress line */}
          <span
            aria-hidden="true"
            style={{ left: `${(roadScrollPct * 100).toFixed(2)}%` }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#facc15] border-[1.5px] border-[#0a0a0a] rotate-45 shadow-[1px_1px_0_#0a0a0a]"
          />
        </div>
        <span className="font-type text-[9px] font-bold uppercase tracking-[0.14em] text-[#facc15] tabular-nums shrink-0">
          {Math.round(roadScrollPct * 100)}%
        </span>
      </div>

      <div
        ref={stageRef}
        className={`scene-stage grid grid-cols-1 gap-4 text-white ${entered ? 'is-entered' : ''}`}
      >
        <div className="text-center text-white">
          <p className="inline-block font-hand font-bold text-[1.75rem] md:text-[2.15rem] text-white bg-black/75 px-3 py-0.5 drop-shadow-[0_2px_12px_rgba(0,0,0,1)] m-0 anim-cue">
            scroll: the road to your birthday ↓
          </p>
        </div>

        {/* Daily vintage typewriter-discovered encouraging note */}
        <MorningNotes />

        {/* Structured CSS Grid Header + Primary Road Replay Action + Inline Road Controls */}
        <div className="grid grid-cols-1 gap-3 mb-2">
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] items-start md:items-end gap-3">
            <div className="min-w-0 text-white bg-black/75 px-3 py-2 border border-white/15">
              <p className="font-hand font-bold text-[2.25rem] md:text-[3.05rem] leading-none text-white drop-shadow-[0_2px_12px_rgba(0,0,0,1)] m-0">
                {isHourly ? '12 hours, 12 little doors' : '12 days, 12 little doors'}
              </p>
              <p className="font-hand font-bold text-[1.45rem] md:text-[1.85rem] text-[#facc15] drop-shadow-[0_2px_10px_rgba(0,0,0,1)] mt-1 mb-0">
                {statusHeadline}
              </p>
              <p className="font-type text-[10px] uppercase tracking-[0.12em] text-[#fef9c3]/90 mt-1 mb-0">
                {isHourly
                  ? 'Every hour stays open once it arrives — revisit, watch & share unlocked cards anytime.'
                  : 'Every day stays open once it arrives — revisit, watch & share unlocked cards anytime.'}
              </p>
            </div>

            {daysLeft <= 12 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setDriveReplaySeed((s) => s + 1);
                }}
                className="paper-card justify-self-start md:justify-self-end shrink-0 bg-[#facc15] text-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 border border-[#0a0a0a] cursor-pointer min-h-[44px] whitespace-nowrap"
              >
                Replay drift ↓
              </button>
            )}
          </div>

          {/* Inline Celestial Road Controls Grid (Vertical mobile stack -> Multi-column desktop wrap) */}
          <div className="bg-[#fffefa]/96 text-[#0a0a0a] border-2 border-[#0a0a0a] px-3.5 py-2.5 shadow-[3px_4px_0_rgba(0,0,0,0.45)] grid grid-cols-1 sm:grid-cols-3 items-stretch gap-2">
            <button
              type="button"
              onClick={() => {
                onToggleTideSync();
                triggerMoonHoverAudio(closestBirthdayDay, 'waxing');
                if (!tideSyncEnabled) {
                  window.setTimeout(() => scrollToClosestBirthdayDay(), 60);
                }
              }}
              aria-pressed={tideSyncEnabled}
              className={`min-h-[40px] sm:min-h-[38px] font-type font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 border border-[#0a0a0a] cursor-pointer transition-colors grid grid-cols-[auto_auto] items-center justify-center gap-1.5 whitespace-nowrap ${
                tideSyncEnabled
                  ? 'bg-[#0a0a0a] text-[#fef08a]'
                  : 'bg-[#f5f3ec] text-[#0a0a0a] hover:bg-[#fef08a]'
              }`}
            >
              <span aria-hidden="true">〰</span>
              <span>Tide Sync: {tideSyncEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerMoonHoverAudio(closestBirthdayDay, 'waxing');
                scrollToClosestBirthdayDay();
              }}
              className="min-h-[40px] sm:min-h-[38px] bg-[#fefce8] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a]/60 font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer grid place-items-center whitespace-nowrap"
            >
              Center {unitPrefix} {closestBirthdayDay}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                if (onOpenKeepsakeTab) {
                  onOpenKeepsakeTab('passport');
                } else {
                  document
                    .getElementById('road-navigation-hub')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="min-h-[40px] sm:min-h-[38px] bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a]/60 font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer grid place-items-center whitespace-nowrap"
            >
              Passport &amp; Tabs ↓
            </button>
          </div>
        </div>
      </div>

      {/* Road Canvas */}
      <div
        ref={containerRef}
        className="relative w-full block"
        style={{ height: `${geo.H}px` }}
      >
        {/* Tide Sync Rising Ink Wave Ribbon gliding to center the day closest to the birthday */}
        {tideSyncEnabled && isFinalThreeDays && (
          <div
            aria-hidden="true"
            style={{
              top: `${
                (closestBirthdayDay === 0
                  ? geo.Ye + 74
                  : geo.checkpoints.find((c) => c.day === closestBirthdayDay)?.y ??
                    Y0) - 52
              }px`,
              transition: 'top 750ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="pointer-events-none absolute inset-x-0 h-[104px] z-0"
          >
            <MoonInkTideBackdrop
              active
              intensity={tideIntensity}
              opacityScale={0.72}
              tone="gold"
              className="w-full h-full"
            />
          </div>
        )}

        <svg
          width={geo.W}
          height={geo.H}
          viewBox={`0 0 ${geo.W} ${geo.H}`}
          aria-hidden="true"
          className="absolute left-0 top-0 pointer-events-none"
        >
          {/* Soft ambient starlight road halo */}
          <path
            d={geo.pathD}
            fill="none"
            stroke="#facc15"
            strokeOpacity={0.12}
            strokeWidth={geo.roadStroke + 22}
            strokeLinejoin="round"
          />
          {/* Road outer edge */}
          <path
            d={geo.pathD}
            fill="none"
            stroke="#525252"
            strokeWidth={geo.roadStroke + 3}
            strokeLinejoin="round"
          />
          {/* Road asphalt */}
          <path
            ref={pathRef}
            d={geo.pathD}
            fill="none"
            stroke="#2b2b2b"
            strokeWidth={geo.roadStroke}
            strokeLinejoin="round"
          />
          {/* Scroll-driven dashed yellow center line */}
          <path
            ref={dashRef}
            d={geo.pathD}
            fill="none"
            stroke="#facc15"
            strokeWidth={geo.dashStroke}
            strokeDasharray={isDesktop ? '18 14' : '14 12'}
          />
        </svg>

        {/* Tire skid marks left on asphalt during drift */}
        {skidMarks.map((s) => (
          <span
            key={s.id}
            aria-hidden="true"
            style={{
              left: `${s.x}px`,
              top: `${s.y}px`,
              transform: `translate(-50%, -50%) rotate(${s.deg}deg)`,
            }}
            className="absolute pointer-events-none z-10 flex flex-col gap-2 opacity-60"
          >
            <i className="block w-5 h-[3px] bg-[#0a0a0a]" />
            <i className="block w-5 h-[3px] bg-[#0a0a0a]" />
          </span>
        ))}

        {/* 12 Signposts */}
        {geo.checkpoints.map((cp) => {
          const isUnlocked = Boolean(unlockedMap[cp.day]);
          const isLocked = hostUnlockAll ? false : cp.day < daysLeft;
          const isToday = cp.day === daysLeft;
          const isShaking = shakingDay === cp.day;
          const isSwinging = swingingDay === cp.day;
          const isStamping = stampingDay === cp.day;
          const isVisible = Boolean(visibleSigns[cp.day]);

          const bgClass = isLocked
            ? 'bg-[#e7e4dc] text-[#171717]'
            : isToday
            ? 'bg-[#facc15] text-[#0a0a0a]'
            : 'bg-[#fffefa] text-[#0a0a0a]';

          const subLabel = isLocked
            ? `opens in ${formatOpenWait(daysLeft - cp.day, countdownMode)}`
            : isUnlocked
            ? 'open · unlocked'
            : cp.day === 12 && day12Public
            ? `open ${unitPrefix.toLowerCase()} 12`
            : hostUnlockAll && (hostDrafts[cp.day] || (cp.day === 12 && day12Public))
            ? 'host view'
            : hostUnlockAll && cp.day < daysLeft
            ? 'host open'
            : isToday
            ? 'car is here'
            : 'open · code';

          return (
            <button
              key={cp.day}
              type="button"
              data-day={cp.day}
              {...inspectAttrs({
                tab: 'checkpoints',
                label: `${unitPrefix} ${cp.day} Checkpoint Surprise`,
                day: cp.day,
              })}
              onClick={(e) => handleTapSign(cp.day, e)}
              aria-label={`${unitPrefix} ${cp.day}, ${subLabel}`}
              style={
                {
                  '--r': `${cp.tilt}deg`,
                  '--fx': cp.isLeft ? '-54px' : '54px',
                  left: `${cp.left}px`,
                  top: `${cp.y - (isDesktop ? 76 : 60)}px`,
                  width: `${cp.dw}px`,
                  height: `${cp.signH}px`,
                  transformOrigin: '50% 100%',
                  transform: `rotate(${cp.tilt}deg)`,
                } as React.CSSProperties
              }
              className={`paper-card road-sign ${
                isVisible ? 'is-visible' : ''
              } absolute border-0 px-2 py-2 grid grid-cols-1 place-items-center content-center gap-0.5 cursor-pointer hover:z-40 focus-visible:z-40 focus-visible:outline-2 focus-visible:outline-[#dc2626] ${bgClass} ${
                isToday && !isUnlocked ? 'anim-today' : ''
              } ${isShaking ? 'anim-shake' : ''} ${
                isSwinging ? 'anim-swing' : ''
              } ${isStamping ? 'anim-pop' : ''}`}
            >
              {/* Signpost stick */}
              <span
                aria-hidden="true"
                className="absolute left-1/2 -ml-[3px] top-full w-[6px] h-[28px] bg-[#0a0a0a]"
              />

              {/* Red flag on today's checkpoint */}
              {isToday && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-10 w-[3px] h-12 bg-[#0a0a0a]"
                >
                  <span
                    className="absolute left-[3px] top-0 block"
                    style={{
                      borderLeft: '30px solid #dc2626',
                      borderTop: '10px solid transparent',
                      borderBottom: '10px solid transparent',
                    }}
                  />
                </span>
              )}

              {/* Molten Wax Seal over locked future signposts */}
              {isLocked && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[-6px] top-1/2 -mt-2 h-4 bg-[#facc15]/60 -rotate-6 pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-4 -right-3 z-20 pointer-events-none"
                  >
                    <MoltenWaxSeal
                      text={`${shortPrefix}${cp.day}`}
                      locked
                      size="xs"
                      variant="crimson"
                      pouring={isVisible}
                    />
                  </span>
                </>
              )}

              {/* Flowing & gently rising ink tide behind moon icons during the final 3 days */}
              {isFinalThreeDays && (
                <MoonInkTideBackdrop
                  active={!isLocked || cp.day <= 3}
                  intensity={cp.day <= 3 ? Math.max(tideIntensity, 0.72) : tideIntensity * 0.7}
                  opacityScale={1}
                  tone="ink"
                  className="absolute inset-x-0 top-0 h-[56%] z-[1]"
                />
              )}

              {/* Evolving Astronomical Moon Phase Badge (New Moon on Day 12 -> Full Moon on Day 1) with Poetic Myth & Context-Aware Celestial Sound on Hover */}
              <span
                onMouseEnter={() =>
                  triggerMoonHoverAudio(cp.day, 'waxing')
                }
                className="group/moon absolute left-1.5 top-1.5 z-20 inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-0.5 border border-[#0a0a0a] shadow-[1px_1px_0_rgba(0,0,0,0.3)] cursor-help"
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
                  <MoonPhaseIcon
                    day={cp.day}
                    size={isDesktop ? 22 : 18}
                    pulse
                  />
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 translate-y-1 scale-95 group-hover/moon:opacity-100 group-hover/moon:translate-y-0 group-hover/moon:scale-100 transition-all duration-200 absolute left-0 bottom-full mb-2.5 w-52 sm:w-56 z-50 bg-[#0a0a0a] text-white border border-[#facc15] p-2.5 text-left shadow-[4px_5px_0_rgba(0,0,0,0.55)]"
                >
                  <span className="flex items-center justify-between gap-2 border-b border-white/15 pb-1 mb-1">
                    <span className="font-type text-[9px] font-bold uppercase tracking-[0.15em] text-[#facc15]">
                      {getMoonPhaseInfo(cp.day).name}
                    </span>
                    <span className="font-type text-[8px] font-bold uppercase tracking-wider text-white">
                      {unitPrefix} {cp.day}
                    </span>
                  </span>
                  <span className="block font-type text-[10.5px] leading-relaxed text-white font-normal normal-case tracking-normal">
                    {getMoonPhaseInfo(cp.day).myth}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 -bottom-[5px] w-2.5 h-2.5 bg-[#0a0a0a] border-r border-b border-[#facc15]/85 rotate-45"
                  />
                </span>
              </span>

              {/* Stamped red Keepsake Stamp ink mark on unlocked signposts */}
              {isUnlocked && (
                <span
                  aria-label={`Keepsake Stamp · ${unitPrefix} ${cp.day}`}
                  title={`Keepsake Stamp · ${unitPrefix} ${cp.day}`}
                  className={`absolute right-1.5 top-1 border-2 border-[#dc2626] bg-[#fffefa]/90 text-[#dc2626] font-type font-bold text-[9px] md:text-[10px] px-1 leading-tight tracking-wider ${
                    isStamping || freshStampDay === cp.day
                      ? 'anim-keepsake-ink-slam shadow-[1px_2px_0_rgba(220,38,38,0.35)]'
                      : '-rotate-12'
                  }`}
                >
                  {(isStamping || freshStampDay === cp.day) && (
                    <span
                      aria-hidden="true"
                      className="anim-ink-halo pointer-events-none absolute -inset-1.5 border-2 border-[#dc2626]"
                    />
                  )}
                  ✓
                </span>
              )}

              {/* Rubber Stamp icon animation stamping the date on the road */}
              {isStamping && (
                <span
                  aria-hidden="true"
                  className="anim-rubber-stamp absolute left-1/2 -top-8 z-30 pointer-events-none"
                >
                  <RubberStampSvg className="w-16 h-16 md:w-20 md:h-20 drop-shadow-[2px_3px_0_rgba(0,0,0,0.35)]" />
                </span>
              )}

              {isHourly && (
                <span className="font-type text-[8.5px] md:text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#991b1b] leading-none mb-0.5">
                  HOUR
                </span>
              )}
              <b className="font-hand font-bold text-[2.45rem] md:text-[3.7rem] leading-none tabular-nums text-[#0a0a0a]">
                {cp.day}
              </b>
              <span
                className={`font-type text-[10px] md:text-xs uppercase tracking-[0.1em] leading-tight ${
                  !isLocked && !isUnlocked && !isToday
                    ? 'text-[#991b1b] font-bold'
                    : 'text-[#0a0a0a] font-semibold'
                }`}
              >
                {subLabel}
              </span>
              {(() => {
                const knownPayload =
                  unlockedMap[cp.day] ??
                  (cp.day === 12 ? day12Public : null) ??
                  (hostUnlockAll ? hostDrafts[cp.day] ?? null : null);
                if (!knownPayload) return null;
                const fmt = getFormatMeta(knownPayload.type);
                return (
                  <span className="inline-block bg-[#0a0a0a] text-[#fef08a] font-type text-[8.5px] font-bold uppercase tracking-wider px-1.5 py-[1px]">
                    {fmt.icon} {fmt.shortTag}
                  </span>
                );
              })()}
              {!isLocked && (isToday || isUnlocked) && (
                <DailyFortune
                  day={cp.day}
                  resetVersion={resetVersion}
                  compact
                />
              )}
            </button>
          );
        })}

        {/* Finish Gate */}
        <div
          ref={finishGateRef}
          className="paper-card bg-[#dc2626] text-white absolute left-1/2 -ml-[112px] md:-ml-[160px] w-[224px] md:w-[320px] p-4 md:p-6 text-center overflow-visible"
          style={{
            top: `${geo.Ye + 30}px`,
            transform: 'rotate(-2deg)',
            backgroundColor: '#dc2626',
            color: '#ffffff',
          }}
        >
          {/* CSS Confetti Explosion around Finish Gate on Birthday Arrival */}
          {isBirthdayNow && finishConfettiSeed > 0 && (() => {
            const gateConfettiCount = Math.max(8, Math.round(confettiIntensity * 0.72));
            return (
              <div
                key={finishConfettiSeed}
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none overflow-visible z-30"
              >
                {Array.from({ length: gateConfettiCount }, (_, idx) => {
                  const palette = ['#facc15', '#ffffff', '#dc2626', '#0a0a0a'];
                  const angle = (idx / gateConfettiCount) * Math.PI * 2;
                  const radius = 95 + ((idx * 37) % 130);
                  const ex = Math.round(Math.cos(angle) * radius);
                  const ey = Math.round(Math.sin(angle) * radius - 35);
                  const er = ((idx * 113) % 720) - 360;
                  return (
                    <span
                      key={idx}
                      className="anim-confetti-explosion absolute left-1/2 top-1/2 block border border-[#0a0a0a]"
                      style={
                        {
                          width: idx % 3 === 0 ? 11 : 8,
                          height: idx % 2 === 0 ? 14 : 9,
                          backgroundColor: palette[idx % 4],
                          '--ex': `${ex}px`,
                          '--ey': `${ey}px`,
                          '--er': `${er}deg`,
                          '--edur': `${1.5 + (idx % 5) * 0.16}s`,
                          '--edel': `${(idx % 4) * 0.04}s`,
                        } as React.CSSProperties
                      }
                    />
                  );
                })}
              </div>
            );
          })()}
          {/* Vintage Date Stamp pinned to the corner when Birthday arrives */}
          {isBirthdayNow && (
            <div className="absolute -top-5 -right-4 z-30 anim-stamp-slam">
              <VintageDateStamp label="ARRIVAL DATE" />
            </div>
          )}
          {/* Birthday Full Moon with Flowing Ink Tide (Final 3 Days) & Subtle Shimmering Halo */}
          <div className="relative mx-auto mb-1.5 flex items-center justify-center">
            {isFinalThreeDays && (
              <MoonInkTideBackdrop
                active
                intensity={tideIntensity}
                opacityScale={1}
                tone="gold"
                className="absolute inset-x-4 top-0 bottom-0 rounded-md z-0"
              />
            )}
            <div
              onMouseEnter={() => triggerMoonHoverAudio(0, 'waxing')}
              title={`${getMoonPhaseInfo(0).name} — ${getMoonPhaseInfo(0).myth}`}
              style={{
                boxShadow: '0 0 22px rgba(254, 240, 138, 0.58)',
              }}
              className="relative z-10 inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-1.5 border border-[#facc15]/80 cursor-help"
            >
              <MoonPhaseIcon day={0} size={32} pulse />
            </div>
          </div>
          <b className="block font-hand font-bold text-[2.6rem] md:text-[3.3rem] leading-none text-white">
            Birthday!
          </b>
          <span className="block font-type text-[11px] md:text-xs uppercase tracking-[0.14em] mt-1 text-white">
            {isHourly ? '12-Hour Finale' : `${unitPrefix} 1`} · {getMoonPhaseInfo(0).name}
          </span>
          {(isBirthdayNow || hostUnlockAll || mainFilmUnlocked || CONFIG.DEMO_MODE) &&
            onEnterFilm && (
              <button
                type="button"
                onClick={onEnterFilm}
                className="mt-3 bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
              >
                {isBirthdayNow || mainFilmUnlocked
                  ? 'Open your birthday surprise →'
                  : hostUnlockAll
                  ? 'Open Birthday Film (Host Mode) →'
                  : 'Preview main surprise →'}
              </button>
            )}
        </div>

        {/* Tire smoke puffs while drifting */}
        {driftPuffs.map((p) => (
          <span
            key={p.id}
            aria-hidden="true"
            className="anim-drift-puff absolute pointer-events-none z-10 bg-[#fffefa] border border-[#0a0a0a]"
            style={
              {
                left: `${p.x}px`,
                top: `${p.y}px`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                '--px': `${p.px}px`,
                '--py': `${p.py}px`,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Driving & Drifting Paper Car */}
        <div
          ref={carElRef}
          aria-hidden="true"
          className="absolute left-0 top-0 pointer-events-none z-20"
          style={{
            width: `${geo.carW}px`,
            height: `${geo.carH}px`,
            filter: 'drop-shadow(3px 4px 0 rgba(0,0,0,0.38))',
          }}
        >
          <PaperCarSvg className="w-full h-full" />
        </div>
      </div>

      {/* Daily Code Gate Modal + Randomized Wish / Café Menu Pop-Up */}
      {activeDay !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 z-50 bg-black/60 flex flex-col items-center justify-center gap-4 p-5 overflow-y-auto anim-modal-bg"
        >
          {/* Randomized Birthday Wish or Café Menu Item Pop-Up on Unlocked & Unsealed Days */}
          {activeUnlockedPayload && isActiveSealBroken && activeTreat && (
            <div
              key={treatKey}
              style={
                {
                  '--tr': activeTreat.kind === 'wish' ? '1.8deg' : '-1.5deg',
                  backgroundColor:
                    activeTreat.kind === 'wish' ? '#fef08a' : '#fffefa',
                } as React.CSSProperties
              }
              className="paper-card-strong w-full max-w-[350px] px-5 pt-5 pb-4 text-left anim-treat-pop relative border border-[#0a0a0a]"
            >
              <i
                className="paper-tape"
                style={{ width: 64, marginLeft: -32 }}
              />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
                    {activeTreat.header}
                  </span>
                  <p className="font-hand font-bold text-[1.45rem] leading-[1.12] text-[#0a0a0a] mt-1">
                    {activeTreat.text}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTreat(null)}
                  aria-label="Dismiss pop-up slip"
                  className="text-[#525252] font-type text-xs bg-transparent border-0 p-1 cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="font-type text-[10px] uppercase tracking-wider text-[#525252]">
                  {activeTreat.kind === 'wish'
                    ? 'A little wish for you'
                    : 'Table for You kitchen'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setActiveTreat(pickRandomTreat(activeTreat.text));
                    setTreatKey((k) => k + 1);
                  }}
                  className="font-type text-[10px] font-bold uppercase tracking-wider underline text-[#0a0a0a] bg-transparent border-0 cursor-pointer p-0"
                >
                  Draw another
                </button>
              </div>
            </div>
          )}

          {/* Main Checkpoint Card */}
          <div
            style={
              {
                '--dx': `${modalOrigin.dx}px`,
                '--dy': `${modalOrigin.dy}px`,
                transform: 'rotate(-0.6deg)',
              } as React.CSSProperties
            }
            className={`paper-card-strong w-full max-w-[440px] pt-8 pb-6 px-5 sm:px-6 text-center relative overflow-visible anim-fly-in ${
              rattleLock ? 'anim-modal-shake' : ''
            }`}
          >
            <i className="paper-tape" />

            {/* Paper Confetti Burst */}
            {confettiSeed > 0 && (
              <div
                key={confettiSeed}
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none overflow-visible"
              >
                {Array.from({ length: 28 }, (_, idx) => {
                  const palette = ['#dc2626', '#facc15', '#0a0a0a', '#ffffff'];
                  const cx = ((idx * 53) % 320) - 160;
                  const cy = ((idx * 71) % 320) - 180;
                  const cr = ((idx * 97) % 720) - 360;
                  return (
                    <span
                      key={idx}
                      className="anim-confetti absolute left-1/2 top-[35%] w-2 h-3 border border-[#0a0a0a]"
                      style={
                        {
                          backgroundColor: palette[idx % 4],
                          '--cx': `${cx}px`,
                          '--cy': `${cy}px`,
                          '--cr': `${cr}deg`,
                        } as React.CSSProperties
                      }
                    />
                  );
                })}
              </div>
            )}

            <div className="relative flex items-center justify-center gap-2 py-1 px-2 overflow-hidden">
              {isFinalThreeDays && (
                <MoonInkTideBackdrop
                  active
                  intensity={tideIntensity}
                  opacityScale={0.85}
                  tone="ink"
                  className="absolute inset-0 z-0"
                />
              )}
              <span
                onMouseEnter={() =>
                  triggerMoonHoverAudio(activeDay, 'waxing')
                }
                className="group/moon relative z-10 inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-1 border border-[#0a0a0a] cursor-help"
              >
                <MoonPhaseIcon day={activeDay} size={22} pulse />
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 translate-y-1 scale-95 group-hover/moon:opacity-100 group-hover/moon:translate-y-0 group-hover/moon:scale-100 transition-all duration-200 absolute left-1/2 -translate-x-1/2 top-full mt-2 w-60 z-50 bg-[#0a0a0a] text-white border border-[#facc15] p-2.5 text-left shadow-[4px_5px_0_rgba(0,0,0,0.55)]"
                >
                  <span className="block font-type text-[9px] font-bold uppercase tracking-[0.15em] text-[#facc15] mb-1">
                    {getMoonPhaseInfo(activeDay).name}
                  </span>
                  <span className="block font-type text-[10.5px] leading-relaxed text-white">
                    {getMoonPhaseInfo(activeDay).myth}
                  </span>
                </span>
              </span>
              <span
                id="gate-title"
                className="relative z-10 font-type text-xs font-bold uppercase tracking-[0.16em] text-[#171717]"
              >
                {unitPrefix} {activeDay} · {getMoonPhaseInfo(activeDay).name}
              </span>
            </div>

            {hostUnlockAll && activeDay !== null && (
              <div className="mt-2 mb-2 bg-[#fef08a] border-2 border-[#0a0a0a] p-2.5 text-left flex flex-wrap items-center justify-between gap-2">
                <span className="font-type text-[10px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                  ✦ Host Work Mode · {unitPrefix} {activeDay}
                  {activeHostPreviewPayload && ' (No-Code View · Not Globally Unlocked)'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!activeUnlockedPayload && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        if (activeHostPreviewPayload) {
                          setHostTestCodeMode(true);
                          setHostPreviewActive(false);
                        } else {
                          setHostTestCodeMode(false);
                          setHostPreviewActive(true);
                          setHostPreviewSealed(false);
                        }
                      }}
                      className="bg-[#0a0a0a] text-[#facc15] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-2 py-1 cursor-pointer"
                    >
                      {activeHostPreviewPayload
                        ? 'Try Entering Visitor Code'
                        : 'Host View Card (No Code)'}
                    </button>
                  )}
                  {activeHostPreviewPayload && (
                    <button
                      type="button"
                      onClick={() => setHostPreviewSealed((v) => !v)}
                      className="bg-white text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-2 py-1 cursor-pointer"
                    >
                      {hostPreviewSealed ? 'Show Card' : 'Wax Seal'}
                    </button>
                  )}
                  {onHostEditDay && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDay = activeDay;
                        soundEngine.playPaperTap();
                        handleCloseModal();
                        onHostEditDay(targetDay);
                      }}
                      className="bg-white hover:bg-[#fefce8] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-2 py-1 cursor-pointer"
                    >
                      Edit {unitPrefix} {activeDay} in Host Panel →
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeHostPreviewPayload ? (
              hostPreviewSealed ? (
                <div className="mt-3 my-2 bg-[#f7f1e1] border-2 border-[#0a0a0a] p-5 relative overflow-hidden">
                  <span className="inline-block border border-[#991b1b] text-[#991b1b] font-type font-bold text-[10px] uppercase tracking-[0.18em] px-2 py-0.5 mb-2">
                    Host Seal Preview · {unitPrefix} {activeDay}
                  </span>
                  <div className="my-2 flex justify-center">
                    <MoltenWaxSeal
                      text={`${shortPrefix}${activeDay}`}
                      subText={crackingHostPreview ? 'CRACK' : 'OPEN'}
                      variant="crimson"
                      size="lg"
                      pouring={!crackingHostPreview}
                      cracking={crackingHostPreview}
                      interactive
                      onClick={() => {
                        if (crackingHostPreview) return;
                        soundEngine.playWaxCrack(activeDay);
                        setCrackingHostPreview(true);
                        window.setTimeout(() => {
                          setCrackingHostPreview(false);
                          setHostPreviewSealed(false);
                        }, 540);
                      }}
                    />
                  </div>
                  <p className="font-type text-[11px] text-[#525252] mt-2">
                    {crackingHostPreview
                      ? 'Fracturing crimson wax seal…'
                      : `Tap the wax stamp to preview ${unitPrefix} ${activeDay} without changing visitor lock status.`}
                  </p>
                </div>
              ) : (
                <div className="mt-2">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-block border-2 border-[#0a0a0a] bg-[#fef08a] text-[#0a0a0a] font-type font-bold text-[10px] px-2.5 py-0.5 tracking-[0.14em]">
                      HOST NO-CODE VIEW
                    </span>
                    <span className="inline-block bg-[#0a0a0a] text-[#facc15] font-type font-bold text-[10px] uppercase tracking-[0.14em] px-2 py-1">
                      {getFormatMeta(activeHostPreviewPayload.type).icon}{' '}
                      {getFormatMeta(activeHostPreviewPayload.type).label}
                    </span>
                  </div>
                  <CheckpointExperienceBody
                    payload={activeHostPreviewPayload}
                    quizSolved={false}
                    countdownMode={countdownMode}
                    onQuizSolved={() => setConfettiSeed((s) => s + 1)}
                    onOpenFullscreenReel={
                      onOpenReel && activeDay !== null
                        ? () => {
                            const targetDay = activeDay;
                            handleCloseModal();
                            onOpenReel(targetDay);
                          }
                        : undefined
                    }
                    onOpenPassport={
                      onOpenKeepsakeTab
                        ? () => {
                            handleCloseModal();
                            onOpenKeepsakeTab('passport');
                          }
                        : undefined
                    }
                  />
                </div>
              )
            ) : activeUnlockedPayload ? (
              !isActiveSealBroken ? (
                <div className="mt-3 my-2 bg-[#f7f1e1] border-2 border-[#0a0a0a] p-5 relative overflow-hidden">
                  {/* Folded Envelope Flap Geometry */}
                  <svg
                    viewBox="0 0 320 90"
                    className="w-full h-14 text-[#0a0a0a]/25 mb-1 pointer-events-none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 0 L160 72 L320 0"
                      fill="#efe5cc"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                  </svg>

                  <span className="inline-block border border-[#991b1b] text-[#991b1b] font-type font-bold text-[10px] uppercase tracking-[0.18em] px-2 py-0.5 mb-2">
                    Wax-Sealed Mystery · {unitPrefix} {activeDay}
                  </span>

                  <p className="font-hand font-bold text-[1.6rem] leading-tight text-[#0a0a0a] mb-3">
                    {crackingSealDay === activeDay
                      ? 'Breaking the seal…'
                      : 'Sealed in crimson wax'}
                  </p>

                  {/* Interactive 3D Wax Seal with Fracture Halves & Shards */}
                  <div className="relative inline-flex items-center justify-center my-1">
                    <MoltenWaxSeal
                      text={`${shortPrefix}${activeDay}`}
                      subText={
                        crackingSealDay === activeDay ? 'CRACK' : 'BREAK'
                      }
                      variant="crimson"
                      size="lg"
                      pouring={crackingSealDay !== activeDay}
                      cracking={crackingSealDay === activeDay}
                      interactive
                      onClick={handleBreakWaxSeal}
                      ariaLabel={`Break wax seal to reveal ${unitPrefix} ${activeDay} mystery`}
                      title="Click to break the wax seal"
                    />
                  </div>

                  <p className="font-type text-[11px] uppercase tracking-[0.12em] text-[#525252] mt-3">
                    {crackingSealDay === activeDay
                      ? 'Unfolding your note & rhyme…'
                      : activeDay === daysLeft
                      ? `Tap the wax stamp to crack open ${isHourly ? 'this hour’s' : 'today’s'} card`
                      : `Tap the wax stamp to open ${unitPrefix} ${activeDay}’s card`}
                  </p>
                </div>
              ) : (
              <div className="mt-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-block border-[3px] border-[#dc2626] text-[#dc2626] font-type font-bold text-sm px-2.5 py-0.5 tracking-[0.16em] anim-keepsake-ink-slam">
                    UNLOCKED
                  </span>
                  <span className="inline-block bg-[#0a0a0a] text-[#facc15] font-type font-bold text-[10px] uppercase tracking-[0.14em] px-2 py-1">
                    {getFormatMeta(activeUnlockedPayload.type).icon}{' '}
                    {getFormatMeta(activeUnlockedPayload.type).label}
                  </span>
                </div>

                {activeUnlockedPayload.requireMiniGame &&
                !completedMiniGameDays[activeDay] ? (
                  <div className="mt-3 text-left space-y-2.5">
                    <DailyMysteryExperience
                      day={activeDay}
                      countdownMode={countdownMode}
                      customPrompt={activeUnlockedPayload.miniGamePromptOverride}
                      gateMode
                      completed={false}
                      onComplete={() => {
                        soundEngine.playUnlockChime();
                        setConfettiSeed((s) => s + 1);
                        onCompleteMiniGameDay?.(activeDay);
                      }}
                    />
                    {hostUnlockAll && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPaperTap();
                          onCompleteMiniGameDay?.(activeDay);
                        }}
                        className="w-full bg-[#fef08a] hover:bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-3 py-1.5 cursor-pointer"
                      >
                        ✦ Host Work Mode: Skip Mini-Game Gate →
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <CheckpointExperienceBody
                      payload={activeUnlockedPayload}
                      quizSolved={Boolean(solvedQuizDays[activeDay])}
                      justStamped={freshStampDay === activeDay || justUnlocked}
                      countdownMode={countdownMode}
                      onQuizSolved={() => {
                        setConfettiSeed((s) => s + 1);
                        setPendingStampDay(activeDay);
                        triggerRoadStamp(activeDay);
                        onSolveQuizDay?.(activeDay);
                      }}
                      onOpenFullscreenReel={
                        onOpenReel && activeDay !== null
                          ? () => {
                              const targetDay = activeDay;
                              handleCloseModal();
                              onOpenReel(targetDay);
                            }
                          : undefined
                      }
                      onOpenPassport={
                        onOpenKeepsakeTab
                          ? () => {
                              handleCloseModal();
                              onOpenKeepsakeTab('passport');
                            }
                          : undefined
                      }
                    />

                    {/* Daily Playful Rhyme & Unique Interactive Mini-Game */}
                    <DailyMysteryExperience
                      day={activeDay}
                      countdownMode={countdownMode}
                      customPrompt={activeUnlockedPayload.miniGamePromptOverride}
                      completed={Boolean(completedMiniGameDays[activeDay])}
                      onComplete={() => onCompleteMiniGameDay?.(activeDay)}
                    />
                  </>
                )}

                {/* Per-Day Moon Phase Diary Toggle inside the Unsealed Card */}
                <div className="mt-3 text-left border-t border-dashed border-[#0a0a0a]/25 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      setModalDiaryOpen((v) => !v);
                    }}
                    aria-expanded={modalDiaryOpen}
                    className="w-full flex items-center justify-between gap-2 bg-[#fefce8] hover:bg-[#fef08a] border border-[#0a0a0a] px-3 py-2 cursor-pointer"
                  >
                    <span className="font-type text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#0a0a0a]">
                      ☾ Moon Phase Diary · {unitPrefix} {activeDay}
                    </span>
                    <span className="font-type text-[10px] uppercase tracking-wider text-[#991b1b] font-bold">
                      {modalDiaryOpen
                        ? 'Hide ▲'
                        : moonDiary[activeDay]?.text
                        ? 'Edit Thought ✎'
                        : 'Add Thought +'}
                    </span>
                  </button>

                  {modalDiaryOpen && (
                    <div className="mt-2 bg-[#fffefa] border border-[#0a0a0a]/45 p-3 anim-treat-pop">
                      <p className="font-type text-[10px] text-[#525252] mb-1.5">
                        {getMoonPhaseInfo(activeDay).name} — write a personal note for {unitPrefix} {activeDay}:
                      </p>
                      <textarea
                        rows={2}
                        value={
                          diaryDrafts[activeDay] ??
                          moonDiary[activeDay]?.text ??
                          ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setDiaryDrafts((prev) => ({
                            ...prev,
                            [activeDay]: val,
                          }));
                        }}
                        placeholder="What are you wishing or noticing tonight?"
                        aria-label={`Personal moon diary note for ${unitPrefix} ${activeDay}`}
                        className="w-full border border-[#0a0a0a]/50 bg-[#fefce8]/50 px-2.5 py-1.5 font-hand font-bold text-xl leading-snug text-[#0a0a0a] focus:outline-2 focus:outline-[#dc2626]"
                      />
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="font-type text-[9px] text-[#525252]">
                          {diarySavedDay === activeDay
                            ? '✦ Saved to Moon Phase Diary!'
                            : moonDiary[activeDay]?.text
                            ? 'Saved on this day'
                            : 'Not yet saved'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSaveDiaryThought(activeDay)}
                          className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1 cursor-pointer"
                        >
                          Save Thought
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {onOpenReel && activeDay !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDay = activeDay;
                        soundEngine.playPaperTap();
                        handleCloseModal();
                        onOpenReel(targetDay);
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#0a0a0a] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3.5 py-2 cursor-pointer hover:bg-[#262626]"
                    >
                      ▶ Watch IG Reel
                    </button>
                  )}
                  {onShareToStory && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        onShareToStory({
                          title: activeUnlockedPayload.title,
                          quote: activeUnlockedPayload.caption,
                          sender: CONFIG.OWNER_NAME,
                          badge: `CHECKPOINT ${unitPrefix.toUpperCase()} ${activeDay}`,
                          photoUrl: activeUnlockedPayload.mediaUrl,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3.5 py-2 cursor-pointer hover:bg-[#fde047]"
                    >
                      ↗ Share to Story
                    </button>
                  )}
                </div>
              </div>
              )
            ) : !encryptedMysteries.some((m) => m.day === activeDay) ? (
              <div className="mt-2 py-2">
                <div className="flex items-center justify-center gap-3">
                  <PadlockSvg unlocked={false} rattle={false} />
                  <MoltenWaxSeal
                    text={`${shortPrefix}${activeDay}`}
                    locked
                    size="md"
                    variant="crimson"
                    pouring
                    title="Sealed checkpoint wax stamp"
                  />
                </div>
                <p className="font-hand font-bold text-[1.75rem] leading-tight text-[#0a0a0a] mt-2">
                  Being sealed with care
                </p>
                <p className="font-type text-xs text-[#525252] mt-1.5 leading-relaxed">
                  {hostUnlockAll
                    ? `No secret code or public surprise is saved for ${unitPrefix} ${activeDay} yet. Edit ${unitPrefix} ${activeDay} in the Host Panel or tap “Host View Card (No Code)” above.`
                    : `${unitPrefix} ${activeDay}’s surprise is still being sealed by the host — check back in a little while.`}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitCode} className="mt-2">
                <div className="flex items-center justify-center gap-3">
                  <PadlockSvg unlocked={justUnlocked} rattle={rattleLock} />
                  <MoltenWaxSeal
                    text={`${shortPrefix}${activeDay}`}
                    locked={!justUnlocked}
                    size="md"
                    variant="crimson"
                    pouring
                    interactive
                    title="Sealed checkpoint wax stamp"
                  />
                </div>
                <p className="font-hand font-bold text-[1.75rem] leading-tight text-[#0a0a0a] mt-2">
                  {activeDay === daysLeft
                    ? isHourly
                      ? 'Enter this hour’s code'
                      : 'Enter today’s code'
                    : `Enter ${unitPrefix} ${activeDay}’s code`}
                </p>
                <p className="font-type text-[10px] text-[#525252] mt-0.5 mb-0">
                  {isHourly
                    ? 'Past hours stay open — once unlocked, everyone visiting can also open & watch.'
                    : 'Past days stay open — once unlocked, everyone visiting can also open & watch.'}
                </p>
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="CODE"
                  aria-label="Daily unlock code"
                  autoFocus
                  className="mt-2 w-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] font-hand font-bold text-2xl text-center uppercase tracking-[0.14em] py-2 px-3 focus-visible:outline-2 focus-visible:outline-[#dc2626]"
                />
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="submit"
                    disabled={checking || justUnlocked}
                    className="bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-sm px-5 py-2.5 border-0 cursor-pointer disabled:opacity-60 min-h-[44px]"
                  >
                    {checking
                      ? 'Decrypting…'
                      : justUnlocked
                      ? 'Unlocked!'
                      : 'Unlock'}
                  </button>
                </div>
                {codeError && (
                  <p className="font-type text-xs text-[#dc2626] mt-2.5">
                    {codeError}
                  </p>
                )}
              </form>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              className="mt-4 bg-[#f5f5f5] border border-[#0a0a0a]/20 text-[#0a0a0a] font-ui font-bold text-xs uppercase tracking-wider px-4 py-2 cursor-pointer min-h-[40px]"
            >
              Close
            </button>

            {activeDay !== null && (
              <DailyFortune day={activeDay} resetVersion={resetVersion} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
