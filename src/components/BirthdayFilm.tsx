import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { CONFIG } from '../config';
import {
  loadSavedReply,
  loadSavedWish,
  saveReply,
  saveWish,
} from '../lib/crypto';
import { type CountdownMode, DEFAULT_COUNTDOWN_MODE } from '../lib/countdown';
import {
  type InsideMediaEntry,
  resolveButterflyNotes,
  resolveCafeTracks,
  resolveCookingGallery,
  resolveFavoriteFoods,
  resolveInsideProfileAndFinale,
  resolveMainSectionCopy,
  resolveOpeningPolaroid,
  resolvePhotoTableItems,
  resolveQaItems,
  resolveSiteBehaviorSettings,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import {
  APlusStarStickerSvg,
  PaperButterflySvg,
  PhotoCorners,
  RoseSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import {
  ALL_FILM_SCENES,
  THREAD_CHARMS,
  loadChapterHighlights,
  loadKeptChapters,
  loadLastFilmScene,
  loadVisitedScenes,
  saveChapterHighlights,
  saveKeptChapters,
  saveLastFilmScene,
  saveVisitedScenes,
  type ChapterHighlightMap,
  type FilmSceneId,
  type KeepsakeChapterKey,
} from '../lib/filmExperience';
import { CafeTableMapGuide } from './CafeTableMapGuide';
import { ChapterBridge } from './ChapterBridge';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { PassbookChapterDrawer } from './PassbookChapterDrawer';
import { PinnedMemoryPrologue } from './PinnedMemoryPrologue';
import type { FlythroughMemoryItem } from './MemoryRailFlythrough3D';
import { ScrambleTextReveal, SplitTextReveal } from './KineticText';
import { ScrollConnectedScene } from './ScrollConnectedScene';
import { ScrollStoryRail } from './ScrollStoryRail';
import { Sticker3DBadge } from './Sticker3DBadge';
import { ThreadOfKeepsakesCard } from './ThreadOfKeepsakesCard';
import { type StoryShareInput } from './SecretTelegramToast';
import { inspectAttrs } from '../lib/adminInspect';

const AskHerSection = lazy(() =>
  import('./AskHerSection').then((m) => ({ default: m.AskHerSection }))
);
const BirthdayCafeRecord3D = lazy(() =>
  import('./BirthdayCafeRecord3D').then((m) => ({ default: m.BirthdayCafeRecord3D }))
);
const BirthdayCake3D = lazy(() =>
  import('./BirthdayCake3D').then((m) => ({ default: m.BirthdayCake3D }))
);
const BirthdayDrive3D = lazy(() =>
  import('./BirthdayDrive3D').then((m) => ({ default: m.BirthdayDrive3D }))
);
const CafeMenuSection = lazy(() =>
  import('./CafeMenuSection').then((m) => ({ default: m.CafeMenuSection }))
);
const CarouselFeedSection = lazy(() =>
  import('./CarouselFeedSection').then((m) => ({ default: m.CarouselFeedSection }))
);
const CookingVideoModal = lazy(() =>
  import('./CookingVideoModal').then((m) => ({ default: m.CookingVideoModal }))
);
const FoodieInhaler3D = lazy(() =>
  import('./FoodieInhaler3D').then((m) => ({ default: m.FoodieInhaler3D }))
);
const GrievancesSection = lazy(() =>
  import('./GrievancesSection').then((m) => ({ default: m.GrievancesSection }))
);
const HeroCinemaClapper3D = lazy(() =>
  import('./HeroCinemaClapper3D').then((m) => ({ default: m.HeroCinemaClapper3D }))
);
const InteractivePhotoGallery = lazy(() =>
  import('./InteractivePhotoGallery').then((m) => ({ default: m.InteractivePhotoGallery }))
);
const LawLocker = lazy(() =>
  import('./LawLocker').then((m) => ({ default: m.LawLocker }))
);
const LawyerLibrarySection = lazy(() =>
  import('./LawyerLibrarySection').then((m) => ({ default: m.LawyerLibrarySection }))
);
const MagazineSection = lazy(() =>
  import('./MagazineSection').then((m) => ({ default: m.MagazineSection }))
);
const MemoryTimeline = lazy(() =>
  import('./MemoryTimeline').then((m) => ({ default: m.MemoryTimeline }))
);
const MemoryRailFlythrough3D = lazy(() =>
  import('./MemoryRailFlythrough3D').then((m) => ({ default: m.MemoryRailFlythrough3D }))
);

function useInView(threshold = 0.22) {
  const ref = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);

  return { ref, inView };
}

interface FoodPictureCard {
  id: number;
  slotId?: string;
  icon: string;
  label: string;
  note: string;
  tag?: string;
  bg: string;
  imageUrl?: string;
  rotateDeg: number;
}

interface FallingItem {
  id: number;
  label: string;
  emoji: string;
  xPct: number;
  yPct: number;
  speed: number;
}

export function BirthdayFilm({
  onBackToRoad,
  onShareToStory,
  confettiIntensity = 48,
  hostUnlockAll = false,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  insideMedia = {},
  openingPhotoUrl = null,
  onOpenHostPanel,
  onOpenInsideMediaEditor,
}: {
  onBackToRoad?: () => void;
  onShareToStory?: (payload: StoryShareInput) => void;
  confettiIntensity?: number;
  hostUnlockAll?: boolean;
  countdownMode?: CountdownMode;
  insideMedia?: Record<string, InsideMediaEntry>;
  openingPhotoUrl?: string | null;
  onOpenHostPanel?: () => void;
  onOpenInsideMediaEditor?: () => void;
}) {
  const openingPolaroid = useMemo(
    () => resolveOpeningPolaroid(insideMedia, openingPhotoUrl),
    [insideMedia, openingPhotoUrl]
  );
  const profileFinale = useMemo(
    () => resolveInsideProfileAndFinale(insideMedia),
    [insideMedia]
  );
  const cookingGallery = useMemo(
    () => resolveCookingGallery(insideMedia),
    [insideMedia]
  );
  const photoTableItems = useMemo(
    () => resolvePhotoTableItems(insideMedia),
    [insideMedia]
  );
  const favoriteFoods = useMemo(
    () => resolveFavoriteFoods(insideMedia),
    [insideMedia]
  );
  const siteSettings = useMemo(
    () => resolveSiteBehaviorSettings(insideMedia),
    [insideMedia]
  );
  const cafeTracks = useMemo(() => resolveCafeTracks(insideMedia), [insideMedia]);
  const qaItems = useMemo(() => resolveQaItems(insideMedia), [insideMedia]);
  const butterflyNotes = useMemo(
    () => resolveButterflyNotes(insideMedia),
    [insideMedia]
  );
  const sectionCopy = useMemo(
    () => resolveMainSectionCopy(insideMedia),
    [insideMedia]
  );

  const showFlythrough =
    siteSettings.showPhotoTable ||
    siteSettings.showCarousel ||
    siteSettings.showInteractiveAlbum;

  // Dynamic ordered list of visible scenes matching Host settings
  const availableScenes = useMemo(() => {
    const enabledMap: Record<FilmSceneId, boolean> = {
      hero: siteSettings.showHero,
      prologue: siteSettings.showHero,
      ch1: siteSettings.showCafeAndMenu,
      ch2: siteSettings.showPhotoTable,
      ch3: siteSettings.showMemoryTimeline || siteSettings.showLawLocker,
      ch4: siteSettings.showAskHer,
      flythrough: showFlythrough,
      ch5:
        siteSettings.showCarousel ||
        siteSettings.showMagazine ||
        siteSettings.showInteractiveAlbum,
      ch6: siteSettings.showLawyerChambers || siteSettings.showGrievances,
      ch7: siteSettings.showFoodie || siteSettings.showDrive,
      ch8: siteSettings.showCakeAndCredits,
      credits: siteSettings.showCakeAndCredits,
    };
    return ALL_FILM_SCENES.filter((scene) => enabledMap[scene.id]);
  }, [siteSettings, showFlythrough]);

  const flythroughItems = useMemo<FlythroughMemoryItem[]>(() => {
    const base = photoTableItems.map((item) => ({
      id: item.id,
      label: item.label,
      caption: item.caption,
      era: item.era,
      imageUrl: item.imageUrl ?? null,
    }));
    if (base.length === 0 && openingPolaroid.imageUrl) {
      return [
        {
          id: 'opening',
          label: openingPolaroid.caption,
          caption: 'The opening frame at Table No. 27',
          era: 'Opening Polaroid',
          imageUrl: openingPolaroid.imageUrl,
        },
      ];
    }
    return base;
  }, [photoTableItems, openingPolaroid]);

  // Continuous scroll story tracking & Passbook state
  const [resumeSceneId] = useState<FilmSceneId | null>(() => loadLastFilmScene());
  const [activeSceneId, setActiveSceneId] = useState<FilmSceneId>(
    () => availableScenes[0]?.id ?? 'hero'
  );
  const [visitedScenes, setVisitedScenes] = useState<Record<string, boolean>>(() =>
    loadVisitedScenes()
  );
  const [highlights, setHighlights] = useState<ChapterHighlightMap>(() =>
    loadChapterHighlights()
  );
  const [keptChapters, setKeptChapters] = useState<Record<string, boolean>>(() =>
    loadKeptChapters()
  );

  // Ensure activeSceneId always exists inside availableScenes
  useEffect(() => {
    if (
      availableScenes.length > 0 &&
      !availableScenes.some((s) => s.id === activeSceneId)
    ) {
      setActiveSceneId(availableScenes[0].id);
    }
  }, [availableScenes, activeSceneId]);

  const markVisited = useCallback((sceneId: FilmSceneId) => {
    saveLastFilmScene(sceneId);
    setVisitedScenes((prev) => {
      if (prev[sceneId]) return prev;
      const next = { ...prev, [sceneId]: true };
      saveVisitedScenes(next);
      return next;
    });
  }, []);

  const recordHighlight = useCallback(
    (chapterKey: KeepsakeChapterKey, summary: string) => {
      setHighlights((prev) => {
        if (prev[chapterKey] === summary) return prev;
        const next: ChapterHighlightMap = { ...prev, [chapterKey]: summary };
        saveChapterHighlights(next);
        return next;
      });
    },
    []
  );

  const toggleKeptChapter = useCallback((chapterKey: string) => {
    setKeptChapters((prev) => {
      const next = { ...prev, [chapterKey]: !prev[chapterKey] };
      saveKeptChapters(next);
      return next;
    });
  }, []);

  const keptMomentsCount = useMemo(
    () => Object.values(keptChapters).filter(Boolean).length,
    [keptChapters]
  );

  const keptCharmsCount = useMemo(
    () =>
      THREAD_CHARMS.filter((c) => keptChapters[c.key] || highlights[c.key])
        .length,
    [keptChapters, highlights]
  );

  const jumpToScene = useCallback(
    (sceneId: FilmSceneId) => {
      const target = availableScenes.find((s) => s.id === sceneId);
      if (!target) return;
      setActiveSceneId(sceneId);
      markVisited(sceneId);
      window.requestAnimationFrame(() => {
        const el = document.getElementById(target.anchorId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [availableScenes, markVisited]
  );

  // Continuously track active scene while scrolling for the living story rail & passbook stamps
  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-film-scene]')
    );
    if (nodes.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const best = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const sceneAttr = best?.target.getAttribute('data-film-scene') as
          | FilmSceneId
          | null;
        if (sceneAttr) {
          setActiveSceneId(sceneAttr);
          markVisited(sceneAttr);
        }
      },
      { threshold: [0.12, 0.3], rootMargin: '-12% 0px -28% 0px' }
    );

    nodes.forEach((n) => obs.observe(n));
    return () => obs.disconnect();
  }, [availableScenes, markVisited]);

  // Curtain state
  const [curtainsGone, setCurtainsGone] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setCurtainsGone(true), 2300);
    return () => window.clearTimeout(t);
  }, []);

  // Hero scroll parallax depth as she scrolls out of Curtain Up
  const prefersReducedMotion = useReducedMotion();
  const heroParallaxRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroParallaxRef,
    offset: ['start start', 'end start'],
  });
  const smoothHeroScroll = useSpring(heroScrollProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.4,
  });
  const heroPolaroidY = useTransform(smoothHeroScroll, [0, 1], [0, -34]);
  const heroClapperY = useTransform(smoothHeroScroll, [0, 1], [0, -18]);
  const heroHeaderY = useTransform(smoothHeroScroll, [0, 1], [0, 16]);

  // Section reveal observers
  const s1 = useInView(0.06);
  const s2 = useInView(0.14);
  const s3 = useInView(0.12);
  const s5 = useInView(0.12);
  const s6 = useInView(0.12);
  const s7 = useInView(0.12);
  const s8 = useInView(0.12);

  const [activeRadioIdx, setActiveRadioIdx] = useState<number | null>(null);

  // Screen 4: Café playlist, cooking clip & dancing clip
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [cookingPlaying, setCookingPlaying] = useState(false);
  const cookingVideoRef = useRef<HTMLVideoElement | null>(null);
  const [dancingPlaying, setDancingPlaying] = useState(false);
  const dancingVideoRef = useRef<HTMLVideoElement | null>(null);

  const handleToggleTrack = (trackId: string, chordHz: number[], trackTitle?: string) => {
    if (activeTrackId === trackId) {
      soundEngine.playPaperTap();
      setActiveTrackId(null);
    } else {
      soundEngine.playChord(chordHz);
      setActiveTrackId(trackId);
      if (trackTitle) {
        recordHighlight('ch1', `Played: ${trackTitle}`);
      }
    }
  };

  const handleToggleCookingClip = () => {
    const next = !cookingPlaying;
    setCookingPlaying(next);
    if (cookingVideoRef.current) {
      if (next) {
        cookingVideoRef.current.muted = false;
        cookingVideoRef.current.play().catch(() => {});
      } else {
        cookingVideoRef.current.pause();
        cookingVideoRef.current.muted = true;
      }
    } else if (next) {
      soundEngine.playChord([293.66, 369.99, 440, 554.37]);
    }
  };

  const handleToggleDancingClip = () => {
    const next = !dancingPlaying;
    setDancingPlaying(next);
    if (dancingVideoRef.current) {
      if (next) {
        dancingVideoRef.current.muted = false;
        dancingVideoRef.current.play().catch(() => {});
      } else {
        dancingVideoRef.current.pause();
        dancingVideoRef.current.muted = true;
      }
    } else if (next) {
      soundEngine.playChord([329.63, 415.3, 493.88, 659.25]);
    }
  };

  // Screen 5: Draggable Photo Table (open full section, protected text) + Butterflies
  const [stillMoment, setStillMoment] = useState(false);
  const [activeButterflyIdx, setActiveButterflyIdx] = useState<number | null>(null);
  const tableHeaderRef = useRef<HTMLDivElement | null>(null);
  const tableZ = useRef(12);
  const [photoPositions, setPhotoPositions] = useState<
    Record<string, { x: number; y: number; z: number }>
  >({});
  const dragPhotoRef = useRef<{
    id: string;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null>(null);

  const visiblePhotos = photoTableItems.filter(
    (item) => siteSettings.showFamilyPhotos || item.era !== 'family'
  );

  const butterflies = [
    { id: 'b1', topPct: 24, dur: '13s', del: '-2s', color: '#facc15', accent: '#dc2626', noteIdx: 0 },
    { id: 'b2', topPct: 42, dur: '16.5s', del: '-7s', color: '#dc2626', accent: '#facc15', noteIdx: 1 },
    { id: 'b3', topPct: 58, dur: '14.5s', del: '-4.5s', color: '#fffefa', accent: '#dc2626', noteIdx: 2 },
    { id: 'b4', topPct: 74, dur: '18s', del: '-11s', color: '#facc15', accent: '#0a0a0a', noteIdx: 3 },
  ];

  // Screen 7: Foodie inhaler + cooking gallery modal
  const [activeCookingClipIdx, setActiveCookingClipIdx] = useState<number | null>(null);
  const [inhalerShake, setInhalerShake] = useState(false);
  const [puffGustKey, setPuffGustKey] = useState(0);
  const [puffedFoods, setPuffedFoods] = useState<FoodPictureCard[]>([]);
  const burstIdRef = useRef(0);
  const foodIndexRef = useRef(0);
  const foodTrayRef = useRef<HTMLDivElement | null>(null);

  const triggerInhaler = () => {
    soundEngine.playPuff();
    setInhalerShake(false);
    window.setTimeout(() => {
      setInhalerShake(true);
      setPuffGustKey((k) => k + 1);
    }, 10);
    window.setTimeout(() => setInhalerShake(false), 480);

    const foods = favoriteFoods;
    const pickIdx = foodIndexRef.current % foods.length;
    const pick = foods[pickIdx];
    foodIndexRef.current += 1;

    const nextCard: FoodPictureCard = {
      id: ++burstIdRef.current,
      slotId: pickIdx < CONFIG.FAVORITE_FOODS.length ? `food-${pickIdx}` : undefined,
      icon: pick.icon,
      label: pick.label,
      note: pick.note,
      tag: pick.tag,
      bg: pick.bg,
      imageUrl: pick.imageUrl,
      rotateDeg: ((burstIdRef.current % 5) - 2) * 1.4,
    };

    setPuffedFoods((prev) => [...prev, nextCard]);
    recordHighlight('ch7', `Craving puffed: ${pick.label}`);
    window.setTimeout(() => {
      if (foodTrayRef.current) {
        foodTrayRef.current.scrollTo({
          left: foodTrayRef.current.scrollWidth,
          behavior: 'smooth',
        });
      }
    }, 60);
  };

  // Forgiving Catch-5-Ingredients Game
  const [gameActive, setGameActive] = useState(false);
  const [bowlX, setBowlX] = useState(50);
  const bowlXRef = useRef(50);
  const [caughtCount, setCaughtCount] = useState(0);
  const [fallingItems, setFallingItems] = useState<FallingItem[]>([]);
  const itemSeqRef = useRef(0);
  const cakeBaked = caughtCount >= 5;

  useEffect(() => {
    if (cakeBaked) {
      recordHighlight('ch7', 'Baked the 5-ingredient cake');
    }
  }, [cakeBaked, recordHighlight]);

  const setBowlPos = useCallback((nextX: number) => {
    const clamped = Math.max(12, Math.min(88, nextX));
    bowlXRef.current = clamped;
    setBowlX(clamped);
  }, []);

  useEffect(() => {
    if (!gameActive || cakeBaked) return;

    const ingredients = [
      { label: 'Flour', emoji: '🌾' },
      { label: 'Butter', emoji: '🧈' },
      { label: 'Sugar', emoji: '🍯' },
      { label: 'Vanilla', emoji: '🌼' },
      { label: 'Berry', emoji: '🍓' },
    ];

    const spawnInterval = window.setInterval(() => {
      const pick = ingredients[itemSeqRef.current % ingredients.length];
      const nextItem: FallingItem = {
        id: ++itemSeqRef.current,
        label: pick.label,
        emoji: pick.emoji,
        xPct: 14 + Math.random() * 72,
        yPct: -8,
        speed: 1.55 + Math.random() * 0.85,
      };
      setFallingItems((prev) => [...prev.slice(-5), nextItem]);
    }, 1150);

    const tickInterval = window.setInterval(() => {
      setFallingItems((prev) => {
        const surviving: FallingItem[] = [];
        let caughtNow = 0;
        for (const item of prev) {
          const ny = item.yPct + item.speed * 2.1;
          const hitY = ny >= 74 && ny <= 92;
          const hitX = Math.abs(item.xPct - bowlXRef.current) <= 17;
          if (hitY && hitX) {
            caughtNow += 1;
          } else if (ny < 104) {
            surviving.push({ ...item, yPct: ny });
          }
        }
        if (caughtNow > 0) {
          setCaughtCount((c) => {
            const nextC = Math.min(5, c + caughtNow);
            soundEngine.playCatchNote(nextC - 1);
            return nextC;
          });
        }
        return surviving;
      });
    }, 55);

    return () => {
      window.clearInterval(spawnInterval);
      window.clearInterval(tickInterval);
    };
  }, [gameActive, cakeBaked]);

  useEffect(() => {
    if (!gameActive || cakeBaked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setBowlPos(bowlXRef.current - 12);
      if (e.key === 'ArrowRight') setBowlPos(bowlXRef.current + 12);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameActive, cakeBaked, setBowlPos]);

  // Screen 8: The Drive (engine sound + driving clip)
  const [engineOn, setEngineOn] = useState(false);
  const [drivingPlaying, setDrivingPlaying] = useState(false);
  const drivingVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => {
      soundEngine.stopEngine();
    };
  }, []);

  const handleToggleEngine = () => {
    const next = !engineOn;
    const active = soundEngine.toggleEngine(next);
    setEngineOn(active);
  };

  const handleToggleDrivingClip = () => {
    const next = !drivingPlaying;
    setDrivingPlaying(next);
    if (drivingVideoRef.current) {
      if (next) {
        drivingVideoRef.current.muted = false;
        drivingVideoRef.current.play().catch(() => {});
      } else {
        drivingVideoRef.current.pause();
        drivingVideoRef.current.muted = true;
      }
    } else {
      handleToggleEngine();
    }
  };

  // Screen 9: The Cake, Make a Wish, Blow Candles & Confetti
  const [wishText, setWishText] = useState(() => loadSavedWish());
  const [floatingWish, setFloatingWish] = useState<string | null>(null);
  const [candlesBlown, setCandlesBlown] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [coffeeAccepted, setCoffeeAccepted] = useState(false);
  const hasTriggeredRevealConfettiRef = useRef(false);
  const [revealConfettiPieces, setRevealConfettiPieces] = useState<
    Array<{ id: number; cx: number; cy: number; cr: number; color: string; size: number }>
  >([]);

  useEffect(() => {
    if (!s7.inView || hasTriggeredRevealConfettiRef.current) return;
    hasTriggeredRevealConfettiRef.current = true;
    const palette = ['#dc2626', '#facc15', '#ffffff', '#fde047'];
    const pieceCount = Math.max(10, Math.round(confettiIntensity * 0.72));
    const pieces = Array.from({ length: pieceCount }, (_, idx) => {
      const angle = (idx / pieceCount) * Math.PI * 2 + (idx % 3) * 0.14;
      const dist = 120 + (idx % 5) * 48;
      return {
        id: idx,
        cx: Math.round(Math.cos(angle) * dist),
        cy: Math.round(Math.sin(angle) * dist - 40),
        cr: (idx % 2 === 0 ? 1 : -1) * (120 + idx * 14),
        color: palette[idx % palette.length],
        size: 8 + (idx % 4) * 3,
      };
    });
    setRevealConfettiPieces(pieces);
    const t = window.setTimeout(() => {
      setRevealConfettiPieces([]);
    }, 1150);
    return () => window.clearTimeout(t);
  }, [s7.inView, confettiIntensity]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<
    Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      c: string;
      r: number;
      life: number;
    }>
  >([]);
  const confettiRunningRef = useRef(false);

  const fireConfetti = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const palette = ['#dc2626', '#facc15', '#ffffff', '#0a0a0a'];
    const burstCount = Math.max(24, Math.round(confettiIntensity * 3.3));
    for (let i = 0; i < burstCount; i++) {
      particlesRef.current.push({
        x: window.innerWidth / 2,
        y: window.innerHeight * 0.58,
        vx: (Math.random() - 0.5) * 16,
        vy: Math.random() * -15 - 3,
        c: palette[i % 4],
        r: Math.random() * 6 + 4,
        life: 140,
      });
    }
    if (confettiRunningRef.current) return;
    confettiRunningRef.current = true;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const step = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const next: typeof particlesRef.current = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.life -= 1;
        if (p.life > 0) {
          ctx.fillStyle = p.c;
          ctx.fillRect(p.x, p.y, p.r, p.r * 0.65);
          next.push(p);
        }
      }
      particlesRef.current = next;
      if (next.length > 0) {
        requestAnimationFrame(step);
      } else {
        confettiRunningRef.current = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    requestAnimationFrame(step);
  }, [confettiIntensity]);

  const handleSendWish = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wishText.trim();
    if (!trimmed) return;
    soundEngine.playChord([392, 493.88, 587.33]);
    saveWish(trimmed);
    setFloatingWish(trimmed);
    window.setTimeout(() => setFloatingWish(null), 2450);
  };

  const handleBlowCandles = () => {
    soundEngine.playPuff();
    setCandlesBlown(true);
    window.setTimeout(() => {
      setShowMessage(true);
      soundEngine.playUnlockChime();
      fireConfetti();
    }, 750);
  };

  const handleAcceptCoffee = () => {
    soundEngine.playUnlockChime();
    setCoffeeAccepted(true);
    fireConfetti();
  };

  // Screen 10: Credits & Post-Credits Reply
  const [creditsDone, setCreditsDone] = useState(false);
  const [creditsRunKey, setCreditsRunKey] = useState(1);
  const [replyText, setReplyText] = useState(() => loadSavedReply());
  const [replyCopied, setReplyCopied] = useState(false);

  const handleSaveReply = (val: string) => {
    setReplyText(val);
    saveReply(val);
    setReplyCopied(false);
  };

  const handleCopyReply = async () => {
    const textToCopy = replyText.trim() || 'I loved Table for You!';
    try {
      await navigator.clipboard.writeText(textToCopy);
      soundEngine.playPaperTap();
      setReplyCopied(true);
    } catch {
      setReplyCopied(true);
    }
  };

  const sceneBottomBg = useMemo<Record<FilmSceneId, string>>(
    () => ({
      hero: '#7f1d1d',
      prologue: '#161311',
      ch1: 'var(--desk)',
      ch2: '#d6d3cb',
      ch3: siteSettings.showLawLocker ? '#e4e2dd' : 'var(--desk)',
      ch4: '#facc15',
      flythrough: '#100a08',
      ch5: siteSettings.showInteractiveAlbum
        ? 'var(--desk)'
        : siteSettings.showMagazine
        ? '#fffefa'
        : '#141414',
      ch6: siteSettings.showGrievances ? '#f3f0e6' : 'var(--desk)',
      ch7: siteSettings.showDrive ? '#0a0a0a' : '#dc2626',
      ch8: candlesBlown ? '#0a0a0a' : '#2a0d0d',
      credits: '#000000',
    }),
    [siteSettings, candlesBlown]
  );

  const prevBgForScene = (sceneId: FilmSceneId): string | undefined => {
    const idx = availableScenes.findIndex((s) => s.id === sceneId);
    if (idx <= 0) return undefined;
    return sceneBottomBg[availableScenes[idx - 1].id];
  };

  return (
    <div data-paper-cursor-zone="film" className="relative w-full overflow-x-clip">
      {/* Continuous Living Scroll Progress Rail & Desktop Milestone Thread */}
      <ScrollStoryRail
        scenes={availableScenes}
        activeSceneId={activeSceneId}
        keptChapters={keptChapters}
        onJumpToScene={jumpToScene}
      />

      {/* Red Theatre Curtains */}
      {!curtainsGone && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 pointer-events-none flex"
        >
          <i
            className="flex-1 anim-curtain-l"
            style={{
              background:
                'repeating-linear-gradient(90deg,#b91c1c 0 26px,#991b1b 26px 52px)',
            }}
          />
          <i
            className="flex-1 anim-curtain-r"
            style={{
              background:
                'repeating-linear-gradient(90deg,#b91c1c 0 26px,#991b1b 26px 52px)',
            }}
          />
        </div>
      )}

      {/* Fullscreen Paper Confetti Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-30"
      />

      {!siteSettings.showHero &&
        (onBackToRoad ||
          (hostUnlockAll && (onOpenHostPanel || onOpenInsideMediaEditor))) && (
          <div
            data-inspect-ignore="true"
            className="bg-[#7f1d1d] border-b-2 border-[#facc15]/40 px-4 pt-16 pb-5 flex flex-wrap items-center gap-2"
          >
            {onBackToRoad && (
              <button
                type="button"
                onClick={onBackToRoad}
                className="paper-card bg-[#fffefa] text-[#0a0a0a] font-type text-xs uppercase tracking-wider px-3 py-2 border border-[#0a0a0a] cursor-pointer min-h-[40px]"
              >
                ← {countdownMode === '12-hour' ? '12-hour road' : '12-day road'}
              </button>
            )}
            {hostUnlockAll && onOpenHostPanel && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onOpenHostPanel();
                }}
                className="paper-card bg-[#facc15] text-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
              >
                ✦ Host Panel
              </button>
            )}
            {hostUnlockAll && onOpenInsideMediaEditor && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onOpenInsideMediaEditor();
                }}
                className="paper-card bg-[#dc2626] text-white font-type text-xs font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
              >
                ✎ Edit Inside Photos
              </button>
            )}
          </div>
        )}

      {/* SCREEN 3: CURTAIN UP */}
      {siteSettings.showHero && (
        <ScrollConnectedScene sceneId="hero" anchorId="film-scene-hero">
          <section
            ref={(el) => {
              s1.ref.current = el;
              heroParallaxRef.current = el;
            }}
            className="relative min-h-[100svh] bg-[#7f1d1d] text-white px-5 py-16 flex flex-col items-center justify-center gap-6 text-center"
          >
            {(onBackToRoad || (hostUnlockAll && (onOpenHostPanel || onOpenInsideMediaEditor))) && (
              <div
                data-inspect-ignore="true"
                className="absolute top-4 left-4 flex flex-wrap items-center gap-2 z-20"
              >
                {onBackToRoad && (
                  <button
                    type="button"
                    onClick={onBackToRoad}
                    className="paper-card bg-[#fffefa] text-[#0a0a0a] font-type text-xs uppercase tracking-wider px-3 py-2 border border-[#0a0a0a] cursor-pointer min-h-[40px]"
                  >
                    ← {countdownMode === '12-hour' ? '12-hour road' : '12-day road'}
                  </button>
                )}
                {hostUnlockAll && onOpenHostPanel && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      onOpenHostPanel();
                    }}
                    className="paper-card bg-[#facc15] text-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
                  >
                    ✦ Host Panel
                  </button>
                )}
                {hostUnlockAll && onOpenInsideMediaEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      onOpenInsideMediaEditor();
                    }}
                    className="paper-card bg-[#dc2626] text-white font-type text-xs font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
                  >
                    ✎ Edit Inside Photos
                  </button>
                )}
              </div>
            )}
            <div
              {...inspectAttrs({
                tab: 'inside',
                label: 'Hero Greeting & Recipient Name',
                insideSlotId: 'hero-copy',
                insideCategory: 'hero_clips',
              })}
              className={`flex flex-col items-center justify-center gap-6 scene-stage ${
                s1.inView ? 'is-entered' : ''
              }`}
            >
              <motion.div
                style={prefersReducedMotion ? undefined : { y: heroHeaderY }}
                className="flex flex-col items-center gap-2"
              >
                <span className="font-type text-xs uppercase tracking-[0.18em] text-[#fef08a]">
                  <ScrambleTextReveal text={sectionCopy.heroKicker} durationMs={700} interactive />
                </span>
                <h1 className="font-hand font-bold text-[clamp(3.2rem,14vw,7.4rem)] leading-[0.9] max-w-3xl text-balance">
                  <SplitTextReveal text={sectionCopy.heroGreeting} staggerMs={28} />{' '}
                  <span className="bg-[#facc15] text-[#0a0a0a] px-3 inline-block -rotate-1 anim-stepped-stamp">
                    {profileFinale.name}
                  </span>
                </h1>
              </motion.div>

              <div className="flex flex-col md:flex-row items-center justify-center gap-7 md:gap-10 mt-1">
                <motion.div
                  style={prefersReducedMotion ? undefined : { y: heroPolaroidY }}
                >
                  <div
                    {...inspectAttrs({
                      tab: 'inside',
                      label: 'Opening Polaroid',
                      insideSlotId: 'opening-polaroid',
                      insideCategory: 'hero_clips',
                    })}
                    className="paper-card w-[min(255px,66vw)] pt-3 px-3 pb-0 transition-transform duration-300 hover:scale-[1.03]"
                    style={{ transform: 'perspective(900px) rotateY(-4deg) rotate(3deg)' }}
                  >
                    <i className="paper-tape" />
                    <div className="aspect-square bg-[#d7d4cc] overflow-hidden">
                      {openingPolaroid.imageUrl ? (
                        <img
                          src={openingPolaroid.imageUrl}
                          alt={`Happy birthday, ${profileFinale.name}`}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <SunflowerSvg />
                      )}
                    </div>
                    <p className="font-hand font-bold text-2xl py-2 text-[#0a0a0a]">
                      {openingPolaroid.caption}
                    </p>
                  </div>
                </motion.div>

                <motion.div
                  style={prefersReducedMotion ? undefined : { y: heroClapperY }}
                >
                  <Suspense fallback={<div className="w-[220px] h-[200px]" aria-hidden="true" />}>
                    <HeroCinemaClapper3D recipientName={profileFinale.name} />
                  </Suspense>
                </motion.div>
              </div>

              {/* Interactive Café Table Map (optional quick-jump tabletop objects) */}
              <CafeTableMapGuide
                availableScenes={availableScenes}
                visitedScenes={visitedScenes}
                keptChapters={keptChapters}
                onJumpToScene={jumpToScene}
              />

              <div className="flex items-center gap-3 mt-1">
                <RoseSvg className="w-9 h-9" />
                <p className="font-hand font-bold text-2xl text-[#fef9c3] anim-cue">
                  {sectionCopy.heroEnterLabel}
                </p>
              </div>
            </div>
          </section>
        </ScrollConnectedScene>
      )}

      {siteSettings.showHero && (
        <ScrollConnectedScene
          sceneId="prologue"
          anchorId="film-scene-prologue"
          prevBg={prevBgForScene('prologue')}
          bridgeBg="#161311"
          stitchColor="#facc15"
          transitionStyle="iris"
        >
          <PinnedMemoryPrologue
            recipientName={profileFinale.name}
            ownerName={profileFinale.ownerName}
            openingPhotoUrl={openingPolaroid.imageUrl}
          />
        </ScrollConnectedScene>
      )}

      {siteSettings.showCafeAndMenu && (
        <ScrollConnectedScene
          sceneId="ch1"
          anchorId="film-scene-ch1"
          prevBg={prevBgForScene('ch1')}
          bridgeBg="#ebe5d8"
          stitchColor="#dc2626"
        >
          <ChapterBridge
            chapter="04:15 PM · Corner Booth"
            title="Morning Coffee & Kitchen"
            cue="Step into the café"
            tone="parchment"
            variant="receipt-pull"
            chapterIndex={0}
            recipientName={profileFinale.name}
            ownerName={profileFinale.ownerName}
            storyLine={`Curtains open for you alone, ${profileFinale.name}. Pull up a chair — I saved your quiet corner table first.`}
            whisper="Before anything grand, every good day begins with warm light, your favorite song, and coffee made just how you take it."
            kept={Boolean(keptChapters['ch1'])}
            onToggleKeep={() => toggleKeptChapter('ch1')}
          />

          {/* SCREEN 4: THE CAFÉ */}
          <section
            ref={(el) => {
              s2.ref.current = el;
            }}
            className="min-h-[100svh] px-5 py-20 flex flex-col items-center justify-center gap-8 text-center"
            style={{ background: 'var(--desk)' }}
          >
            <div
              {...inspectAttrs({
                tab: 'inside',
                label: 'The Café Heading',
                insideSlotId: 'cafe-header',
                insideCategory: 'hero_clips',
              })}
              className={`text-center scene-stage ${s2.inView ? 'is-entered' : ''}`}
            >
              <span className="font-type text-xs uppercase tracking-[0.16em] text-[#737373] dark:text-[#d4d4d4]">
                <ScrambleTextReveal text={sectionCopy.cafeEyebrow} durationMs={520} />
              </span>
              <SplitTextReveal
                as="h2"
                text={sectionCopy.cafeTitle}
                staggerMs={24}
                className="font-hand font-bold text-[clamp(2.8rem,10vw,4.5rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa] mt-1"
              />
              {sectionCopy.cafeSubtitle && (
                <p className="font-hand font-bold text-xl sm:text-2xl text-[#525252] dark:text-[#d4d4d4] mt-1.5 max-w-xl mx-auto">
                  {sectionCopy.cafeSubtitle}
                </p>
              )}
            </div>

        {/* 3D Interactive Café Turntable + Espresso Cup */}
        <div className={`w-full max-w-xl mx-auto scene-stage ${s2.inView ? 'is-entered' : ''}`}>
          <Suspense fallback={<div className="w-full h-[260px]" aria-hidden="true" />}>
            <BirthdayCafeRecord3D
              playing={activeTrackId !== null}
              trackTitle={cafeTracks.find((t) => t.id === activeTrackId)?.title}
              onTogglePlay={() => {
                if (activeTrackId !== null) {
                  const current = cafeTracks.find((t) => t.id === activeTrackId);
                  handleToggleTrack(
                    activeTrackId,
                    current?.chordHz ?? [261.63, 329.63, 392, 493.88],
                    current?.title
                  );
                } else if (cafeTracks.length > 0) {
                  handleToggleTrack(
                    cafeTracks[0].id,
                    cafeTracks[0].chordHz,
                    cafeTracks[0].title
                  );
                }
              }}
            />
          </Suspense>
        </div>

        <div className={`flex flex-wrap items-center justify-center gap-8 max-w-4xl w-full scene-stage ${s2.inView ? 'is-entered' : ''}`}>
          {/* Receipt Menu Playlist */}
          <div
            className="paper-card card-3d-hover w-full max-w-[310px] p-5 text-left font-type border-b-[3px] border-dashed border-[#a3a3a3]"
            style={{ transform: 'rotate(-2deg)' }}
          >
            <i className="paper-tape" />
            <div className="flex items-center justify-between">
              <b className="text-sm tracking-wider">TABLE FOR YOU</b>
              <span className="text-[11px] text-[#525252]">MENU / PLAYLIST</span>
            </div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#737373] mt-1 mb-3">
              Tap a track to play a reason
            </p>
            <div className="divide-y divide-dashed divide-[#0a0a0a]/40 border-y border-dashed border-[#0a0a0a]/40">
              {cafeTracks.map((track) => {
                const isOn = activeTrackId === track.id;
                const trackSlotId = String(track.id).startsWith('track-custom-')
                  ? String(track.id)
                  : `track-${track.id}`;
                return (
                  <div
                    key={track.id}
                    {...inspectAttrs({
                      tab: 'inside',
                      label: `Café Track: ${track.title}`,
                      insideSlotId: trackSlotId,
                      insideCategory: 'cafe_menu',
                    })}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTrack(track.id, track.chordHz, track.title)}
                      className={`w-full flex items-center justify-between gap-3 py-2.5 px-1.5 text-left text-sm cursor-pointer border-0 transition-colors min-h-[44px] ${
                        isOn ? 'bg-[#facc15]' : 'bg-transparent hover:bg-[#fefce8]'
                      }`}
                    >
                      <span className="truncate font-bold text-[#0a0a0a]">
                        {track.title}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {track.tag && (
                          <span className="bg-[#fffefa] border border-[#0a0a0a]/60 px-1 py-0.5 text-[9px] font-bold uppercase text-[#0a0a0a]">
                            {track.tag}
                          </span>
                        )}
                        {isOn && (
                          <span
                            className="inline-flex items-end gap-[2px] h-3.5 anim-eq"
                            aria-hidden="true"
                          >
                            <i className="w-[3px] h-1 bg-[#dc2626] block" />
                            <i className="w-[3px] h-1 bg-[#dc2626] block" />
                            <i className="w-[3px] h-1 bg-[#dc2626] block" />
                          </span>
                        )}
                        <span className="text-xs text-[#525252] tabular-nums">
                          {track.duration}
                        </span>
                      </span>
                    </button>
                    {isOn && (
                      <p className="font-hand font-bold text-xl leading-snug text-[#991b1b] bg-[#fefce8] px-2 py-2">
                        {track.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-xs mt-3 text-[#525252]">
              <span>TOTAL</span>
              <span>{cafeTracks.length} little reasons</span>
            </div>
          </div>

          {/* Her Cooking Video Clip (muted until tapped) */}
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Her Cooking Video Clip',
              insideSlotId: 'clip-cooking',
              insideCategory: 'hero_clips',
            })}
            className="paper-card card-3d-hover w-[248px] p-3 text-center"
            style={{ transform: 'rotate(2deg)' }}
          >
            <i className="paper-tape" />
            <div className="aspect-[4/5] bg-[#0a0a0a] text-white flex flex-col items-center justify-center relative overflow-hidden">
              {profileFinale.cookingVideoUrl ? (
                <video
                  ref={cookingVideoRef}
                  src={profileFinale.cookingVideoUrl}
                  preload="metadata"
                  muted
                  playsInline
                  loop
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-4 flex flex-col items-center gap-2">
                  <span className="text-4xl" aria-hidden="true">
                    🍳
                  </span>
                  <span className="font-type text-[11px] uppercase tracking-widest text-[#fde047]">
                    {cookingPlaying ? 'Playing with sound' : 'Muted preview'}
                  </span>
                  <span className="font-type text-[10px] text-white/70">
                    [Placeholder: 10–15s cooking clip]
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleToggleCookingClip}
              className="mt-2.5 w-full bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 border-0 cursor-pointer min-h-[44px]"
            >
              {cookingPlaying ? '❚❚ Pause & Mute' : '▶ Tap for her voice'}
            </button>
            <p className="font-hand font-bold text-2xl pt-2 text-[#0a0a0a]">
              {profileFinale.cookingVideoCaption}
            </p>
            {profileFinale.cookingVideoTag && (
              <span className="inline-block mt-1 bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                {profileFinale.cookingVideoTag}
              </span>
            )}
          </div>

          {/* Her Dancing Video Clip (muted until tapped) */}
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Her Dancing Video Clip',
              insideSlotId: 'clip-dancing',
              insideCategory: 'hero_clips',
            })}
            className="paper-card card-3d-hover w-[248px] p-3 text-center"
            style={{ transform: 'rotate(-1.5deg)' }}
          >
            <i className="paper-tape" />
            <div className="aspect-[4/5] bg-[#0a0a0a] text-white flex flex-col items-center justify-center relative overflow-hidden">
              {profileFinale.dancingVideoUrl ? (
                <video
                  ref={dancingVideoRef}
                  src={profileFinale.dancingVideoUrl}
                  preload="metadata"
                  muted
                  playsInline
                  loop
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-4 flex flex-col items-center gap-2">
                  <span className="text-4xl" aria-hidden="true">
                    💃
                  </span>
                  <span className="font-type text-[11px] uppercase tracking-widest text-[#fde047]">
                    {dancingPlaying ? 'Playing with sound' : 'Muted preview'}
                  </span>
                  <span className="font-type text-[10px] text-white/70">
                    [Placeholder: 10–15s dancing clip]
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleToggleDancingClip}
              className="mt-2.5 w-full bg-[#dc2626] text-white font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 border-0 cursor-pointer min-h-[44px]"
            >
              {dancingPlaying ? '❚❚ Pause dance' : '▶ Tap to play dance'}
            </button>
            <p className="font-hand font-bold text-2xl pt-2 text-[#0a0a0a]">
              {profileFinale.dancingVideoCaption}
            </p>
            {profileFinale.dancingVideoTag && (
              <span className="inline-block mt-1 bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                {profileFinale.dancingVideoTag}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* THEMATIC CAFÉ WISH MENU */}
      <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
        <CafeMenuSection
          onShareToStory={onShareToStory}
          insideMedia={insideMedia}
          name={profileFinale.name}
          ownerName={profileFinale.ownerName}
          onHighlight={(note) => recordHighlight('ch1', note)}
        />
      </Suspense>
        </ScrollConnectedScene>
      )}

      {siteSettings.showPhotoTable && (
        <ScrollConnectedScene
          sceneId="ch2"
          anchorId="film-scene-ch2"
          prevBg={prevBgForScene('ch2')}
          bridgeBg="#7f1d1d"
          stitchColor="#facc15"
          transitionStyle="iris"
        >
      <ChapterBridge
        chapter="Tabletop · 35mm Spread"
        title="Memories Spread on the Table"
        cue="Lift the tablecloth"
        tone="red"
        variant="tablecloth-corner"
        chapterIndex={1}
        recipientName={profileFinale.name}
        ownerName={profileFinale.ownerName}
        storyLine="Clear the cups aside for a moment — every photograph under this tablecloth is a morning I refused to let fade."
        whisper="Take your time moving them around. Some days look ordinary when you live them, until you realize they became your favorites."
        kept={Boolean(keptChapters['ch2'])}
        onToggleKeep={() => toggleKeptChapter('ch2')}
      />

      {/* SCREEN 5: THE PHOTO TABLE (Open Section + Interactive Butterflies) */}
      <section
        ref={(el) => {
          s3.ref.current = el;
        }}
        className="relative min-h-[100svh] w-full bg-[#d6d3cb] px-5 pt-14 pb-16 flex flex-col items-center justify-between gap-6 text-center overflow-hidden"
      >
        {/* Checkered tablecloth that slides off smoothly as the scene enters */}
        <div
          aria-hidden="true"
          className="checkered-cloth absolute inset-0 z-50 pointer-events-none"
          style={{
            transition: 'transform 1.15s cubic-bezier(0.22, 1, 0.36, 1)',
            transform: s3.inView ? 'translateY(-106%)' : 'translateY(0%)',
          }}
        />

        {/* Protected Top Heading Zone (photos cannot be dragged over this text) */}
        <div
          ref={tableHeaderRef}
          {...inspectAttrs({
            tab: 'inside',
            label: 'Photo Table Heading',
            insideSlotId: 'photo-table-header',
            insideCategory: 'photo_table',
          })}
          className={`relative z-40 pointer-events-none flex flex-col items-center gap-2 max-w-xl scene-stage ${
            s3.inView ? 'is-entered' : ''
          }`}
        >
          <span className="font-type text-xs uppercase tracking-[0.16em] text-[#525252] bg-[#d6d3cb]/90 px-2 py-0.5">
            <ScrambleTextReveal text={sectionCopy.tableEyebrow} durationMs={520} />
          </span>
          <SplitTextReveal
            as="h2"
            text={sectionCopy.tableTitle}
            staggerMs={24}
            className="font-hand font-bold text-[clamp(2.8rem,10vw,4.5rem)] leading-none text-[#0a0a0a]"
          />
          <p className="font-hand font-bold text-xl text-[#991b1b]">
            Move any photo anywhere — or catch a butterfly for a sweet note
          </p>
        </div>

        {/* Left-to-right clickable butterflies */}
        {butterflies.map((b) => (
          <button
            key={b.id}
            type="button"
            {...inspectAttrs({
              tab: 'inside',
              label: `Butterfly Note #${b.noteIdx + 1}`,
              insideSlotId: `butterfly-${b.noteIdx}`,
              insideCategory: 'qa_notes',
            })}
            onClick={() => {
              soundEngine.playPaperTap();
              const nextNoteIdx = b.noteIdx % Math.max(1, butterflyNotes.length);
              setActiveButterflyIdx(nextNoteIdx);
              recordHighlight('ch2', `Caught Butterfly Note #${nextNoteIdx + 1}`);
            }}
            aria-label="Catch butterfly to read a sweet note"
            style={
              {
                top: `${b.topPct}%`,
                left: 0,
                '--bdur': b.dur,
                '--bdel': b.del,
              } as React.CSSProperties
            }
            className="anim-butterfly absolute z-30 bg-transparent border-0 p-2 cursor-pointer hover:scale-110 transition-transform"
          >
            <PaperButterflySvg
              color={b.color}
              accent={b.accent}
              className="w-12 h-10 drop-shadow-[2px_3px_0_rgba(0,0,0,0.28)]"
            />
          </button>
        ))}

        {/* Draggable Era Photos across the full open section */}
        {visiblePhotos.map((item, idx) => {
          const pos = photoPositions[item.id] ?? {
            x: 0,
            y: 0,
            z: 10 + idx,
          };
          const tableSlotId = String(item.id).startsWith('table-custom-')
            ? String(item.id)
            : `table-${item.id}`;
          return (
            <div
              key={item.id}
              {...inspectAttrs({
                tab: 'inside',
                label: `Photo Table: ${item.label}`,
                insideSlotId: tableSlotId,
                insideCategory: 'photo_table',
              })}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const nextZ = ++tableZ.current;
                setPhotoPositions((prev) => ({
                  ...prev,
                  [item.id]: { x: pos.x, y: pos.y, z: nextZ },
                }));

                const secEl = s3.ref.current;
                const hdrEl = tableHeaderRef.current;
                const cardRect = e.currentTarget.getBoundingClientRect();
                const secRect = secEl?.getBoundingClientRect();
                const hdrRect = hdrEl?.getBoundingClientRect();

                // Compute allowed translation offsets so the photo stays inside the section
                // and cannot overlap the protected top heading text
                const minTop = hdrRect ? hdrRect.bottom + 10 : secRect ? secRect.top + 12 : 0;
                const maxTop = secRect ? secRect.bottom - cardRect.height - 16 : 9999;
                const minLeft = secRect ? secRect.left + 8 : -9999;
                const maxLeft = secRect ? secRect.right - cardRect.width - 8 : 9999;

                dragPhotoRef.current = {
                  id: item.id,
                  sx: e.clientX,
                  sy: e.clientY,
                  ox: pos.x,
                  oy: pos.y,
                  minX: pos.x + (minLeft - cardRect.left),
                  maxX: pos.x + (maxLeft - cardRect.left),
                  minY: pos.y + (minTop - cardRect.top),
                  maxY: pos.y + Math.max(0, maxTop - cardRect.top),
                };
              }}
              onPointerMove={(e) => {
                const drag = dragPhotoRef.current;
                if (!drag || drag.id !== item.id) return;
                const rawX = drag.ox + (e.clientX - drag.sx);
                const rawY = drag.oy + (e.clientY - drag.sy);
                const clampedX = Math.max(drag.minX, Math.min(drag.maxX, rawX));
                const clampedY = Math.max(drag.minY, Math.min(drag.maxY, rawY));

                setPhotoPositions((prev) => ({
                  ...prev,
                  [item.id]: {
                    x: clampedX,
                    y: clampedY,
                    z: prev[item.id]?.z ?? pos.z,
                  },
                }));
              }}
              onPointerUp={() => {
                dragPhotoRef.current = null;
              }}
              onPointerCancel={() => {
                dragPhotoRef.current = null;
              }}
              style={{
                left: `${Math.min(76, Math.max(4, item.xPercent))}%`,
                top: `${24 + item.yPercent * 0.65}%`,
                zIndex: pos.z,
                transform: `translate(${pos.x}px, ${pos.y}px) rotate(${item.rotateDeg}deg)`,
                touchAction: 'none',
              }}
              className="polaroid-frame paper-card absolute w-[142px] sm:w-[168px] pt-2.5 px-2.5 pb-3 select-none cursor-grab active:cursor-grabbing"
            >
              <i
                className="paper-tape"
                style={{ width: 58, marginLeft: -29 }}
              />
              <div className="polaroid-window aspect-square bg-[#cfcbc2] flex items-center justify-center p-2 overflow-hidden">
                <PhotoCorners size="sm" variant="ink" />
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.caption}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center">
                    <div className="w-12 h-12 mx-auto mb-1">
                      {idx % 2 === 0 ? (
                        <SunflowerSvg />
                      ) : (
                        <RoseSvg className="w-12 h-12" />
                      )}
                    </div>
                    <span className="font-type text-[10px] text-[#525252] leading-tight block">
                      {item.caption}
                    </span>
                  </div>
                )}
              </div>
              <p className="font-hand font-bold text-xl text-[#0a0a0a] pt-2 text-center leading-tight">
                {item.label}
              </p>
              {item.tag && (
                <span className="block mx-auto mt-1 w-fit bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                  {item.tag}
                </span>
              )}
            </div>
          );
        })}

        {/* Spacer for open drag table surface */}
        <div className="min-h-[420px] sm:min-h-[480px] w-full pointer-events-none" />

        {/* Protected Bottom Controls Zone + School Mascot Stickers */}
        <div className="relative z-40 flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Sticker3DBadge baseRotateDeg={-7} className="p-1.5 hidden sm:inline-flex">
              <SchoolOwlMascotSvg className="w-8 h-8" />
            </Sticker3DBadge>
            <span className="font-type text-xs uppercase tracking-[0.14em] text-[#404040] bg-[#d6d3cb]/90 px-2 py-1">
              Drag any photo anywhere · tap butterflies
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setStillMoment((v) => !v);
              }}
              className="paper-card card-3d-hover px-4 py-2 font-type text-xs uppercase tracking-wider bg-[#fffefa] cursor-pointer min-h-[40px]"
            >
              {stillMoment ? 'Resume story' : 'Pause for a quiet moment'}
            </button>
            <Sticker3DBadge baseRotateDeg={7} className="p-1.5 hidden sm:inline-flex">
              <APlusStarStickerSvg className="w-8 h-8" />
            </Sticker3DBadge>
          </div>

          {stillMoment && (
            <div className="paper-card max-w-sm px-6 py-4 bg-[#fffefa] text-center">
              <p className="font-hand font-bold text-2xl text-[#0a0a0a]">
                {sectionCopy.tablePauseNote}
              </p>
            </div>
          )}
        </div>

        {/* Butterfly Sweet Note Modal */}
        {activeButterflyIdx !== null && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Butterfly sweet note"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                soundEngine.playPaperTap();
                setActiveButterflyIdx(null);
              }
            }}
            className="fixed inset-0 z-50 bg-[#0a0a0a]/60 flex items-center justify-center p-4 anim-modal-bg"
          >
            <div
              className="paper-card-strong ruled-paper max-w-sm w-full p-6 border-2 border-[#0a0a0a] text-left"
              style={{ transform: 'rotate(-1.2deg)' }}
            >
              <i className="paper-tape" />
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-type text-[11px] font-bold uppercase tracking-widest text-[#dc2626]">
                    Butterfly Note #{activeButterflyIdx + 1}
                  </span>
                  {butterflyNotes[activeButterflyIdx]?.tag && (
                    <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] font-bold uppercase text-[#0a0a0a]">
                      {butterflyNotes[activeButterflyIdx].tag}
                    </span>
                  )}
                </div>
                <PaperButterflySvg className="w-8 h-7" />
              </div>
              <p className="font-hand font-bold text-[1.95rem] leading-[1.12] text-[#0a0a0a] my-2">
                {butterflyNotes[activeButterflyIdx]?.text ?? CONFIG.BUTTERFLY_NOTES[0]}
              </p>
              <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-dashed border-[#0a0a0a]/30">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setActiveButterflyIdx(
                      (activeButterflyIdx + 1) % Math.max(1, butterflyNotes.length)
                    );
                  }}
                  className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3 py-2 cursor-pointer min-h-[40px]"
                >
                  Next note →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setActiveButterflyIdx(null);
                  }}
                  className="bg-[#0a0a0a] text-white font-type text-xs uppercase tracking-wider px-3 py-2 border-0 cursor-pointer min-h-[40px]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
        </ScrollConnectedScene>
      )}

      {(siteSettings.showMemoryTimeline || siteSettings.showLawLocker) && (
        <ScrollConnectedScene
          sceneId="ch3"
          anchorId="film-scene-ch3"
          prevBg={prevBgForScene('ch3')}
          bridgeBg="#ebe5d8"
          stitchColor="#dc2626"
        >
          <ChapterBridge
            chapter="Desk Drawer · Kept Years"
            title="Scrapbook Years & Exhibits"
            cue="Turn back the clock"
            tone="parchment"
            variant="clasp-latch"
            chapterIndex={2}
            recipientName={profileFinale.name}
            ownerName={profileFinale.ownerName}
            storyLine="Follow the ink backward through all the little chapters that shaped who you are before today."
            whisper="Every late-night study desk, milestone, and locked drawer ahead is proof of how brightly you have grown."
            kept={Boolean(keptChapters['ch3'])}
            onToggleKeep={() => toggleKeptChapter('ch3')}
          />

          {/* SCRAPBOOK MEMORY TIMELINE (with draggable law mascot stickers) */}
          {siteSettings.showMemoryTimeline && (
            <Suspense fallback={<div className="min-h-[260px]" aria-hidden="true" />}>
              <MemoryTimeline insideMedia={insideMedia} />
            </Suspense>
          )}

          {/* INTERACTIVE LAW LOCKER (compartments + legal stickers + hidden photos) */}
          {siteSettings.showLawLocker && (
            <Suspense fallback={<div className="min-h-[260px]" aria-hidden="true" />}>
              <LawLocker
                insideMedia={insideMedia}
                onHighlight={(note) => recordHighlight('ch3', note)}
              />
            </Suspense>
          )}
        </ScrollConnectedScene>
      )}

      {siteSettings.showAskHer && (
        <ScrollConnectedScene
          sceneId="ch4"
          anchorId="film-scene-ch4"
          prevBg={prevBgForScene('ch4')}
          bridgeBg="#facc15"
          stitchColor="#991b1b"
        >
      <ChapterBridge
        chapter="Side B · Unscripted"
        title="In Her Own Words"
        cue="Hear her side"
        tone="gold"
        variant="mic-cue"
        chapterIndex={3}
        recipientName={profileFinale.name}
        ownerName={profileFinale.ownerName}
        storyLine="Enough case notes for a minute — what I love most is how you sound when you answer from the heart."
        whisper="These are the tiny truths and inside laughs only you could give me. I wrote down every one."
        kept={Boolean(keptChapters['ch4'])}
        onToggleKeep={() => toggleKeptChapter('ch4')}
      />

      {/* SCREEN 6: ASK HER (3D Cross-Examination Desk) */}
      <Suspense fallback={<div className="min-h-[260px]" aria-hidden="true" />}>
        <AskHerSection
          qaItems={qaItems}
          recipientName={profileFinale.name}
          onHighlight={(note) => recordHighlight('ch4', note)}
        />
      </Suspense>
        </ScrollConnectedScene>
      )}

      {showFlythrough && (
        <ScrollConnectedScene
          sceneId="flythrough"
          anchorId="film-scene-flythrough"
          prevBg={prevBgForScene('flythrough')}
          bridgeBg="#100a08"
          stitchColor="#facc15"
          transitionStyle="iris"
        >
          <Suspense fallback={<div className="min-h-[320px]" aria-hidden="true" />}>
            <MemoryRailFlythrough3D
              recipientName={profileFinale.name}
              items={flythroughItems}
            />
          </Suspense>
        </ScrollConnectedScene>
      )}

      {(siteSettings.showCarousel ||
        siteSettings.showMagazine ||
        siteSettings.showInteractiveAlbum) && (
        <ScrollConnectedScene
          sceneId="ch5"
          anchorId="film-scene-ch5"
          prevBg={prevBgForScene('ch5')}
          bridgeBg="#1a1816"
          stitchColor="#facc15"
          transitionStyle="iris"
        >
          <ChapterBridge
            chapter="Darkroom · Contact Sheet"
            title="The Frame Room & Print Issue"
            cue="Enter the gallery"
            tone="charcoal"
            variant="cinema-stub"
            chapterIndex={4}
            recipientName={profileFinale.name}
            ownerName={profileFinale.ownerName}
            storyLine="If the moments we share had their own quiet gallery and hardcover print issue, this shelf is where I would keep them."
            whisper="Unseal the book gently — every spread inside was bound so you can turn back to us whenever you miss this night."
            kept={Boolean(keptChapters['ch5'])}
            onToggleKeep={() => toggleKeptChapter('ch5')}
          />

          {/* SCROLL-DRIVEN SINGLE-TO-CAROUSEL PHOTO FEED */}
          {siteSettings.showCarousel && (
            <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
              <CarouselFeedSection insideMedia={insideMedia} />
            </Suspense>
          )}

          {/* HANDMADE MAGAZINE PRINT SPECIAL & CLOSED-BY-DEFAULT BOOK */}
          {siteSettings.showMagazine && (
            <Suspense fallback={<div className="min-h-[260px]" aria-hidden="true" />}>
              <MagazineSection
                insideMedia={insideMedia}
                name={profileFinale.name}
                ownerName={profileFinale.ownerName}
                onHighlight={(note) => recordHighlight('ch5', note)}
              />
            </Suspense>
          )}

          {/* INTERACTIVE USER PHOTO GALLERY WITH UPLOAD, SLIDESHOW & LIGHTBOX */}
          {siteSettings.showInteractiveAlbum && (
            <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
              <InteractivePhotoGallery insideMedia={insideMedia} />
            </Suspense>
          )}
        </ScrollConnectedScene>
      )}

      {(siteSettings.showLawyerChambers || siteSettings.showGrievances) && (
        <ScrollConnectedScene
          sceneId="ch6"
          anchorId="film-scene-ch6"
          prevBg={prevBgForScene('ch6')}
          bridgeBg="#7f1d1d"
          stitchColor="#facc15"
        >
          <ChapterBridge
            chapter="Chambers · Sealed Folio"
            title="Counsel’s Library & Docket"
            cue="Call the court to order"
            tone="red"
            variant="wax-seal"
            chapterIndex={5}
            recipientName={profileFinale.name}
            ownerName={profileFinale.ownerName}
            storyLine="Before the verdict is read, let the people who adore you file their sweetest exhibits and affectionate grievances."
            whisper="Open any of your five volumes — they exist only to remind Counsel that she is deeply loved outside the courtroom too."
            kept={Boolean(keptChapters['ch6'])}
            onToggleKeep={() => toggleKeptChapter('ch6')}
          />

          {/* LAWYER CHAMBERS BOOKSHELF & F.I.R. */}
          {siteSettings.showLawyerChambers && (
            <Suspense fallback={<div className="min-h-[260px]" aria-hidden="true" />}>
              <LawyerLibrarySection
                insideMedia={insideMedia}
                name={profileFinale.name}
                ownerName={profileFinale.ownerName}
                onHighlight={(note) => recordHighlight('ch6', note)}
              />
            </Suspense>
          )}

          {/* FORMAL LEGALISTIC GRIEVANCES (Sister, Brother & Friends) */}
          {siteSettings.showGrievances && (
            <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
              <GrievancesSection
                insideMedia={insideMedia}
                name={profileFinale.name}
                onHighlight={(note) => recordHighlight('ch6', note)}
              />
            </Suspense>
          )}
        </ScrollConnectedScene>
      )}

      {(siteSettings.showFoodie || siteSettings.showDrive) && (
        <ScrollConnectedScene
          sceneId="ch7"
          anchorId="film-scene-ch7"
          prevBg={prevBgForScene('ch7')}
          bridgeBg="#ebe5d8"
          stitchColor="#dc2626"
        >
        <ChapterBridge
          chapter="11:55 PM · Open Road"
          title="Kitchen Reels & Midnight Drive"
          cue="Time to eat & drive"
          tone="parchment"
          variant="toll-ticket"
          chapterIndex={6}
          recipientName={profileFinale.name}
          ownerName={profileFinale.ownerName}
          storyLine="Now put down the gavels and notebooks — tonight belongs to your favorite cravings, warm headlights, and open roads."
          whisper="Even a midnight snack run or quiet drive feels like home when you are laughing in the passenger seat."
          kept={Boolean(keptChapters['ch7'])}
          onToggleKeep={() => toggleKeptChapter('ch7')}
        />

      {/* SCREEN 7: FOODIE (Big Inhaler Left + Scrollable Food Pictures Moving Right) */}
      {siteSettings.showFoodie && (
      <section
        ref={(el) => {
          s5.ref.current = el;
        }}
        className="min-h-[100svh] bg-[#dc2626] text-white px-5 py-20 flex flex-col items-center justify-center gap-8 text-center"
      >
        <div className={`scene-stage ${s5.inView ? 'is-entered' : ''}`}>
          <span className="font-type text-xs uppercase tracking-[0.16em] text-[#fef08a]">
            <ScrambleTextReveal text="Scene 07 · Foodie" durationMs={520} />
          </span>
          <SplitTextReveal
            as="h2"
            text="Foodie"
            staggerMs={26}
            className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none mt-1"
          />
          <p className="font-hand font-bold text-2xl text-[#fef9c3] mt-1">
            Tap the inhaler — every puff aims straight at the tray with a favourite bite
          </p>
        </div>

        {/* Left: Bigger Inhaler | Right: Scrollable Food Picture Tray */}
        <div className="relative w-full max-w-5xl flex flex-col md:flex-row items-center gap-6 md:gap-8">
          {/* Left side: Interactive 3D Snack Puff Inhaler */}
          <div className="shrink-0 flex flex-col items-center gap-3 w-full max-w-[290px] relative">
            <Suspense fallback={<div className="w-[240px] h-[220px]" aria-hidden="true" />}>
              <FoodieInhaler3D
                shaking={inhalerShake}
                onTriggerPuff={triggerInhaler}
                targetRef={foodTrayRef}
              />
            </Suspense>
            {puffGustKey > 0 && (
              <div
                key={puffGustKey}
                aria-hidden="true"
                className="hidden md:flex anim-puff-gust pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 z-30 items-center gap-1.5"
              >
                <span className="w-8 h-1 rounded-full bg-[#fef9c3]/85 shadow-[0_0_12px_#fef08a]" />
                <span className="w-3 h-3 rounded-full bg-[#fef08a]/90" />
                <span className="text-lg">💨</span>
              </div>
            )}
            <button
              type="button"
              onClick={triggerInhaler}
              className="paper-card bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
            >
              Tap inhaler →
            </button>
          </div>

          {/* Right side: Scrollable Food Pictures Moving Right */}
          <div className="flex-1 w-full min-w-0 flex flex-col gap-3">
            <div
              ref={foodTrayRef}
              className={`w-full overflow-x-auto pb-4 pt-3 px-2 flex items-center gap-4 border-2 border-dashed min-h-[270px] transition-all duration-300 ${
                inhalerShake
                  ? 'border-[#facc15] bg-[#991b1b]/80 shadow-[0_0_24px_rgba(250,204,21,0.35)]'
                  : 'border-[#fef08a]/50 bg-[#991b1b]/55'
              }`}
            >
              {puffedFoods.length === 0 ? (
                <div className="w-full flex flex-col items-center justify-center py-8 px-4 text-center">
                  <span className="font-hand font-bold text-3xl text-[#fef08a]">
                    Waiting for the first puff...
                  </span>
                  <span className="font-type text-xs uppercase tracking-wider text-white/80 mt-2">
                    Tap the inhaler — watch it aim here and pop out pictures
                  </span>
                </div>
              ) : (
                puffedFoods.map((food, idx) => (
                  <div
                    key={food.id}
                    {...inspectAttrs({
                      tab: 'inside',
                      label: `Foodie Card: ${food.label}`,
                      ...(food.slotId ? { insideSlotId: food.slotId } : {}),
                      insideCategory: 'foodie',
                    })}
                    style={
                      {
                        '--r': `${food.rotateDeg}deg`,
                        transform: `rotate(${food.rotateDeg}deg)`,
                      } as React.CSSProperties
                    }
                    className="polaroid-frame paper-card anim-food-slide-right shrink-0 w-[178px] sm:w-[198px] pt-3 px-3 pb-3.5 text-left"
                  >
                    <i
                      className="paper-tape"
                      style={{ width: 60, marginLeft: -30 }}
                    />
                    <div
                      className="polaroid-window aspect-square flex flex-col items-center justify-center overflow-hidden p-2"
                      style={{ backgroundColor: food.bg }}
                    >
                      <PhotoCorners size="sm" variant="ink" />
                      {food.imageUrl ? (
                        <img
                          src={food.imageUrl}
                          alt={food.label}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <span className="text-6xl leading-none" aria-hidden="true">
                            {food.icon}
                          </span>
                          <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] mt-2 text-center">
                            #{idx + 1} · {food.note}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] mt-2 text-center">
                      {food.label}
                    </p>
                    {food.tag && (
                      <span className="block mx-auto mt-1 w-fit bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                        {food.tag}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            {puffedFoods.length > 0 && (
              <div className="flex items-center justify-between gap-3 px-1">
                <span className="font-type text-xs uppercase tracking-wider text-[#fef9c3] tabular-nums">
                  {puffedFoods.length}{' '}
                  {puffedFoods.length === 1 ? 'picture' : 'pictures'} · scroll
                  back anytime
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      foodTrayRef.current?.scrollBy({
                        left: -210,
                        behavior: 'smooth',
                      });
                    }}
                    className="bg-[#0a0a0a] text-white font-type text-xs px-3 py-1.5 border border-white/25 cursor-pointer min-h-[36px]"
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      foodTrayRef.current?.scrollBy({
                        left: 210,
                        behavior: 'smooth',
                      });
                    }}
                    className="bg-[#0a0a0a] text-white font-type text-xs px-3 py-1.5 border border-white/25 cursor-pointer min-h-[36px]"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Cooking Video Gallery inside Foodie */}
        <div className="w-full max-w-5xl pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4 text-left border-b-2 border-dashed border-[#fef08a]/50 pb-2">
            <div>
              <span className="font-type text-[11px] uppercase tracking-[0.16em] text-[#fef08a]">
                Chef’s Reels · Tap any clip
              </span>
              <h3 className="font-hand font-bold text-4xl leading-none text-white mt-0.5">
                Her cooking video gallery
              </h3>
            </div>
            <span className="font-type text-xs uppercase tracking-wider text-[#fef9c3]">
              {cookingGallery.length} kitchen reels
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {cookingGallery.map((clip, idx) => (
              <button
                key={clip.id}
                type="button"
                {...inspectAttrs({
                  tab: 'inside',
                  label: `Cooking Reel: ${clip.title}`,
                  insideSlotId: clip.id,
                  insideCategory: 'foodie',
                })}
                onClick={() => {
                  soundEngine.playPaperTap();
                  setActiveCookingClipIdx(idx);
                }}
                style={{
                  transform: `rotate(${idx === 1 ? 1.2 : idx === 0 ? -1.4 : -0.5}deg)`,
                }}
                className="polaroid-frame paper-card pt-3 px-3 pb-4 text-left cursor-pointer hover:-translate-y-1 transition-transform"
              >
                <i className="paper-tape" />
                <div className="polaroid-window aspect-video bg-[#0a0a0a] text-white relative flex flex-col items-center justify-center overflow-hidden">
                  <PhotoCorners size="sm" variant="gold" />
                  {clip.videoUrl ? (
                    <video
                      src={clip.videoUrl}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-3 text-center flex flex-col items-center">
                      <span className="text-3xl mb-1" aria-hidden="true">
                        🍳
                      </span>
                      <span className="font-type text-[10px] uppercase tracking-widest text-[#facc15]">
                        Tap to open reel
                      </span>
                    </div>
                  )}
                  <span className="absolute bottom-2 right-2 z-20 bg-[#facc15] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold px-1.5 py-0.5 tabular-nums">
                    ▶ {clip.duration}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 mt-2.5">
                  <p className="font-hand font-bold text-2xl leading-tight text-[#0a0a0a] m-0">
                    {clip.title}
                  </p>
                  {clip.tag && (
                    <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a] shrink-0">
                      {clip.tag}
                    </span>
                  )}
                </div>
                <p className="font-type text-[11px] text-[#525252] mt-1 line-clamp-2">
                  {clip.caption}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Paper Video Player Overlay */}
        {activeCookingClipIdx !== null && (
          <Suspense fallback={null}>
            <CookingVideoModal
              clips={cookingGallery}
              activeIndex={activeCookingClipIdx}
              onClose={() => setActiveCookingClipIdx(null)}
              onSelectIndex={(idx) => setActiveCookingClipIdx(idx)}
            />
          </Suspense>
        )}

        {/* Forgiving Cake-Baking Mini-Game */}
        <div
          className="paper-card w-full max-w-[380px] p-5 text-[#0a0a0a]"
          style={{ transform: 'rotate(-0.8deg)' }}
        >
          <i className="paper-tape" />
          <div className="flex items-center justify-between">
            <span className="font-type text-xs font-bold uppercase tracking-wider">
              Bake the cake
            </span>
            <span className="font-type text-xs text-[#dc2626] font-bold tabular-nums">
              {caughtCount} / 5 caught
            </span>
          </div>

          {!gameActive && !cakeBaked && (
            <div className="py-5">
              <p className="font-hand font-bold text-2xl leading-tight mb-3">
                Catch 5 ingredients in the bowl before we hit the road.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setGameActive(true);
                }}
                className="bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-sm px-5 py-2.5 border-0 cursor-pointer min-h-[44px]"
              >
                Start baking
              </button>
            </div>
          )}

          {gameActive && !cakeBaked && (
            <div className="mt-3">
              <div
                onPointerMove={(e) => {
                  if (e.buttons === 0 && e.pointerType === 'mouse') return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = ((e.clientX - rect.left) / rect.width) * 100;
                  setBowlPos(pct);
                }}
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = ((e.clientX - rect.left) / rect.width) * 100;
                  setBowlPos(pct);
                }}
                className="relative h-56 bg-[#fefce8] border-2 border-[#0a0a0a] overflow-hidden touch-none select-none"
              >
                {fallingItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      left: `${item.xPct}%`,
                      top: `${item.yPct}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute flex flex-col items-center pointer-events-none"
                  >
                    <span className="text-2xl leading-none">{item.emoji}</span>
                    <span className="font-type text-[9px] bg-white border border-[#0a0a0a] px-1">
                      {item.label}
                    </span>
                  </div>
                ))}

                {/* Mixing Bowl */}
                <div
                  style={{
                    left: `${bowlX}%`,
                    transform: 'translateX(-50%)',
                  }}
                  className="absolute bottom-2 w-20 h-9 bg-[#dc2626] border-2 border-[#0a0a0a] flex items-center justify-center text-white font-type text-[10px] uppercase tracking-wider"
                >
                  BOWL
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 mt-3">
                <button
                  type="button"
                  onClick={() => setBowlPos(bowlX - 15)}
                  className="flex-1 bg-[#f5f5f5] border border-[#0a0a0a] font-ui font-bold text-sm py-2 cursor-pointer min-h-[44px]"
                >
                  ← Left
                </button>
                <button
                  type="button"
                  onClick={() => setBowlPos(bowlX + 15)}
                  className="flex-1 bg-[#f5f5f5] border border-[#0a0a0a] font-ui font-bold text-sm py-2 cursor-pointer min-h-[44px]"
                >
                  Right →
                </button>
              </div>
            </div>
          )}

          {cakeBaked && (
            <div className="py-4">
              <span className="inline-block border-[3px] border-[#dc2626] text-[#dc2626] font-type font-bold text-xs px-2 py-0.5 tracking-widest mb-2">
                CAKE READY
              </span>
              <p className="font-hand font-bold text-3xl text-[#0a0a0a]">
                Let’s take it for a ride.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCaughtCount(0);
                  setFallingItems([]);
                  setGameActive(true);
                }}
                className="mt-2 font-type text-[11px] underline text-[#525252] bg-transparent border-0 cursor-pointer"
              >
                Bake another
              </button>
            </div>
          )}
        </div>
      </section>
      )}

      {/* SCREEN 8: THE DRIVE (Midnight Highway Panorama + Dashcam Clip + Dashboard Trip Card) */}
      {siteSettings.showDrive && (
      <section
        ref={(el) => {
          s6.ref.current = el;
        }}
        className="min-h-[100svh] bg-[#0a0a0a] text-white py-20 flex flex-col items-center justify-center gap-9 text-center"
      >
        <div
          {...inspectAttrs({
            tab: 'inside',
            label: 'Midnight Drive Header',
            insideSlotId: 'drive-header',
            insideCategory: 'hero_clips',
          })}
          className={`px-5 max-w-2xl scene-stage ${
            s6.inView ? 'is-entered' : ''
          }`}
        >
          <span className="font-type text-xs uppercase tracking-[0.18em] text-[#facc15]">
            <ScrambleTextReveal text={sectionCopy.driveBadge} durationMs={560} />
          </span>
          <SplitTextReveal
            as="h2"
            text={sectionCopy.driveTitle}
            staggerMs={26}
            className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none mt-1 text-balance"
          />
          <p className="font-hand font-bold text-2xl text-[#d4d4d4] mt-1">
            {sectionCopy.driveSubtitle}
          </p>
        </div>

        {/* Interactive 3D Midnight Highway Diorama */}
        <Suspense fallback={<div className="w-full h-[260px]" aria-hidden="true" />}>
          <BirthdayDrive3D
            engineOn={engineOn}
            onToggleEngine={handleToggleEngine}
          />
        </Suspense>

        {/* 2-Column Split: Dashcam Clip Polaroid + Glovebox Route Ticket */}
        <div
          className={`w-full max-w-4xl px-5 grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch scene-stage ${
            s6.inView ? 'is-entered' : ''
          }`}
        >
          {/* Left: Widescreen Dashcam Video Card */}
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Her Driving Video Clip',
              insideSlotId: 'clip-driving',
              insideCategory: 'hero_clips',
            })}
            className="polaroid-frame paper-card-strong card-3d-hover pt-4 px-4 pb-5 text-[#0a0a0a] flex flex-col justify-between text-left"
            style={{ transform: 'rotate(-1deg)' }}
          >
            <i className="paper-tape" />
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
                  Dashcam Reel · Night Ride
                </span>
                <span className="font-type text-[10px] uppercase tracking-wider text-[#525252] tabular-nums">
                  60 KM/H
                </span>
              </div>
              <div className="polaroid-window aspect-video bg-[#0a0a0a] text-white flex flex-col items-center justify-center relative overflow-hidden">
                <PhotoCorners size="sm" variant="gold" />
                {profileFinale.drivingVideoUrl ? (
                  <video
                    ref={drivingVideoRef}
                    src={profileFinale.drivingVideoUrl}
                    preload="metadata"
                    muted
                    playsInline
                    loop
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-4 text-center flex flex-col items-center gap-1.5">
                    <span className="text-3xl" aria-hidden="true">
                      🚘
                    </span>
                    <p className="font-type text-xs text-[#facc15] uppercase tracking-widest">
                      {drivingPlaying ? 'Engine humming · clip active' : 'Muted driving clip'}
                    </p>
                    <p className="font-type text-[10px] text-white/70">
                      [Placeholder: 10–15s driving video]
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleDrivingClip}
                  className="flex-1 bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 px-3 border-2 border-[#0a0a0a] cursor-pointer min-h-[44px]"
                >
                  {drivingPlaying ? '❚❚ Pause clip' : '▶ Play driving clip'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleEngine}
                  className="bg-[#0a0a0a] text-white font-type text-xs uppercase tracking-wider py-2.5 px-3 border-2 border-[#0a0a0a] cursor-pointer min-h-[44px]"
                >
                  {engineOn ? 'Engine: ON' : 'Engine: OFF'}
                </button>
              </div>
              <p className="font-hand font-bold text-2xl pt-2.5 text-[#0a0a0a] text-center">
                {profileFinale.drivingVideoCaption}
              </p>
              {profileFinale.drivingVideoTag && (
                <span className="block mx-auto mt-1 w-fit bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                  {profileFinale.drivingVideoTag}
                </span>
              )}
            </div>
          </div>

          {/* Right: Ruled Glovebox Route Log & Car Stereo Presets */}
          <div
            className="paper-card-strong card-3d-hover ruled-paper p-6 pl-9 text-[#0a0a0a] flex flex-col justify-between text-left relative"
            style={{ transform: 'rotate(1.2deg)' }}
          >
            <i className="paper-tape" />
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-6 w-[2px] bg-[#f2a1a1]"
            />
            <div>
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
                {sectionCopy.driveGloveboxTitle}
              </span>
              <h3 className="font-hand font-bold text-3xl leading-none mt-1">
                Car Stereo Presets
              </h3>
              <p className="font-type text-xs text-[#525252] mt-2 leading-relaxed">
                Tap a station on the dashboard to set the mood for the drive to the birthday table:
              </p>

              <div className="mt-4 space-y-2.5">
                {sectionCopy.stereoPresets.map((st, idx) => {
                  const chords = [
                    [261.63, 329.63, 392.0, 493.88],
                    [293.66, 369.99, 440.0, 554.37],
                    [349.23, 440.0, 523.25, 659.25],
                  ];
                  const active = activeRadioIdx === idx;
                  const stereoSlotId = st.id.startsWith('stereo-custom-')
                    ? st.id
                    : `stereo-${st.id}`;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      {...inspectAttrs({
                        tab: 'inside',
                        label: `Car Stereo: ${st.label}`,
                        insideSlotId: stereoSlotId,
                        insideCategory: 'hero_clips',
                      })}
                      onClick={() => {
                        soundEngine.playChord(chords[idx % chords.length]);
                        const nextIdx = active ? null : idx;
                        setActiveRadioIdx(nextIdx);
                        if (nextIdx !== null) {
                          recordHighlight('ch7', `Stereo tuned: ${st.label}`);
                        }
                      }}
                      className={`w-full text-left border-2 border-[#0a0a0a] px-3 py-2.5 cursor-pointer transition-colors min-h-[44px] ${
                        active
                          ? 'bg-[#facc15] text-[#0a0a0a]'
                          : 'bg-[#fffefa] hover:bg-[#fefce8] text-[#0a0a0a]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#dc2626]">
                          {st.code} · {st.label}
                        </span>
                        <span className="font-type text-[10px] uppercase">
                          {active ? '♪ Playing' : 'Tune →'}
                        </span>
                      </div>
                      {active && (
                        <p className="font-hand font-bold text-xl leading-tight mt-1">
                          {st.note}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="font-hand font-bold text-2xl text-[#991b1b] pt-4 mt-4 border-t border-dashed border-[#0a0a0a]/25">
              Headlights fade into candlelight ↓
            </p>
          </div>
        </div>
      </section>
      )}
        </ScrollConnectedScene>
      )}

      {siteSettings.showCakeAndCredits && (
        <ScrollConnectedScene
          sceneId="ch8"
          anchorId="film-scene-ch8"
          prevBg={prevBgForScene('ch8')}
          bridgeBg="#1a1816"
          stitchColor="#facc15"
          transitionStyle="iris"
        >
      <ChapterBridge
        chapter="Midnight · Candlelight"
        title="The Final Toast"
        cue="Light the candles"
        tone="charcoal"
        variant="candle-ribbon"
        chapterIndex={7}
        recipientName={profileFinale.name}
        ownerName={profileFinale.ownerName}
        storyLine={`Every song, every snapshot, every little exhibit in this café was leading up to this quiet candle for you, ${profileFinale.name}.`}
        whisper="Close your eyes for a second before you blow out the flames. You don't have to hurry — this table is all yours tonight."
        kept={Boolean(keptChapters['ch8'])}
        onToggleKeep={() => toggleKeptChapter('ch8')}
        keptChapters={keptChapters}
        highlights={highlights}
        finaleSummaryLine={
          keptCharmsCount > 0 || keptMomentsCount > 0
            ? `You gathered ${Math.max(keptCharmsCount, keptMomentsCount)} quiet ${Math.max(keptCharmsCount, keptMomentsCount) === 1 ? 'charm' : 'charms'} along the thread to carry into your wish`
            : undefined
        }
      />

      {/* SCREEN 9: THE CAKE (Triggers anim-confetti once on first arrival) */}
      <section
        ref={(el) => {
          s7.ref.current = el;
        }}
        className={`relative overflow-hidden min-h-[100svh] px-5 py-20 flex flex-col items-center justify-center gap-8 text-center transition-colors duration-700 ${
          candlesBlown ? 'bg-[#0a0a0a]' : 'bg-[#2a0d0d]'
        } text-white`}
      >
        {/* One-time anim-confetti burst when first reaching the final birthday surprise screen */}
        {revealConfettiPieces.length > 0 && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden z-20"
          >
            {revealConfettiPieces.map((p) => (
              <span
                key={p.id}
                style={
                  {
                    left: '50%',
                    top: '45%',
                    width: `${p.size}px`,
                    height: `${Math.round(p.size * 0.65)}px`,
                    backgroundColor: p.color,
                    '--cx': `${p.cx}px`,
                    '--cy': `${p.cy}px`,
                    '--cr': `${p.cr}deg`,
                  } as React.CSSProperties
                }
                className="anim-confetti absolute block border border-[#0a0a0a]/40"
              />
            ))}
          </div>
        )}

        <div
          {...inspectAttrs({
            tab: 'inside',
            label: 'Cake Finale Heading',
            insideSlotId: 'cake-finale-header',
            insideCategory: 'hero_clips',
          })}
          className={`scene-stage ${s7.inView ? 'is-entered' : ''}`}
        >
          <span className="font-type text-xs uppercase tracking-[0.18em] text-[#fef08a]">
            <ScrambleTextReveal text={sectionCopy.cakeKicker} durationMs={560} />
          </span>
          <SplitTextReveal
            as="h2"
            text={
              sectionCopy.cakeTitle.trim().endsWith(',')
                ? `${sectionCopy.cakeTitle} ${profileFinale.name}!`
                : sectionCopy.cakeTitle
            }
            staggerMs={24}
            className="font-hand font-bold text-[clamp(2.8rem,10vw,4.8rem)] leading-none text-[#facc15] mt-1"
          />
          <p className="font-hand font-bold text-2xl text-[#fef9c3]/90 mt-1">
            {sectionCopy.cakeCandlePrompt}
          </p>
        </div>

        {/* Balanced 2-Column Cake Altar & Wish / Keepsake Letter */}
        <div
          className={`w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center scene-stage ${
            s7.inView ? 'is-entered' : ''
          }`}
        >
          {/* Left: Candlelight Table & Cake Centerpiece */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center relative py-6 px-4 border-2 border-dashed border-[#facc15]/30 bg-black/25">
            <div className="flex items-center justify-between w-full px-2 mb-2 opacity-90">
              <SunflowerSvg className="w-10 h-10 -rotate-12" />
              <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#fef08a]">
                {candlesBlown ? 'Wish Sealed' : 'Candles Lit · Make a Wish'}
              </span>
              <RoseSvg className="w-10 h-10 rotate-12" />
            </div>

            <div className="relative my-2 flex flex-col items-center">
              <Suspense fallback={<div className="w-[240px] h-[240px]" aria-hidden="true" />}>
                <BirthdayCake3D
                  candlesLit={!candlesBlown}
                  onBlowCandles={handleBlowCandles}
                />
              </Suspense>

              {/* Floating Wish Slip */}
              {floatingWish && (
                <div className="anim-wish-float paper-card bg-[#fef9c3] text-[#0a0a0a] px-4 py-2 font-hand font-bold text-2xl absolute left-1/2 -translate-x-1/2 -top-4 whitespace-nowrap pointer-events-none">
                  “{floatingWish}”
                </div>
              )}
            </div>

            {wishText.trim() && (
              <p className="font-hand font-bold text-xl text-[#fde047] mt-2">
                Saved wish: “{wishText.trim()}”
              </p>
            )}
          </div>

          {/* Right: Interactive Wish Card OR Revealed Keepsake Birthday Letter */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center">
            {!showMessage ? (
              <div
                className="paper-card-strong ruled-paper w-full max-w-md p-6 pl-9 text-left text-[#0a0a0a] relative"
                style={{ transform: 'rotate(1deg)' }}
              >
                <i className="paper-tape" />
                <div className="absolute -top-5 -right-4 z-20">
                  <MoltenWaxSeal
                    text="LETTER"
                    subText="SEALED"
                    locked
                    size="md"
                    variant="crimson"
                    pouring
                    interactive
                    title="Sealed birthday letter — blow the candles to open"
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-6 w-[2px] bg-[#f2a1a1]"
                />
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#dc2626] pr-12 block">
                  Sealed Birthday Letter · Blow candles to unseal
                </span>
                <h3 className="font-hand font-bold text-3xl leading-none mt-1 pr-10">
                  {sectionCopy.cakeWinPrompt}
                </h3>

                {!candlesBlown ? (
                  <>
                    <form onSubmit={handleSendWish} className="mt-4 flex flex-col gap-2.5">
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={wishText}
                          onChange={(e) => setWishText(e.target.value)}
                          placeholder="Type a birthday wish..."
                          aria-label="Type a birthday wish"
                          className="flex-1 min-w-[180px] bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] px-3 py-2.5 font-hand font-bold text-xl focus-visible:outline-2 focus-visible:outline-[#dc2626]"
                        />
                        <button
                          type="submit"
                          className="bg-[#dc2626] text-white font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-3 border-2 border-[#0a0a0a] cursor-pointer min-h-[44px]"
                        >
                          Send wish ↑
                        </button>
                      </div>
                    </form>

                    <button
                      type="button"
                      onClick={handleBlowCandles}
                      className="mt-4 w-full bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-base px-6 py-3 border-2 border-[#0a0a0a] cursor-pointer min-h-[48px] shadow-[3px_4px_0_#0a0a0a] hover:bg-[#fde047]"
                    >
                      Blow the candles
                    </button>
                  </>
                ) : (
                  <p className="font-hand font-bold text-2xl text-[#991b1b] py-6 text-center">
                    Opening your birthday letter…
                  </p>
                )}
              </div>
            ) : (
              <div
                {...inspectAttrs({
                  tab: 'inside',
                  label: 'Final Birthday Letter & Profile',
                  insideSlotId: 'recipient-profile',
                  insideCategory: 'hero_clips',
                })}
                className="paper-card-strong ruled-paper w-full max-w-[29rem] px-6 pl-9 py-7 text-[#0a0a0a] text-left relative anim-treat-pop"
                style={{ transform: 'rotate(-0.8deg)' }}
              >
                <i className="paper-tape" />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-6 w-[2px] bg-[#f2a1a1]"
                />
                <span className="inline-block border-2 border-[#dc2626] text-[#dc2626] font-type font-bold text-[10px] px-2 py-0.5 uppercase tracking-[0.18em] mb-2">
                  Birthday Letter · Sealed
                </span>
                <p className="font-hand font-bold text-[2.4rem] leading-none text-[#0a0a0a]">
                  Happy birthday, {profileFinale.name}!
                </p>
                <div className="mt-4 space-y-2.5">
                  {profileFinale.finalMessage.map((line, i) => (
                    <p
                      key={i}
                      className="font-hand font-bold text-[1.6rem] leading-[1.15] text-[#262626]"
                    >
                      {line}
                    </p>
                  ))}
                </div>

                {siteSettings.includeCoffeeInvite && (
                  <div className="mt-5 pt-4 border-t border-dashed border-[#0a0a0a]/30">
                    <p className="font-hand font-bold text-[1.75rem] text-[#dc2626]">
                      {siteSettings.coffeeInviteLine}
                    </p>
                    {!coffeeAccepted ? (
                      <button
                        type="button"
                        onClick={handleAcceptCoffee}
                        className="mt-3 bg-[#facc15] text-[#0a0a0a] font-ui font-extrabold text-sm px-5 py-2.5 border-2 border-[#0a0a0a] cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a]"
                      >
                        Yes, let’s
                      </button>
                    ) : (
                      <span className="inline-block mt-2 border-2 border-[#dc2626] bg-[#fef08a] text-[#dc2626] font-type font-bold text-xs uppercase tracking-widest px-3 py-1 -rotate-2">
                        IT’S A PLAN ✓
                      </span>
                    )}
                    <p className="font-type text-[11px] uppercase tracking-[0.14em] text-[#525252] mt-3">
                      {siteSettings.noPressureLine}
                    </p>
                  </div>
                )}

                {onShareToStory && (
                  <div className="mt-4 pt-3 border-t border-dashed border-[#0a0a0a]/25">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        onShareToStory({
                          title: `Happy birthday, ${profileFinale.name}!`,
                          quote: profileFinale.finalMessage.join(' '),
                          sender: profileFinale.ownerName,
                          badge: 'BIRTHDAY LETTER',
                        });
                      }}
                      className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-wider px-4 py-2 cursor-pointer"
                    >
                      ↗ Share Letter to Story
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Thread of Keepsakes Summary Card leading into the Birthday Wish */}
        <div className="w-full relative z-10 mt-2">
          <ThreadOfKeepsakesCard
            keptChapters={keptChapters}
            highlights={highlights}
            candlesBlown={candlesBlown}
            recipientName={profileFinale.name}
            onJumpToScene={jumpToScene}
          />
        </div>
      </section>
        </ScrollConnectedScene>
      )}

      {/* SCREEN 10: CREDITS & POST-CREDITS (Cinema Playbill + Epilogue Letter & Postcard) */}
      {siteSettings.showCakeAndCredits && (
        <ScrollConnectedScene
          sceneId="credits"
          anchorId="film-scene-credits"
          prevBg={prevBgForScene('credits')}
          bridgeBg="#000000"
          stitchColor="#facc15"
        >
      <section
        ref={(el) => {
          s8.ref.current = el;
        }}
        className="min-h-[100svh] bg-[#000000] text-white px-5 py-20 flex flex-col items-center justify-center gap-10"
      >
        <div
          className={`w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch scene-stage ${
            s8.inView ? 'is-entered' : ''
          }`}
        >
          {/* Left: Cinema Playbill Credits Reel */}
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Closing Credits & Playbill',
              insideSlotId: 'credits-playbill',
              insideCategory: 'hero_clips',
            })}
            className="lg:col-span-6 border-2 border-[#facc15]/40 bg-[#0d0d0d] p-5 sm:p-6 flex flex-col justify-between text-center"
          >
            <div className="border-b border-white/15 pb-3 mb-3 flex items-center justify-between">
              <span className="font-type text-[11px] uppercase tracking-[0.18em] text-[#facc15]">
                Closing Credits · Playbill
              </span>
              <span className="font-type text-[11px] uppercase tracking-widest text-[#a3a3a3]">
                No. 27
              </span>
            </div>

            <div className="relative h-[46vh] min-h-[300px] w-full overflow-hidden border-y border-white/15">
              {s8.inView && (
                <div
                  key={creditsRunKey}
                  onAnimationEnd={() => setCreditsDone(true)}
                  className="anim-credits absolute left-0 right-0 top-full font-type text-sm uppercase tracking-[0.14em] leading-relaxed"
                >
                  <span className="block mb-5 text-[#d4d4d4]">
                    {sectionCopy.creditsRoleLine}
                  </span>
                  {sectionCopy.creditRows.map((row, idx) => (
                    <React.Fragment key={`${row.label}-${idx}`}>
                      <span>{row.label}</span>
                      <b className="block font-hand font-bold text-4xl normal-case tracking-normal text-[#facc15] mt-1 mb-7">
                        {row.value}
                      </b>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setCreditsDone(false);
                  setCreditsRunKey((k) => k + 1);
                }}
                className="bg-[#1c1c1c] text-[#facc15] border border-[#facc15]/50 font-type text-xs uppercase tracking-widest px-4 py-2 cursor-pointer min-h-[40px]"
              >
                ↺ Replay credits
              </button>
            </div>
          </div>

          {/* Right: Post-Credits Handwritten Note & Reply Postcard */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div
              {...inspectAttrs({
                tab: 'inside',
                label: 'Post-Credits Handwritten Note',
                insideSlotId: 'handwritten-note',
                insideCategory: 'hero_clips',
              })}
              className="paper-card-strong ruled-paper w-full p-6 pl-9 text-left text-[#0a0a0a] relative"
              style={{ transform: 'rotate(-1.2deg)' }}
            >
              <i className="paper-tape" />
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-6 w-[2px] bg-[#f2a1a1]"
              />
              <span className="font-type text-[11px] uppercase tracking-[0.14em] text-[#dc2626] font-bold">
                Post-credits · handwritten note
              </span>
              {profileFinale.handwrittenNoteUrl ? (
                <img
                  src={profileFinale.handwrittenNoteUrl}
                  alt="Handwritten birthday note"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="mt-3 w-full border border-[#0a0a0a]/20"
                />
              ) : (
                <p className="font-hand font-bold text-[2rem] leading-[1.15] mt-3 text-[#0a0a0a]">
                  {profileFinale.postCreditsText}
                </p>
              )}
              <p className="font-hand font-bold text-2xl text-[#dc2626] mt-3 text-right">
                — {profileFinale.ownerName}
              </p>
            </div>

            {/* Stampable Birthday Reply Postcard */}
            <div
              className="paper-card-strong bg-[#facc15] text-[#0a0a0a] w-full p-5 sm:p-6 text-left border-2 border-[#0a0a0a] transition-transform duration-300 hover:shadow-[6px_8px_0_rgba(250,204,21,0.45)]"
              style={{ transform: 'perspective(900px) rotateY(-2deg) rotate(0.8deg)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
                  Birthday Postcard · Reply
                </span>
                <span className="border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] uppercase tracking-wider bg-[#fffefa]">
                  Postage Paid
                </span>
              </div>
              <p className="font-hand font-bold text-2xl leading-tight">
                {sectionCopy.postcardHeading}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {sectionCopy.postcardReplyChips.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      handleSaveReply(preset);
                    }}
                    className="bg-[#fffefa] text-[#0a0a0a] border border-[#0a0a0a] font-hand font-bold text-lg px-3 py-1 cursor-pointer hover:bg-[#fefce8]"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => handleSaveReply(e.target.value)}
                placeholder="Write anything, or leave it blank..."
                aria-label="Optional reply note"
                className="mt-3 w-full bg-[#fffefa] border-2 border-[#0a0a0a] p-2.5 font-hand font-bold text-xl text-[#0a0a0a]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                <button
                  type="button"
                  onClick={handleCopyReply}
                  className="bg-[#0a0a0a] text-white font-ui font-bold text-xs uppercase tracking-wider px-4 py-2.5 border-0 cursor-pointer min-h-[44px]"
                >
                  {replyCopied ? 'Copied to clipboard ✓' : 'Copy reply to send'}
                </button>
                {onBackToRoad && (
                  <button
                    type="button"
                    onClick={onBackToRoad}
                    className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3.5 py-2.5 cursor-pointer min-h-[44px]"
                  >
                    ← Back to {countdownMode === '12-hour' ? '12-hour road' : '12-day road'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {(creditsDone || s8.inView) && (
          <p className="font-type text-[11px] uppercase tracking-[0.18em] text-[#737373]">
            Fin · Made with paper, patience, and coffee
          </p>
        )}
      </section>
        </ScrollConnectedScene>
      )}

      {/* Sleek Pull-Out Passbook Chapter Drawer (Side Bookmark) */}
      <PassbookChapterDrawer
        scenes={availableScenes}
        activeSceneId={activeSceneId}
        visitedScenes={visitedScenes}
        keptChapters={keptChapters}
        keptCharmsCount={keptCharmsCount}
        totalCharmsCount={THREAD_CHARMS.length}
        resumeSceneId={resumeSceneId}
        onSelectScene={jumpToScene}
        onOpenTableMap={() =>
          jumpToScene(
            availableScenes.some((s) => s.id === 'hero')
              ? 'hero'
              : availableScenes[0]?.id ?? 'hero'
          )
        }
      />
    </div>
  );
}
