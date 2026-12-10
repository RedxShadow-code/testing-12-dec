import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveFirReport,
  resolveLawyerBooks,
  resolveMainSectionCopy,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { MoltenWaxSeal } from './MoltenWaxSeal';

const LawyerGavelScales3D = lazy(() =>
  import('./LawyerGavelScales3D').then((m) => ({
    default: m.LawyerGavelScales3D,
  }))
);
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  GradCapStickerSvg,
  LawyerWomanStickerSvg,
  RoseSvg,
  RubberStampSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

export function LawyerLibrarySection({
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
  const books = useMemo(() => resolveLawyerBooks(insideMedia), [insideMedia]);
  const displayName = name?.trim() || CONFIG.NAME;
  const displayOwner = ownerName?.trim() || CONFIG.OWNER_NAME;
  const fir = useMemo(() => resolveFirReport(insideMedia), [insideMedia]);
  const sectionCopy = useMemo(
    () => resolveMainSectionCopy(insideMedia),
    [insideMedia]
  );
  const [activeBookId, setActiveBookId] = useState(books[0]?.id ?? '');
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const [isOpeningCover, setIsOpeningCover] = useState(false);
  const [volumeSwapKey, setVolumeSwapKey] = useState(0);
  const [coverTilt, setCoverTilt] = useState({ rx: 3, ry: -8 });
  const openTimerRef = useRef<number | null>(null);
  const [bailStamped, setBailStamped] = useState(false);
  const [stampingAnim, setStampingAnim] = useState(false);
  const [mascotToast, setMascotToast] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  const activeBook = books.find((b) => b.id === activeBookId) ?? books[0];

  const triggerOpenBook = (bookOverride?: (typeof books)[number]) => {
    if (isOpeningCover || isVolumeOpen) return;
    const chosen = bookOverride ?? activeBook;
    if (chosen) {
      onHighlight?.(`Read ${chosen.volume}: ${chosen.title}`);
    }
    soundEngine.playUnlockChime();
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setIsVolumeOpen(true);
      setVolumeSwapKey((k) => k + 1);
      return;
    }
    setIsOpeningCover(true);
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(() => {
      setIsOpeningCover(false);
      setIsVolumeOpen(true);
      setVolumeSwapKey((k) => k + 1);
    }, 680);
  };

  const handleCloseVolume = () => {
    soundEngine.playPaperTap();
    setIsVolumeOpen(false);
  };

  const handleSelectBook = (id: string) => {
    if (isOpeningCover) return;
    setActiveBookId(id);
    const chosen = books.find((b) => b.id === id);
    if (!isVolumeOpen) {
      triggerOpenBook(chosen);
      return;
    }
    if (chosen) {
      onHighlight?.(`Read ${chosen.volume}: ${chosen.title}`);
    }
    soundEngine.playPaperTap();
    setVolumeSwapKey((k) => k + 1);
  };

  const handleStampFir = () => {
    soundEngine.playUnlockChime();
    setStampingAnim(true);
    onHighlight?.('Granted Birthday Bail on F.I.R. Docket');
    window.setTimeout(() => {
      setBailStamped(true);
    }, 320);
    window.setTimeout(() => {
      setStampingAnim(false);
    }, 1050);
  };

  const triggerStickerNote = (msg: string) => {
    soundEngine.playPaperTap();
    setMascotToast(msg);
  };

  return (
    <section
      className="relative py-24 px-5 overflow-hidden"
      style={{ background: 'var(--desk)' }}
    >
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto flex flex-col gap-12 scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {/* Section Heading + Scales of Justice + Mascot Stickers */}
        <div
          {...inspectAttrs({
            tab: 'inside',
            label: 'Counsel Chambers Heading & Mascot',
            insideSlotId: 'chambers-header',
            insideCategory: 'chambers',
          })}
          className="text-center flex flex-col items-center gap-3"
        >
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Sticker3DBadge
              baseRotateDeg={-6}
              badgeText="Counsel"
              onClick={() => triggerStickerNote(sectionCopy.chambersMascotToast)}
              label="3D Lawyer Woman mascot sticker"
              className="p-1.5"
            >
              <LawyerWomanStickerSvg className="w-12 h-12" />
            </Sticker3DBadge>
            {entered ? (
              <Suspense fallback={<div className="w-[150px] h-[140px]" aria-hidden="true" />}>
                <LawyerGavelScales3D
                  onGavelStrike={() =>
                    setMascotToast('Order in the birthday court — all wishes granted!')
                  }
                />
              </Suspense>
            ) : (
              <div className="w-[150px] h-[140px]" aria-hidden="true" />
            )}
            <Sticker3DBadge
              baseRotateDeg={6}
              badgeText="A+ Counsel"
              onClick={() =>
                triggerStickerNote('Counsel Sticker: A+ in winning every argument.')
              }
              label="3D A+ gold star school sticker"
              className="p-1.5"
            >
              <APlusStarStickerSvg className="w-11 h-11" />
            </Sticker3DBadge>
            <Sticker3DBadge
              baseRotateDeg={-4}
              onClick={() =>
                triggerStickerNote('Wise Owl Verdict: Keep shining in every courtroom!')
              }
              label="3D School owl mascot sticker"
              className="p-1.5 hidden sm:inline-flex"
            >
              <SchoolOwlMascotSvg className="w-10 h-10" />
            </Sticker3DBadge>
          </div>

          <span className="font-type text-xs uppercase tracking-[0.16em] text-[#737373] dark:text-[#d4d4d4]">
            {sectionCopy.chambersEyebrow}
          </span>
          <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa]">
            {sectionCopy.chambersTitle}
          </h2>
          <p className="font-hand font-bold text-2xl text-[#991b1b] dark:text-[#fde047]">
            {sectionCopy.chambersSubtitle}
          </p>

          <div className="paper-card bg-[#fef9c3] border-2 border-[#0a0a0a] px-4 py-1.5 font-hand font-bold text-xl text-[#0a0a0a] anim-treat-pop">
            {mascotToast ?? sectionCopy.chambersMascotToast}
          </div>
        </div>

        {/* PART A: THE BOOKSHELF */}
        <div className="w-full">
          {/* Upright Books on Shelf */}
          <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-4 px-2 pb-0">
            {books.map((book) => {
              const isOpen = book.id === activeBook.id;
              const bookSlotId = book.id.startsWith('book-custom-')
                ? book.id
                : `chambers-msg-${book.id}`;
              return (
                <button
                  key={book.id}
                  type="button"
                  {...inspectAttrs({
                    tab: 'inside',
                    label: `Book Dossier · ${book.spineTitle}`,
                    insideSlotId: bookSlotId,
                    insideCategory: 'chambers',
                  })}
                  onClick={() => handleSelectBook(book.id)}
                  aria-pressed={isOpen}
                  style={{
                    backgroundColor: book.coverBg,
                    transform: isOpen ? 'translateY(-14px)' : 'translateY(0)',
                  }}
                  className={`relative w-[68px] sm:w-[86px] h-[195px] sm:h-[225px] border-[3px] border-[#0a0a0a] text-white flex flex-col items-center justify-between py-3 px-1.5 cursor-pointer transition-transform duration-200 shadow-[4px_4px_0_rgba(0,0,0,0.35)] ${
                    isOpen ? 'ring-4 ring-[#facc15]' : 'hover:-translate-y-2'
                  }`}
                >
                  {/* Top gold spine band */}
                  <span
                    className="w-full py-0.5 text-center font-type text-[10px] font-bold tracking-wider border-y border-black/40"
                    style={{
                      backgroundColor: book.accentColor,
                      color: '#0a0a0a',
                    }}
                  >
                    {book.volume}
                  </span>

                  {/* Vertical Spine Title */}
                  <span
                    className="font-type font-bold text-[11px] sm:text-xs tracking-[0.16em] uppercase whitespace-nowrap"
                    style={{
                      writingMode: 'vertical-rl',
                      transform: 'rotate(180deg)',
                    }}
                  >
                    {book.spineTitle}
                  </span>

                  {/* Bottom badge */}
                  <span className="font-type text-[9px] uppercase tracking-widest text-[#fef08a]">
                    {isOpen
                      ? isVolumeOpen
                        ? 'OPEN'
                        : 'READY'
                      : 'OPEN'}
                  </span>
                </button>
              );
            })}

            {/* Decorative 3D shelf bookend stickers */}
            <div className="hidden md:flex flex-col items-center gap-3 ml-2 pb-2">
              <Sticker3DBadge
                baseRotateDeg={4}
                onClick={() =>
                  triggerStickerNote('Graduation Cap: Future Advocate in the making!')
                }
                label="3D Graduation cap school sticker"
                className="p-1.5"
              >
                <GradCapStickerSvg className="w-10 h-10" />
              </Sticker3DBadge>
              <Sticker3DBadge
                baseRotateDeg={-6}
                onClick={() =>
                  triggerStickerNote('Objection overruled — you are stuck with this birthday wish!')
                }
                label="3D Gavel sticker"
                className="p-1.5"
              >
                <GavelStickerSvg className="w-10 h-10" />
              </Sticker3DBadge>
            </div>
          </div>

          {/* Heavy Bookshelf Ledge */}
          <div className="h-5 w-full bg-[#0a0a0a] border-t-4 border-[#dc2626] shadow-[0_6px_0_rgba(0,0,0,0.22)]" />

          {!isVolumeOpen ? (
            /* CLOSED 3D HARDCOVER LAW VOLUME STAGE (opens on click or shelf selection) */
            <div className="mt-8 flex flex-col items-center text-center gap-4">
              <span className="font-type text-[11px] uppercase tracking-[0.18em] text-[#737373] dark:text-[#d4d4d4]">
                Tap a volume on the shelf or press the hardcover below to unseal
              </span>

              <div
                className="relative py-3 px-6"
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
                <div
                  className="w-[275px] sm:w-[330px] h-[385px] relative mx-auto"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${coverTilt.rx}deg) rotateY(${coverTilt.ry}deg)`,
                    transition: 'transform 0.25s ease-out',
                  }}
                >
                  {/* Inside Parchment Endpaper Revealed as the Cover Swings Open */}
                  <div
                    className="absolute inset-0 bg-[#fffefa] border-[3px] border-[#0a0a0a] p-6 flex flex-col items-center justify-center text-center shadow-[10px_14px_24px_rgba(0,0,0,0.28)]"
                    style={{
                      transform: 'translateZ(-16px)',
                      backgroundImage:
                        'repeating-linear-gradient(180deg, transparent 0 31px, #e5e7eb 31px 32px)',
                    }}
                  >
                    <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#dc2626] font-bold mb-2">
                      {activeBook.volume} · {activeBook.exhibitCode}
                    </span>
                    <div className="w-14 h-14 mb-2">
                      <LawyerWomanStickerSvg className="w-14 h-14" />
                    </div>
                    <p className="font-hand font-bold text-3xl text-[#0a0a0a] leading-none">
                      Unsealing {activeBook.title}…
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
                  {/* Hanging Bookmark Ribbon */}
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-7 right-10 w-5 h-9 bg-[#facc15] border-2 border-[#0a0a0a] shadow-md"
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
                      transform: 'translateZ(-8px)',
                    }}
                  />

                  {/* Closed Front 3D Hardcover Button */}
                  <button
                    type="button"
                    onClick={() => triggerOpenBook()}
                    aria-label={`Open ${activeBook.volume} ${activeBook.title}`}
                    className={`group absolute inset-0 w-full h-full text-white border-[3px] border-[#0a0a0a] p-6 shadow-[10px_12px_0_#0a0a0a] flex flex-col justify-between text-left cursor-pointer ${
                      isOpeningCover ? 'book-3d-cover-opening' : ''
                    }`}
                    style={{
                      backgroundColor: activeBook.coverBg,
                      backfaceVisibility: 'hidden',
                      transformOrigin: 'left center',
                    }}
                  >
                    {/* Bound Leather Spine Ribbing */}
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-0 w-6 bg-[#0a0a0a]/45 border-r-2 border-[#0a0a0a] flex flex-col justify-evenly items-center py-6"
                    >
                      <i className="block w-full h-0.5 bg-[#facc15]/65" />
                      <i className="block w-full h-0.5 bg-[#facc15]/65" />
                      <i className="block w-full h-0.5 bg-[#facc15]/65" />
                      <i className="block w-full h-0.5 bg-[#facc15]/65" />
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

                    <div className="pl-5 flex items-center justify-between gap-2">
                      <span
                        className="font-type text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 border border-[#0a0a0a]"
                        style={{
                          backgroundColor: activeBook.accentColor,
                          color: '#0a0a0a',
                        }}
                      >
                        {activeBook.volume}
                      </span>
                      <span className="font-type text-[9.5px] uppercase tracking-widest text-[#fef08a]">
                        {activeBook.exhibitCode}
                      </span>
                    </div>

                    <div className="pl-5 border-2 border-[#facc15]/85 p-4 bg-black/25 flex flex-col items-center text-center gap-2 my-auto shadow-[inset_0_0_16px_rgba(0,0,0,0.3)]">
                      <span className="font-type text-[9.5px] uppercase tracking-[0.2em] text-[#fef08a]">
                        {activeBook.category}
                      </span>
                      <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#fffefa]">
                        {activeBook.title}
                      </h3>
                      <p className="font-type text-[10px] uppercase tracking-widest text-white/80">
                        Counsel: {displayName}
                      </p>
                    </div>

                    <div className="pl-5 flex items-center justify-between gap-2">
                      <span className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2 group-hover:bg-[#fde047] shadow-[2px_3px_0_#0a0a0a]">
                        Open Volume →
                      </span>
                      <MoltenWaxSeal
                        text={activeBook.volume}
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
            /* OPENED BOOK VOLUME DOSSIER (Left Page = Pasted Photos | Right Page = Written Message) */
            <div
              key={`${activeBook.id}-${volumeSwapKey}`}
              className="mt-6 border-[3px] border-[#0a0a0a] p-2.5 sm:p-4 shadow-[5px_6px_0_rgba(0,0,0,0.34)] anim-volume-swap"
              style={{ backgroundColor: activeBook.coverBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 px-1 text-white">
                <span className="font-type text-[10.5px] uppercase tracking-[0.16em] text-[#fef08a]">
                  📖 Open Dossier · {activeBook.volume} · {activeBook.spineTitle}
                </span>
                <button
                  type="button"
                  onClick={handleCloseVolume}
                  className="bg-[#fffefa] hover:bg-[#fef08a] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-wider px-3 py-1 cursor-pointer"
                >
                  ✕ Close Volume
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 bg-[#fffefa] border-2 border-[#0a0a0a] text-[#0a0a0a] relative">
                {/* Spine crease */}
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-4 pointer-events-none z-10"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.24) 50%, rgba(0,0,0,0.12) 100%)',
                  }}
                />

                {/* Left Page: Pasted Photos */}
                <div className="p-5 sm:p-6 border-b-2 md:border-b-0 md:border-r-2 border-dashed border-[#0a0a0a]/25 flex flex-col gap-4 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-[#facc15] border border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-widest px-2 py-0.5">
                      {activeBook.volume} · {activeBook.category}
                    </span>
                    <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                      {activeBook.exhibitCode}
                    </span>
                  </div>

                <div className="grid grid-cols-2 gap-4 mt-1">
                  {activeBook.photos.map((ph, idx) => {
                    const photoSlotId = activeBook.id.startsWith('book-custom-')
                      ? activeBook.id
                      : `chambers-${activeBook.id}-${idx}`;
                    return (
                    <div
                      key={`${activeBook.id}-ph-${idx}`}
                      {...inspectAttrs({
                        tab: 'inside',
                        label: `Chambers Photo · ${ph.label}`,
                        insideSlotId: photoSlotId,
                        insideCategory: 'chambers',
                      })}
                      className="paper-card card-3d-hover p-2 bg-[#ffffff] border-2 border-[#0a0a0a] relative"
                      style={{
                        transform: `rotate(${idx % 2 === 0 ? -2 : 2.2}deg)`,
                      }}
                    >
                      <i
                        className="paper-tape"
                        style={{ width: 48, marginLeft: -24 }}
                      />
                      <div className="aspect-square bg-[#e4e2dd] border border-[#0a0a0a]/30 flex flex-col items-center justify-center p-2 overflow-hidden">
                        {ph.imageUrl ? (
                          <img
                            src={ph.imageUrl}
                            alt={ph.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <div className="w-11 h-11 mb-1">
                              {idx === 0 ? (
                                <SunflowerSvg />
                              ) : (
                                <RoseSvg className="w-11 h-11" />
                              )}
                            </div>
                            <span className="font-type text-[9px] text-[#525252] text-center leading-tight">
                              {ph.caption}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="font-hand font-bold text-lg text-[#0a0a0a] pt-1 text-center leading-none">
                        {ph.label}
                      </p>
                      {ph.tag && (
                        <span className="mt-1 inline-block bg-[#fef08a] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[8.5px] font-bold uppercase tracking-wider text-[#0a0a0a]">
                          {ph.tag}
                        </span>
                      )}
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Page: Written Note / Message */}
              <div
                {...inspectAttrs({
                  tab: 'inside',
                  label: `Chambers Note · ${activeBook.title}`,
                  insideSlotId: activeBook.id.startsWith('book-custom-')
                    ? activeBook.id
                    : `chambers-msg-${activeBook.id}`,
                  insideCategory: 'chambers',
                })}
                className="p-5 sm:p-6 flex flex-col justify-between gap-4 text-left bg-[#fefdf7]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-type text-[11px] uppercase tracking-widest text-[#525252]">
                      Filed inside {activeBook.spineTitle}
                    </span>
                    <span className="border-2 border-[#dc2626] text-[#dc2626] font-type text-[10px] font-bold uppercase px-1.5 py-0.5 tracking-widest -rotate-3">
                      ON RECORD
                    </span>
                  </div>

                  <h3 className="font-hand font-bold text-4xl leading-none text-[#0a0a0a]">
                    {activeBook.title}
                  </h3>

                  <div className="ruled-paper border-2 border-[#0a0a0a]/20 p-4 mt-4">
                    <p className="font-hand font-bold text-[1.5rem] leading-[1.32] text-[#0a0a0a]">
                      {activeBook.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#0a0a0a]/15 font-type text-[11px] uppercase tracking-widest text-[#737373]">
                  <span>Counsel: {displayName}</span>
                  <span>Note by {displayOwner}</span>
                </div>
              </div>
              </div>
            </div>
          )}
        </div>

        {/* PART B: PLAYFUL F.I.R. (FIRST INFORMATION REPORT) */}
        <div className="max-w-2xl w-full mx-auto relative">
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Counsel F.I.R. Docket & Bail',
              insideSlotId: 'fir-header',
              insideCategory: 'legal_fir',
            })}
            className="paper-card-strong ruled-paper border-[3px] border-[#0a0a0a] p-6 sm:p-8 text-left text-[#0a0a0a] relative"
            style={{ transform: 'rotate(-0.5deg)' }}
          >
            <i className="paper-tape" />

            {/* Top Official Header */}
            <div className="border-b-[3px] border-[#0a0a0a] pb-3 mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="bg-[#dc2626] text-white font-type text-[11px] font-bold uppercase tracking-[0.18em] px-2 py-0.5">
                  FIRST INFORMATION REPORT
                </span>
                <h3 className="font-hand font-bold text-4xl leading-none mt-1.5 text-[#0a0a0a]">
                  {fir.firNo}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <GavelStickerSvg className="w-11 h-11" />
                <div className="text-right font-type text-[10px] uppercase tracking-wider text-[#525252]">
                  <div>{fir.station}</div>
                  <div className="font-bold text-[#0a0a0a]">{fir.dateFiled}</div>
                </div>
              </div>
            </div>

            {/* Parties */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fefce8] border-2 border-[#0a0a0a] p-3 mb-4 font-type text-xs">
              <div>
                <span className="text-[#737373] uppercase block text-[10px]">
                  Accused (Birthday Star)
                </span>
                <strong className="text-sm text-[#0a0a0a]">{displayName}</strong>
              </div>
              <div>
                <span className="text-[#737373] uppercase block text-[10px]">
                  Complainant
                </span>
                <strong className="text-sm text-[#0a0a0a]">{fir.complainant}</strong>
              </div>
            </div>

            {/* Sections / Charges */}
            <div className="space-y-3 mb-5">
              <span className="font-type text-[11px] font-bold uppercase tracking-[0.15em] text-[#dc2626] block">
                Sections &amp; Offences Reported:
              </span>
              {fir.charges.map((ch, idx) => (
                <div
                  key={`${ch.section}-${idx}`}
                  {...inspectAttrs({
                    tab: 'inside',
                    label: `F.I.R. Count #${idx + 1} · ${ch.section}`,
                    insideSlotId:
                      idx < CONFIG.FIR_REPORT.charges.length
                        ? `fir-charge-${idx}`
                        : undefined,
                    insideCategory: 'legal_fir',
                  })}
                  className="border-l-4 border-[#0a0a0a] pl-3 py-0.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-type text-xs font-bold uppercase text-[#0a0a0a]">
                      {ch.section}
                    </span>
                    {ch.tag && (
                      <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] font-bold uppercase text-[#0a0a0a]">
                        {ch.tag}
                      </span>
                    )}
                  </div>
                  <p className="font-hand font-bold text-2xl leading-tight text-[#262626]">
                    {ch.offence}
                  </p>
                </div>
              ))}
            </div>

            {/* Bail Condition & Officer Note */}
            <div className="bg-[#facc15] border-2 border-[#0a0a0a] p-3.5 mb-5">
              <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#0a0a0a] block">
                Mandatory Bail Condition:
              </span>
              <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a] mt-0.5">
                {fir.bailCondition}
              </p>
            </div>

            <p className="font-hand font-bold text-xl text-[#525252] mb-5">
              {fir.officerNote}
            </p>

            {/* Interactive Stamp Action */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t-2 border-dashed border-[#0a0a0a]/30 relative">
              {!bailStamped ? (
                <button
                  type="button"
                  onClick={handleStampFir}
                  className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 cursor-pointer min-h-[44px] shadow-[3px_3px_0_#0a0a0a]"
                >
                  Stamp: Grant Birthday Bail
                </button>
              ) : (
                <div className="anim-stamp-slam inline-block border-[4px] border-[#dc2626] text-[#dc2626] bg-[#fffefa]/90 font-type font-bold text-xs sm:text-sm uppercase tracking-widest px-3 py-1.5 -rotate-3">
                  BAIL GRANTED · HAPPY BIRTHDAY!
                </div>
              )}

              <span className="font-type text-[11px] uppercase tracking-wider text-[#525252]">
                Signed: Duty Magistrate
              </span>

              {stampingAnim && (
                <div className="anim-rubber-stamp absolute left-24 -top-6 pointer-events-none z-20">
                  <RubberStampSvg className="w-16 h-16" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
