import React, { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { inspectAttrs } from '../lib/adminInspect';
import { type InsideMediaEntry, resolveLawLockers } from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import {
  LawStickerGraphic,
  LawStickerKind,
  LawStickerTray,
  PlacedSticker,
  PlacedStickersOverlay,
} from './LawMascotStickers';

const LawyerWomanMascot3D = lazy(() =>
  import('./LawyerWomanMascot3D').then((m) => ({
    default: m.LawyerWomanMascot3D,
  }))
);
import {
  LawyerWomanStickerSvg,
  RoseSvg,
  ScalesOfJusticeSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

export function LawLocker({
  insideMedia = {},
  onHighlight,
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const boardRef = useRef<HTMLElement | null>(null);
  const compartments = useMemo(
    () => resolveLawLockers(insideMedia),
    [insideMedia]
  );
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  const [placedStickers, setPlacedStickers] = useState<PlacedSticker[]>([]);
  const [lockerToast, setLockerToast] = useState<string>(
    'Tap any locker door or spin my 3D statue to inspect the chambers.'
  );

  const openCount = useMemo(
    () => compartments.filter((c) => openMap[c.id]).length,
    [compartments, openMap]
  );

  const toggleCompartment = (id: string, title?: string) => {
    soundEngine.playPaperTap();
    const nextOpen = !openMap[id];
    setOpenMap((prev) => ({ ...prev, [id]: nextOpen }));
    if (nextOpen && title) {
      setLockerToast(`Exhibit unsealed: "${title}" — Counsel approved!`);
      onHighlight?.(`Unsealed: ${title}`);
    }
  };

  const openAll = () => {
    soundEngine.playUnlockChime();
    const next: Record<string, boolean> = {};
    compartments.forEach((c) => {
      next[c.id] = true;
    });
    setOpenMap(next);
    setLockerToast('All chambers unlocked — full discovery granted!');
    onHighlight?.(`Unlocked all ${compartments.length} exhibits`);
  };

  const closeAll = () => {
    soundEngine.playPaperTap();
    setOpenMap({});
    setLockerToast('Chambers locked tight for safekeeping.');
  };

  return (
    <section
      ref={boardRef}
      className="relative py-24 px-5 bg-[#e4e2dd] text-[#0a0a0a] border-y-4 border-[#0a0a0a] overflow-hidden"
    >
      {/* Placed Draggable 3D Law Mascot Stickers on the Law Locker */}
      <PlacedStickersOverlay
        boardRef={boardRef}
        placed={placedStickers}
        onChangePlaced={setPlacedStickers}
      />

      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto relative z-10 scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {/* Chambers Header + 3D Interactive Lawyer Woman Mascot Podium */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center mb-10">
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 mb-2">
              <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-1">
                Advocate’s Chambers · 3D Lockers
              </span>
              <span className="bg-[#fffefa] border-2 border-[#0a0a0a] text-[#dc2626] font-type text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 tabular-nums">
                {openCount} / {compartments.length} Unlocked
              </span>
            </div>

            <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.8rem)] leading-none text-[#0a0a0a]">
              Her law locker
            </h2>
            <p className="font-hand font-bold text-2xl text-[#525252] mt-1.5">
              Swing open any 3D locker door to reveal hidden photos, case notes &amp; die-cut stickers
            </p>

            {/* Interactive Controls + 3D Sticker Accents */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mt-5">
              <button
                type="button"
                onClick={openAll}
                className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] shadow-[3px_4px_0_#0a0a0a] hover:bg-[#fde047]"
              >
                Unlock all doors
              </button>
              <button
                type="button"
                onClick={closeAll}
                className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px]"
              >
                Close all
              </button>
              <Sticker3DBadge
                baseRotateDeg={-5}
                onClick={() =>
                  setLockerToast('Brass Scales Verified: Balance tilts toward extra dessert.')
                }
                label="3D Brass Scales sticker"
                className="p-1 hidden sm:inline-flex"
              >
                <ScalesOfJusticeSvg className="w-9 h-9" />
              </Sticker3DBadge>
              <Sticker3DBadge
                baseRotateDeg={6}
                onClick={() =>
                  setLockerToast('Counsel Seal: Best advocate, friend & chef on record.')
                }
                label="3D Lawyer Woman sticker"
                className="p-1 hidden sm:inline-flex"
              >
                <LawyerWomanStickerSvg className="w-9 h-9" />
              </Sticker3DBadge>
            </div>

            <div className="paper-card mt-4 bg-[#fef9c3] border-2 border-[#0a0a0a] px-4 py-2 font-hand font-bold text-xl text-[#0a0a0a] inline-block">
              ⚖ {lockerToast}
            </div>
          </div>

          {/* Right Podium: 3D Interactive Lawyer Woman Figurine */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="paper-card-strong bg-[#fffefa] border-[3px] border-[#0a0a0a] p-4 shadow-[6px_8px_0_rgba(10,10,10,0.45)] flex flex-col items-center">
              {entered ? (
                <Suspense fallback={<div className="w-[180px] h-[200px]" aria-hidden="true" />}>
                  <LawyerWomanMascot3D
                    compact
                    quotes={[
                      'Objection overruled — unlock every secret door!',
                      'Counsel’s ruling: hidden photos inside Locker 02!',
                      'Advocate on duty: drag a 3D sticker onto the steel doors!',
                      'Motion to celebrate birthday: unanimously sustained!',
                    ]}
                    onTapQuote={(q) => setLockerToast(q)}
                  />
                </Suspense>
              ) : (
                <div className="w-[180px] h-[200px]" aria-hidden="true" />
              )}
            </div>
          </div>
        </div>

        {/* Steel & Scrapbook 3D Hinged Locker Cabinet Frame */}
        <div
          className="bg-[#0a0a0a] p-3.5 sm:p-6 border-4 border-[#0a0a0a] shadow-[8px_10px_0_rgba(0,0,0,0.34)] relative"
          style={{
            backgroundImage:
              'linear-gradient(180deg, #1c1917 0%, #0a0a0a 100%)',
          }}
        >
          {/* Top Steel Locker Nameplate Strip */}
          <div className="flex items-center justify-between border-b-2 border-white/15 pb-3 mb-4 px-1">
            <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#facc15]">
              CHAMBERS BAY · UNIT 27
            </span>
            <span className="font-type text-[10px] uppercase tracking-[0.16em] text-[#d4d4d4]">
              3D HINGED DOORS · CLICK TO SWING OPEN
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {compartments.map((comp, idx) => {
              const isOpen = !!openMap[comp.id];

              return (
                <div
                  key={comp.id}
                  {...inspectAttrs({
                    tab: 'inside',
                    label: `Law Locker · ${comp.heading}`,
                    insideSlotId: comp.id.startsWith('locker-custom-')
                      ? comp.id
                      : `locker-${comp.id}`,
                    insideCategory: 'chambers',
                  })}
                  style={{ perspective: '1350px' }}
                  className="relative bg-[#1f1e1c] border-[3px] border-[#0a0a0a] min-h-[310px] flex flex-col overflow-visible"
                >
                  {/* Deep Interior Steel Cubby Box */}
                  <div
                    className="flex-1 bg-[#fffefa] p-4 flex flex-col justify-between gap-3 text-left relative overflow-hidden"
                    style={{
                      boxShadow:
                        'inset 0 10px 22px rgba(10,10,10,0.28), inset 10px 0 18px rgba(10,10,10,0.12)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/30 pb-2">
                      <span
                        className="font-type text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 border border-[#0a0a0a]"
                        style={{
                          backgroundColor: comp.tabColor,
                          color: comp.tabColor === '#dc2626' ? '#ffffff' : '#0a0a0a',
                        }}
                      >
                        {comp.sealText}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCompartment(comp.id, comp.title)}
                        className="font-type text-[10px] font-bold uppercase tracking-wider px-2 py-1 bg-[#facc15] border border-[#0a0a0a] text-[#0a0a0a] cursor-pointer hover:bg-[#fde047]"
                      >
                        Close ✕
                      </button>
                    </div>

                    {comp.kind === 'photo' ? (
                      <div
                        className={`paper-card card-3d-hover p-2 bg-[#ffffff] border-2 border-[#0a0a0a] relative mx-auto w-full max-w-[195px] transition-all duration-500 ${
                          isOpen ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-95 opacity-60'
                        }`}
                        style={{ transform: `rotate(${idx % 2 === 0 ? -1.5 : 1.5}deg)` }}
                      >
                        <i
                          className="paper-tape"
                          style={{ width: 48, marginLeft: -24 }}
                        />
                        <div className="aspect-[4/3] bg-[#d6d3cb] flex items-center justify-center overflow-hidden p-2">
                          {comp.imageUrl ? (
                            <img
                              src={comp.imageUrl}
                              alt={comp.heading}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-12 h-12">
                              {idx % 2 === 0 ? (
                                <SunflowerSvg />
                              ) : (
                                <RoseSvg className="w-12 h-12" />
                              )}
                            </div>
                          )}
                        </div>
                        <p className="font-hand font-bold text-lg text-center pt-1 leading-tight">
                          {comp.heading}
                        </p>
                      </div>
                    ) : (
                      <div
                        className={`ruled-paper border border-[#0a0a0a]/25 p-3 relative transition-all duration-500 ${
                          isOpen ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <h3 className="font-hand font-bold text-2xl leading-none text-[#0a0a0a]">
                            {comp.heading}
                          </h3>
                          <Sticker3DBadge baseRotateDeg={5} className="p-1" floatAnim={false}>
                            <LawStickerGraphic
                              kind={comp.sticker as LawStickerKind}
                              className="w-8 h-8 shrink-0"
                            />
                          </Sticker3DBadge>
                        </div>
                        <p className="font-hand font-bold text-lg leading-snug text-[#404040]">
                          {comp.body}
                        </p>
                      </div>
                    )}

                    <p className="font-type text-[10px] text-[#525252] leading-tight">
                      {comp.kind === 'photo'
                        ? comp.body
                        : `${comp.lockerNo} · ${comp.title}`}
                    </p>
                  </div>

                  {/* 3D HINGED METAL LOCKER DOOR (swings open around left hinge!) */}
                  <button
                    type="button"
                    onClick={() => toggleCompartment(comp.id, comp.title)}
                    aria-expanded={isOpen}
                    style={{
                      transformOrigin: 'left center',
                      transformStyle: 'preserve-3d',
                      transition:
                        'transform 0.62s cubic-bezier(0.24, 0.9, 0.34, 1), box-shadow 0.62s ease',
                      transform: isOpen
                        ? 'rotateY(-112deg)'
                        : 'rotateY(0deg)',
                      pointerEvents: isOpen ? 'none' : 'auto',
                      boxShadow: isOpen
                        ? '-14px 10px 24px rgba(0,0,0,0.45)'
                        : 'inset 0 2px 0 rgba(255,255,255,0.45), 0 0 0 rgba(0,0,0,0)',
                    }}
                    className="group absolute inset-0 z-20 bg-[#d6d3cb] border-2 border-[#0a0a0a] p-4 flex flex-col justify-between text-left cursor-pointer hover:bg-[#dedbd4]"
                  >
                    {/* Steel Hinges on Left Edge */}
                    <span
                      aria-hidden="true"
                      className="absolute top-6 -left-1 w-2.5 h-6 bg-[#0a0a0a] border border-[#facc15]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-6 -left-1 w-2.5 h-6 bg-[#0a0a0a] border border-[#facc15]"
                    />

                    {/* Locker Ventilation Louvers + Unit Plate */}
                    <div className="flex items-center justify-between gap-2 pl-2">
                      <div className="space-y-1.5 w-16">
                        <span className="block h-1.5 bg-[#0a0a0a]/80 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                        <span className="block h-1.5 bg-[#0a0a0a]/80 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                        <span className="block h-1.5 bg-[#0a0a0a]/80 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                      </div>
                      <span className="bg-[#0a0a0a] text-[#facc15] font-type text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 border border-[#facc15]/40">
                        {comp.lockerNo}
                      </span>
                    </div>

                    {/* Center 3D Die-Cut Mascot Badge & Brass Nameplate */}
                    <div className="my-auto flex flex-col items-center text-center gap-2.5">
                      <div className="sticker-3d-vinyl bg-[#fffefa] border-2 border-[#0a0a0a] p-2 shadow-[4px_5px_0_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                        <LawStickerGraphic
                          kind={comp.sticker as LawStickerKind}
                          className="w-12 h-12"
                        />
                      </div>
                      <div className="bg-[#facc15] border-2 border-[#0a0a0a] px-3 py-1 shadow-[2px_3px_0_#0a0a0a]">
                        <span className="font-hand font-bold text-2xl text-[#0a0a0a] leading-none block">
                          {comp.title}
                        </span>
                      </div>
                    </div>

                    {/* Brass Combination Dial & Handle */}
                    <div className="flex items-center justify-between border-t border-[#0a0a0a]/25 pt-2 pl-2">
                      <span className="font-type text-[10px] uppercase tracking-widest text-[#dc2626] font-bold">
                        Swing open →
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-5 h-5 rounded-full bg-[#0a0a0a] border-2 border-[#facc15] flex items-center justify-center transition-transform duration-500 group-hover:rotate-180"
                        >
                          <i className="w-1.5 h-1.5 bg-[#facc15] block" />
                        </span>
                        <div className="w-2.5 h-7 bg-[#0a0a0a] border border-[#facc15]" />
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Draggable 3D Law Mascot & Host Sticker Tray for Law Locker */}
        <LawStickerTray
          boardRef={boardRef}
          placed={placedStickers}
          onChangePlaced={setPlacedStickers}
          trayTitle="Drag animated 3D law mascots (including Counsel!) onto the Law Locker"
        />
      </div>
    </section>
  );
}
