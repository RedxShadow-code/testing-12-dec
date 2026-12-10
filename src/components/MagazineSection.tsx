import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveMagazineIssue,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  GradCapStickerSvg,
  LawyerWomanStickerSvg,
  PhotoCorners,
  RoseSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

type StickerKind =
  | 'sunflower'
  | 'rose'
  | 'star'
  | 'gavel'
  | 'owl'
  | 'cap'
  | 'counsel';

function BookSticker({ kind }: { kind?: StickerKind }) {
  switch (kind) {
    case 'counsel':
      return <LawyerWomanStickerSvg className="w-11 h-11" />;
    case 'sunflower':
      return <SunflowerSvg className="w-11 h-11" />;
    case 'rose':
      return <RoseSvg className="w-11 h-11" />;
    case 'star':
      return <APlusStarStickerSvg className="w-11 h-11" />;
    case 'gavel':
      return <GavelStickerSvg className="w-11 h-11" />;
    case 'owl':
      return <SchoolOwlMascotSvg className="w-11 h-11" />;
    case 'cap':
      return <GradCapStickerSvg className="w-11 h-11" />;
    default:
      return <SunflowerSvg className="w-11 h-11" />;
  }
}

interface MagazineBookPage {
  sticker?: StickerKind;
  tag: string;
  heading: string;
  imageUrl: string;
  caption: string;
  note: string;
}

function LeftPageSheet({
  spreadId,
  pageNo,
  page,
  issueTitle,
  allowInspect = true,
}: {
  spreadId: string;
  pageNo: string | number;
  page: MagazineBookPage;
  issueTitle: string;
  allowInspect?: boolean;
}) {
  const inspect = allowInspect
    ? inspectAttrs({
        tab: 'inside',
        label: `Open Book Page ${pageNo}`,
        insideSlotId: spreadId.startsWith('mag-book-custom-')
          ? spreadId
          : `mag-${spreadId}-left`,
        insideCategory: 'magazine',
      })
    : {};

  return (
    <div
      {...inspect}
      className="relative h-full p-5 sm:p-7 text-left flex flex-col justify-between gap-4 bg-[#fffefa] select-none"
      style={{
        backgroundImage:
          'linear-gradient(90deg, rgba(255,254,250,1) 0%, rgba(252,249,240,1) 88%, rgba(226,219,204,0.65) 100%)',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="font-type text-[11px] font-bold uppercase tracking-widest text-[#dc2626]">
            {page.tag}
          </span>
          <Sticker3DBadge baseRotateDeg={-6} className="p-1" floatAnim={false}>
            <BookSticker kind={page.sticker} />
          </Sticker3DBadge>
        </div>

        <div className="polaroid-frame paper-card pt-2.5 px-2.5 pb-4 bg-[#ffffff]">
          <i className="paper-tape" />
          <div className="polaroid-window aspect-[4/3] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
            <PhotoCorners size="sm" variant="crimson" />
            {page.imageUrl ? (
              <img
                src={page.imageUrl}
                alt={page.heading}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-4 text-center flex flex-col items-center">
                <SunflowerSvg className="w-14 h-14 mb-2" />
                <span className="font-type text-[11px] text-[#525252]">
                  {page.caption}
                </span>
              </div>
            )}
          </div>
          <p className="font-hand font-bold text-xl text-[#0a0a0a] pt-2 text-center">
            {page.caption}
          </p>
        </div>

        <h4 className="font-hand font-bold text-3xl text-[#0a0a0a] mt-4 leading-none">
          {page.heading}
        </h4>
        <p className="font-hand font-bold text-xl text-[#404040] mt-2 leading-snug">
          {page.note}
        </p>
      </div>

      <div className="font-type text-[11px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
        <span>{issueTitle}</span>
        <span>PAGE {pageNo}</span>
      </div>
    </div>
  );
}

function RightPageSheet({
  spreadId,
  pageNo,
  page,
  displayName,
  allowInspect = true,
}: {
  spreadId: string;
  pageNo: string | number;
  page: MagazineBookPage;
  displayName: string;
  allowInspect?: boolean;
}) {
  const inspect = allowInspect
    ? inspectAttrs({
        tab: 'inside',
        label: `Open Book Page ${pageNo}`,
        insideSlotId: spreadId.startsWith('mag-book-custom-')
          ? spreadId
          : `mag-${spreadId}-right`,
        insideCategory: 'magazine',
      })
    : {};

  return (
    <div
      {...inspect}
      className="relative h-full p-5 sm:p-7 text-left flex flex-col justify-between gap-4 bg-[#fefdf7] select-none"
      style={{
        backgroundImage:
          'linear-gradient(90deg, rgba(226,219,204,0.62) 0%, rgba(254,253,247,1) 12%, rgba(255,254,250,1) 100%)',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="font-type text-[11px] font-bold uppercase tracking-widest text-[#dc2626]">
            {page.tag}
          </span>
          <Sticker3DBadge baseRotateDeg={6} className="p-1" floatAnim={false}>
            <BookSticker kind={page.sticker} />
          </Sticker3DBadge>
        </div>

        <h4 className="font-hand font-bold text-3xl text-[#0a0a0a] leading-none">
          {page.heading}
        </h4>

        <div className="ruled-paper border-2 border-[#0a0a0a]/20 p-4 mt-3">
          <p className="font-hand font-bold text-[1.45rem] leading-[1.35] text-[#0a0a0a]">
            {page.note}
          </p>
        </div>

        <div className="polaroid-frame paper-card pt-2.5 px-2.5 pb-4 bg-[#ffffff] mt-4">
          <div className="polaroid-window aspect-[16/9] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
            <PhotoCorners size="sm" variant="crimson" />
            {page.imageUrl ? (
              <img
                src={page.imageUrl}
                alt={page.heading}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-3 text-center flex flex-col items-center">
                <RoseSvg className="w-11 h-11 mb-1" />
                <span className="font-type text-[11px] text-[#525252]">
                  {page.caption}
                </span>
              </div>
            )}
          </div>
          <p className="font-hand font-bold text-lg text-[#0a0a0a] pt-1.5 text-center">
            {page.caption}
          </p>
        </div>
      </div>

      <div className="font-type text-[11px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
        <span>PAGE {pageNo}</span>
        <span>FOR {displayName}</span>
      </div>
    </div>
  );
}

export function MagazineSection({
  insideMedia = {},
  name,
  ownerName,
  onHighlight,
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
  name?: string;
  ownerName?: string;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const issue = useMemo(() => resolveMagazineIssue(insideMedia), [insideMedia]);
  const displayName = name?.trim() || CONFIG.NAME;
  const displayOwner = ownerName?.trim() || CONFIG.OWNER_NAME;
  const bookSpreads = issue.bookSpreads;

  // Book starts CLOSED with a 3D hardcover that swings open smoothly on click
  const [isBookOpen, setIsBookOpen] = useState(false);
  const [isOpeningCover, setIsOpeningCover] = useState(false);
  const [coverTilt, setCoverTilt] = useState({ rx: 3, ry: -8 });
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [flipState, setFlipState] = useState<{
    fromIdx: number;
    toIdx: number;
    dir: 'next' | 'prev';
  } | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  const current = bookSpreads[spreadIdx] ?? bookSpreads[0];

  const handleOpenBook = () => {
    if (isOpeningCover || isBookOpen) return;
    soundEngine.playUnlockChime();
    onHighlight?.(`Unsealed Print Issue: ${issue.title}`);
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setIsBookOpen(true);
      return;
    }
    setIsOpeningCover(true);
    openTimerRef.current = window.setTimeout(() => {
      setIsOpeningCover(false);
      setIsBookOpen(true);
    }, 690);
  };

  const handleCloseBook = () => {
    soundEngine.playPaperTap();
    setFlipState(null);
    setIsBookOpen(false);
  };

  const turnPage = (nextIdx: number, explicitDir?: 'next' | 'prev') => {
    if (bookSpreads.length <= 1) return;
    const bounded =
      ((nextIdx % bookSpreads.length) + bookSpreads.length) % bookSpreads.length;
    if (bounded === spreadIdx || flipState) return;

    soundEngine.playPaperTap();
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setSpreadIdx(bounded);
      return;
    }

    const dir: 'next' | 'prev' =
      explicitDir ?? (bounded > spreadIdx ? 'next' : 'prev');
    setFlipState({ fromIdx: spreadIdx, toIdx: bounded, dir });
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    flipTimerRef.current = window.setTimeout(() => {
      setSpreadIdx(bounded);
      setFlipState(null);
    }, 730);
  };

  // Determine left/right base sheets depending on whether a 3D turn is mid-flight
  const baseLeftSpread = flipState
    ? flipState.dir === 'next'
      ? bookSpreads[flipState.fromIdx]
      : bookSpreads[flipState.toIdx]
    : current;
  const baseRightSpread = flipState
    ? flipState.dir === 'next'
      ? bookSpreads[flipState.toIdx]
      : bookSpreads[flipState.fromIdx]
    : current;

  const leafFrontSpread = flipState
    ? flipState.dir === 'next'
      ? bookSpreads[flipState.fromIdx]
      : bookSpreads[flipState.toIdx]
    : null;
  const leafBackSpread = flipState
    ? flipState.dir === 'next'
      ? bookSpreads[flipState.toIdx]
      : bookSpreads[flipState.fromIdx]
    : null;

  return (
    <section className="py-24 px-5 bg-[#fffefa] text-[#0a0a0a] border-y-4 border-[#0a0a0a] overflow-hidden">
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {!isBookOpen ? (
          /* CLOSED 3D HARDCOVER BOOK STAGE */
          <div className="flex flex-col items-center text-center gap-6 py-6">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Sticker3DBadge
                baseRotateDeg={-7}
                badgeText="Counsel Print"
                className="p-1.5"
              >
                <LawyerWomanStickerSvg className="w-11 h-11" />
              </Sticker3DBadge>
              <div className="text-center">
                <span className="font-type text-xs uppercase tracking-[0.18em] text-[#dc2626] font-bold">
                  {issue.issueNo} · 3D Hardcover Edition
                </span>
                <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.8rem)] leading-none text-[#0a0a0a]">
                  {issue.title}
                </h2>
              </div>
              <Sticker3DBadge
                baseRotateDeg={6}
                badgeText="Special Issue"
                className="p-1.5"
              >
                <APlusStarStickerSvg className="w-11 h-11" />
              </Sticker3DBadge>
            </div>

            <p className="font-hand font-bold text-2xl text-[#525252] max-w-md">
              {issue.subtitle}
            </p>

            {/* 3D Interactive Book Stage */}
            <div
              className="relative py-4 px-6"
              style={{ perspective: '1700px' }}
              onPointerMove={(e) => {
                if (isOpeningCover) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                setCoverTilt({
                  rx: 4 - ny * 14,
                  ry: -10 + nx * 18,
                });
              }}
              onPointerLeave={() => {
                if (!isOpeningCover) setCoverTilt({ rx: 3, ry: -8 });
              }}
            >
              {/* Soft desk shadow beneath 3D book */}
              <div
                aria-hidden="true"
                className="w-[290px] sm:w-[350px] h-[425px] relative mx-auto"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(${coverTilt.rx}deg) rotateY(${coverTilt.ry}deg)`,
                  transition: 'transform 0.25s ease-out',
                }}
              >
                {/* Inside Endpaper Revealed Beneath Swinging Cover */}
                <div
                  className="absolute inset-0 bg-[#fffefa] border-[3px] border-[#0a0a0a] p-6 flex flex-col items-center justify-center text-center shadow-[10px_14px_24px_rgba(0,0,0,0.28)]"
                  style={{
                    transform: 'translateZ(-16px)',
                    backgroundImage:
                      'repeating-linear-gradient(180deg, transparent 0 31px, #e5e7eb 31px 32px)',
                  }}
                >
                  <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#dc2626] font-bold mb-2">
                    EX LIBRIS · TABLE NO. 27
                  </span>
                  <div className="w-16 h-16 mb-2">
                    <LawyerWomanStickerSvg className="w-16 h-16" />
                  </div>
                  <p className="font-hand font-bold text-3xl text-[#0a0a0a] leading-none">
                    Opening {displayName}’s Issue…
                  </p>
                </div>

                {/* Right Stacked 3D Page Block Thickness */}
                <div
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 -right-4 w-5 bg-[#f5f0e1] border-y-2 border-r-2 border-[#0a0a0a]"
                  style={{
                    transform: 'rotateY(78deg) translateZ(-6px)',
                    transformOrigin: 'left center',
                    backgroundImage:
                      'repeating-linear-gradient(90deg, #fffefa 0 2px, #d6d3cb 2px 4px)',
                  }}
                />
                {/* Bottom Stacked Page Block Edge */}
                <div
                  aria-hidden="true"
                  className="absolute left-3 right-1 -bottom-3 h-4 bg-[#e7e4dc] border-x-2 border-b-2 border-[#0a0a0a]"
                  style={{
                    transform: 'rotateX(-76deg) translateZ(-6px)',
                    transformOrigin: 'top center',
                    backgroundImage:
                      'repeating-linear-gradient(180deg, #fffefa 0 2px, #cfcbc2 2px 4px)',
                  }}
                />
                {/* Hanging Crimson Silk Bookmark Ribbon */}
                <div
                  aria-hidden="true"
                  className="absolute -bottom-8 right-12 w-5 h-10 bg-[#dc2626] border-2 border-[#0a0a0a] shadow-md"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
                    transform: 'translateZ(-8px)',
                  }}
                />

                {/* 3D Front Hardcover Button (swings open around left spine!) */}
                <button
                  type="button"
                  onClick={handleOpenBook}
                  aria-label="Open 3D hardcover The Birthday Edition magazine book"
                  className={`group absolute inset-0 w-full h-full bg-[#7f1d1d] text-white border-[3px] border-[#0a0a0a] p-6 shadow-[10px_12px_0_#0a0a0a] flex flex-col justify-between text-left cursor-pointer ${
                    isOpeningCover ? 'book-3d-cover-opening' : ''
                  }`}
                  style={{
                    backfaceVisibility: 'hidden',
                    transformOrigin: 'left center',
                  }}
                >
                  {/* 3D Bound Leather Spine Ribbing */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-0 w-6 bg-[#450a0a] border-r-2 border-[#0a0a0a] flex flex-col justify-evenly items-center py-6"
                  >
                    <i className="block w-full h-0.5 bg-[#facc15]/60" />
                    <i className="block w-full h-0.5 bg-[#facc15]/60" />
                    <i className="block w-full h-0.5 bg-[#facc15]/60" />
                    <i className="block w-full h-0.5 bg-[#facc15]/60" />
                  </span>

                  {/* Foil Corner Brackets */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#facc15]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-[#facc15]"
                  />

                  <div className="pl-5 flex items-center justify-between">
                    <span className="font-type text-[10px] uppercase tracking-widest text-[#fde047]">
                      {issue.issueNo}
                    </span>
                    <span className="bg-[#facc15] text-[#0a0a0a] font-type text-[10px] font-bold px-2 py-0.5 border border-[#0a0a0a]">
                      3D HARDCOVER
                    </span>
                  </div>

                  <div className="pl-5 border-2 border-[#facc15] p-5 bg-[#991b1b]/75 flex flex-col items-center text-center gap-3 my-auto relative shadow-[inset_0_0_18px_rgba(0,0,0,0.3)]">
                    <div className="w-20 h-20 transition-transform duration-300 group-hover:scale-105">
                      <SunflowerSvg />
                    </div>
                    <h3 className="font-hand font-bold text-4xl leading-none text-[#fef9c3]">
                      {issue.title}
                    </h3>
                    <p className="font-type text-[10px] uppercase tracking-widest text-white/90">
                      3D Page-Turning Issue · {displayName}
                    </p>
                  </div>

                  <div className="pl-5 flex items-center justify-between gap-2">
                    <span className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 group-hover:bg-[#fde047] shadow-[2px_3px_0_#0a0a0a]">
                      Open 3D Book →
                    </span>
                    <MoltenWaxSeal
                      text="OPEN"
                      locked
                      size="sm"
                      variant="gold"
                      pouring
                    />
                  </div>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* OPENED 3D MAGAZINE & REAL PAGE-TURNING BOOK */
          <div className="anim-treat-pop">
            {/* Print Special Masthead */}
            <div
              {...inspectAttrs({
                tab: 'inside',
                label: 'Magazine Masthead & Title',
                insideSlotId: 'mag-meta',
                insideCategory: 'magazine',
              })}
              className="border-y-4 border-[#0a0a0a] py-4 mb-10 text-center relative"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-type text-[11px] uppercase tracking-[0.16em] text-[#525252] px-1 mb-2">
                <span>{issue.issueNo}</span>
                <span className="bg-[#dc2626] text-white px-2 py-0.5 font-bold">
                  SPECIAL PRINT · {displayName}
                </span>
                <button
                  type="button"
                  onClick={handleCloseBook}
                  className="bg-[#0a0a0a] text-white font-type text-[10px] uppercase tracking-wider px-2.5 py-1 border-0 cursor-pointer min-h-[34px]"
                >
                  Close 3D Book ✕
                </button>
              </div>
              <h2 className="font-hand font-bold text-[clamp(3.1rem,11vw,5.4rem)] leading-[0.9] text-[#0a0a0a]">
                {issue.title}
              </h2>
              <p className="font-type text-xs uppercase tracking-[0.14em] text-[#525252] mt-2">
                {issue.subtitle}
              </p>
            </div>

            {/* Cover Feature Special */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start mb-12">
              <div className="md:col-span-5">
                <div
                  {...inspectAttrs({
                    tab: 'inside',
                    label: 'Magazine Cover Portrait & Story',
                    insideSlotId: 'mag-cover',
                    insideCategory: 'magazine',
                  })}
                  className="polaroid-frame paper-card-strong card-3d-hover pt-3 px-3 pb-5"
                  style={{ transform: 'rotate(-1.2deg)' }}
                >
                  <i className="paper-tape" />
                  <div className="polaroid-window aspect-[4/5] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
                    <PhotoCorners size="md" variant="ink" />
                    {issue.coverImageUrl ? (
                      <img
                        src={issue.coverImageUrl}
                        alt={issue.coverCaption}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="p-6 text-center flex flex-col items-center">
                        <div className="w-20 h-20 mb-3">
                          <SunflowerSvg />
                        </div>
                        <span className="font-type text-xs uppercase tracking-wider text-[#525252]">
                          {issue.coverCaption}
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="font-hand font-bold text-2xl pt-3 text-center">
                    {issue.coverCaption}
                  </p>
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col gap-5 text-left">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-block bg-[#facc15] border-2 border-[#0a0a0a] font-type text-xs font-bold uppercase tracking-widest px-3 py-1">
                    Print Special · Cover Story
                  </span>
                  <Sticker3DBadge
                    baseRotateDeg={5}
                    badgeText="Editor's Desk"
                    className="p-1"
                  >
                    <LawyerWomanStickerSvg className="w-10 h-10" />
                  </Sticker3DBadge>
                </div>
                <p className="font-hand font-bold text-[2rem] leading-[1.15] text-[#0a0a0a]">
                  {issue.coverNote}
                </p>

                <blockquote className="border-l-[6px] border-[#dc2626] bg-[#fefce8] p-4 border-y border-r border-[#0a0a0a]/20 card-3d-hover">
                  <p className="font-hand font-bold text-2xl leading-snug text-[#991b1b]">
                    {issue.pullQuote}
                  </p>
                  <footer className="font-type text-[11px] uppercase tracking-widest text-[#525252] mt-2">
                    — {displayOwner}
                  </footer>
                </blockquote>
              </div>
            </div>

            {/* Horizontally Scrollable Contact Sheet */}
            <div className="mb-12 pt-6 border-t-2 border-dashed border-[#0a0a0a]/30">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="text-left">
                  <span className="font-type text-[11px] uppercase tracking-[0.16em] text-[#dc2626] font-bold">
                    Issue Contact Sheet · Scrollable Gallery
                  </span>
                  <h3 className="font-hand font-bold text-3xl leading-none text-[#0a0a0a] mt-0.5">
                    Every portrait in print
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      galleryRef.current?.scrollBy({ left: -260, behavior: 'smooth' });
                    }}
                    className="bg-[#fffefa] border-2 border-[#0a0a0a] font-type text-xs font-bold px-3 py-1.5 cursor-pointer min-h-[38px]"
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playPaperTap();
                      galleryRef.current?.scrollBy({ left: 260, behavior: 'smooth' });
                    }}
                    className="bg-[#facc15] border-2 border-[#0a0a0a] font-type text-xs font-bold px-3 py-1.5 cursor-pointer min-h-[38px]"
                  >
                    Next →
                  </button>
                </div>
              </div>

              <div
                ref={galleryRef}
                className="flex items-stretch gap-5 overflow-x-auto pb-4 px-1 bg-[#f5f3ed] border-2 border-[#0a0a0a] p-4"
              >
                {issue.spreads.map((sp, idx) => (
                  <article
                    key={sp.id}
                    {...inspectAttrs({
                      tab: 'inside',
                      label: `Magazine Print · ${sp.title}`,
                      insideSlotId: sp.id.startsWith('mag-sp-custom-')
                        ? sp.id
                        : `mag-sp-${sp.id}`,
                      insideCategory: 'magazine',
                    })}
                    className="polaroid-frame paper-card card-3d-hover shrink-0 w-[238px] sm:w-[264px] pt-3 px-3 pb-4 text-left flex flex-col gap-2"
                    style={{
                      transform: `rotate(${idx % 2 === 0 ? -1 : 1}deg)`,
                    }}
                  >
                    <i
                      className="paper-tape"
                      style={{ width: 54, marginLeft: -27 }}
                    />
                    <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                      {sp.tag}
                    </span>
                    <div className="polaroid-window aspect-[4/3] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
                      <PhotoCorners size="sm" variant="ink" />
                      {sp.imageUrl ? (
                        <img
                          src={sp.imageUrl}
                          alt={sp.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="p-3 text-center flex flex-col items-center">
                          <div className="w-12 h-12 mb-1">
                            {idx % 2 === 0 ? (
                              <RoseSvg className="w-12 h-12" />
                            ) : (
                              <SunflowerSvg />
                            )}
                          </div>
                          <span className="font-type text-[10px] text-[#525252]">
                            {sp.title}
                          </span>
                        </div>
                      )}
                    </div>
                    <h4 className="font-hand font-bold text-2xl leading-none text-[#0a0a0a] pt-1">
                      {sp.title}
                    </h4>
                    <p className="font-hand font-bold text-lg leading-snug text-[#404040]">
                      {sp.body}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            {/* 3D PERSPECTIVE TWO-PAGE BOOK READER WITH REAL PAGE TURNING */}
            <div className="pt-6 border-t-2 border-dashed border-[#0a0a0a]/30">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="text-left">
                  <span className="font-type text-[11px] uppercase tracking-[0.16em] text-[#dc2626] font-bold">
                    3D Open Book · Click Page Corners or Controls to Turn
                  </span>
                  <h3 className="font-hand font-bold text-4xl leading-none text-[#0a0a0a] mt-0.5">
                    Pages {current.leftPageNo} &amp; {current.rightPageNo}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {bookSpreads.map((sp, idx) => (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={!!flipState}
                      onClick={() => turnPage(idx)}
                      className={`font-type text-xs uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px] transition-transform ${
                        idx === spreadIdx
                          ? 'bg-[#facc15] text-[#0a0a0a] font-bold -translate-y-0.5 shadow-[2px_3px_0_#0a0a0a]'
                          : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
                      }`}
                    >
                      pp. {sp.leftPageNo}–{sp.rightPageNo}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D Open Hardcover Book Stage */}
              <div className="relative pb-6" style={{ perspective: '2200px' }}>
                {/* Hanging Silk Bookmark Ribbon */}
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute -bottom-1 left-[52%] w-5 h-10 bg-[#dc2626] border-2 border-[#0a0a0a] z-30 shadow-md pointer-events-none"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
                  }}
                />

                {/* Outer Crimson Hardcover Case */}
                <div className="relative bg-[#7f1d1d] p-2.5 sm:p-4 md:px-6 md:py-5 border-[3px] border-[#0a0a0a] shadow-[8px_12px_0_rgba(0,0,0,0.34),0_20px_36px_rgba(0,0,0,0.28)]">
                  {/* Left & Right Stacked Paper Page Edges (3D page thickness depth) */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-4 bottom-4 left-2 w-4 border-y-2 border-l-2 border-[#0a0a0a]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #e7e4dc 0 2px, #fffefa 2px 4px)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-4 bottom-4 right-2 w-4 border-y-2 border-r-2 border-[#0a0a0a]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #fffefa 0 2px, #e7e4dc 2px 4px)',
                    }}
                  />

                  {/* Desktop 3D Two-Page Open Spread (with physical 3D leaf turning) */}
                  <div
                    className="hidden md:grid md:grid-cols-2 bg-[#fffefa] border-2 border-[#0a0a0a] relative min-h-[560px]"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {/* Center Spine Gutter Shadow & Stitched Thread */}
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-8 pointer-events-none z-20"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.16) 44%, rgba(0,0,0,0.34) 50%, rgba(0,0,0,0.16) 56%, rgba(0,0,0,0) 100%)',
                      }}
                    />

                    {/* Static Base Left Page */}
                    <div className="relative border-r border-dashed border-[#0a0a0a]/20 overflow-hidden">
                      <LeftPageSheet
                        spreadId={baseLeftSpread.id}
                        pageNo={baseLeftSpread.leftPageNo}
                        page={baseLeftSpread.left}
                        issueTitle={issue.title}
                      />
                      {/* Curled corner button to turn back */}
                      {!flipState && bookSpreads.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            turnPage(
                              (spreadIdx - 1 + bookSpreads.length) % bookSpreads.length,
                              'prev'
                            )
                          }
                          aria-label="Turn to previous spread"
                          title="Click corner to flip page back"
                          className="group absolute bottom-0 left-0 z-20 w-14 h-14 cursor-pointer border-0 bg-transparent p-0"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0 left-0 w-0 h-0 border-b-[42px] border-r-[42px] border-b-[#facc15] border-r-transparent transition-all duration-200 group-hover:border-b-[52px] group-hover:border-r-[52px]"
                          />
                          <span className="absolute bottom-1.5 left-1.5 font-type text-[11px] font-bold text-[#0a0a0a]">
                            ←
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Static Base Right Page */}
                    <div className="relative overflow-hidden">
                      <RightPageSheet
                        spreadId={baseRightSpread.id}
                        pageNo={baseRightSpread.rightPageNo}
                        page={baseRightSpread.right}
                        displayName={displayName}
                      />
                      {/* Curled corner button to flip forward */}
                      {!flipState && bookSpreads.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            turnPage((spreadIdx + 1) % bookSpreads.length, 'next')
                          }
                          aria-label="Turn to next spread"
                          title="Click corner to turn page"
                          className="group absolute bottom-0 right-0 z-20 w-14 h-14 cursor-pointer border-0 bg-transparent p-0"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0 right-0 w-0 h-0 border-b-[42px] border-l-[42px] border-b-[#facc15] border-l-transparent transition-all duration-200 group-hover:border-b-[52px] group-hover:border-l-[52px]"
                          />
                          <span className="absolute bottom-1.5 right-1.5 font-type text-[11px] font-bold text-[#0a0a0a]">
                            →
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Sweeping Page-Curl Cast Shadow Overlay During Flip */}
                    {flipState && (
                      <div
                        aria-hidden="true"
                        className="book-page-curl-shadow absolute inset-0 pointer-events-none z-20 bg-gradient-to-r from-black/25 via-transparent to-black/25"
                      />
                    )}

                    {/* 3D Animated Turning Leaf (Front + Back Pages rotating around central spine) */}
                    {flipState && leafFrontSpread && leafBackSpread && (
                      <div
                        className={`absolute top-0 bottom-0 left-1/2 w-1/2 z-30 pointer-events-none ${
                          flipState.dir === 'next'
                            ? 'book-leaf-flip-next'
                            : 'book-leaf-flip-prev'
                        }`}
                        style={{
                          transformOrigin: 'left center',
                          transformStyle: 'preserve-3d',
                        }}
                      >
                        {/* Front face of turning leaf (visible when on right side, 0deg) */}
                        <div
                          className="absolute inset-0 border-l border-[#0a0a0a]/25 shadow-[-8px_4px_22px_rgba(0,0,0,0.28)] overflow-hidden"
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(0deg)',
                          }}
                        >
                          <RightPageSheet
                            spreadId={leafFrontSpread.id}
                            pageNo={leafFrontSpread.rightPageNo}
                            page={leafFrontSpread.right}
                            displayName={displayName}
                            allowInspect={false}
                          />
                        </div>

                        {/* Back face of turning leaf (visible when flipped to left side, -180deg) */}
                        <div
                          className="absolute inset-0 border-r border-[#0a0a0a]/25 shadow-[8px_4px_22px_rgba(0,0,0,0.28)] overflow-hidden"
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                          }}
                        >
                          <LeftPageSheet
                            spreadId={leafBackSpread.id}
                            pageNo={leafBackSpread.leftPageNo}
                            page={leafBackSpread.left}
                            issueTitle={issue.title}
                            allowInspect={false}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mobile Compact 3D Flipping Pages (< md) */}
                  <div
                    key={`mobile-${current.id}`}
                    className="md:hidden grid grid-cols-1 bg-[#fffefa] border-2 border-[#0a0a0a] anim-treat-pop"
                  >
                    <div className="border-b-2 border-dashed border-[#0a0a0a]/25">
                      <LeftPageSheet
                        spreadId={current.id}
                        pageNo={current.leftPageNo}
                        page={current.left}
                        issueTitle={issue.title}
                      />
                    </div>
                    <div>
                      <RightPageSheet
                        spreadId={current.id}
                        pageNo={current.rightPageNo}
                        page={current.right}
                        displayName={displayName}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 mt-3">
                <button
                  type="button"
                  disabled={!!flipState}
                  onClick={() =>
                    turnPage(
                      (spreadIdx - 1 + bookSpreads.length) % bookSpreads.length,
                      'prev'
                    )
                  }
                  className="paper-card bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] disabled:opacity-50"
                >
                  ← Previous page
                </button>
                <span className="font-type text-xs uppercase tracking-widest text-[#525252]">
                  {flipState
                    ? 'Turning page…'
                    : `Spread ${spreadIdx + 1} of ${bookSpreads.length}`}
                </span>
                <button
                  type="button"
                  disabled={!!flipState}
                  onClick={() =>
                    turnPage((spreadIdx + 1) % bookSpreads.length, 'next')
                  }
                  className="paper-card bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
                >
                  Turn page →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
