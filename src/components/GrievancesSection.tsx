import React, { useMemo, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveFirReport,
  resolveMainSectionCopy,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import {
  GavelStickerSvg,
  LawyerWomanStickerSvg,
  RubberStampSvg,
  ScalesOfJusticeSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

export function GrievancesSection({
  insideMedia = {},
  name,
  onHighlight,
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
  name?: string;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const fir = useMemo(() => resolveFirReport(insideMedia), [insideMedia]);
  const sectionCopy = useMemo(
    () => resolveMainSectionCopy(insideMedia),
    [insideMedia]
  );
  const displayName = name?.trim() || CONFIG.NAME;
  const complaints = fir.witnessComplaints;
  const [admittedMap, setAdmittedMap] = useState<Record<string, boolean>>({});
  const [orderStamped, setOrderStamped] = useState(false);
  const [stampingAnim, setStampingAnim] = useState(false);
  const [gavelStriking, setGavelStriking] = useState(false);

  const handleCourtStamp = () => {
    soundEngine.playGavelThump();
    setGavelStriking(true);
    setStampingAnim(true);
    onHighlight?.('Gavel Struck · Court Docket Sealed');
    window.setTimeout(() => {
      setOrderStamped(true);
    }, 260);
    window.setTimeout(() => {
      setGavelStriking(false);
    }, 520);
    window.setTimeout(() => {
      setStampingAnim(false);
    }, 1080);
  };

  return (
    <section className="py-24 px-5 bg-[#f3f0e6] text-[#0a0a0a] border-y-4 border-[#0a0a0a]">
      <div
        ref={revealRef}
        className={`max-w-4xl mx-auto scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {/* Formal Court Pleading Header */}
        <div
          {...inspectAttrs({
            tab: 'inside',
            label: 'Grievances Court Heading',
            insideSlotId: 'fir-preamble',
            insideCategory: 'legal_fir',
          })}
          className="text-center mb-10 flex flex-col items-center gap-2"
        >
          <div className="flex items-center justify-center gap-3">
            <Sticker3DBadge baseRotateDeg={-7} className="p-1" badgeText="Counsel">
              <LawyerWomanStickerSvg className="w-10 h-10" />
            </Sticker3DBadge>
            <span className="font-type text-xs uppercase tracking-[0.18em] text-[#dc2626] font-bold">
              {sectionCopy.firBadge}
            </span>
            <Sticker3DBadge baseRotateDeg={7} className="p-1" badgeText="Court">
              <ScalesOfJusticeSvg className="w-9 h-9" />
            </Sticker3DBadge>
          </div>
          <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none text-[#0a0a0a] mt-1">
            {sectionCopy.firTitle}
          </h2>
          <p className="font-hand font-bold text-2xl text-[#525252] mt-1">
            {sectionCopy.firIntro}
          </p>
        </div>

        {/* Legalistic Court Pleading Document */}
        <div className="bg-[#fffefa] border-[4px] border-double border-[#0a0a0a] p-6 sm:p-10 shadow-[8px_10px_0_rgba(0,0,0,0.32)] text-left relative">
          {/* Court Cause Title */}
          <div className="border-b-2 border-[#0a0a0a] pb-4 mb-6 text-center font-type">
            <div className="flex items-center justify-center gap-3 mb-2">
              <ScalesOfJusticeSvg className="w-10 h-10" />
              <span className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em]">
                IN THE CHAMBERS OF TABLE FOR YOU
              </span>
              <GavelStickerSvg className="w-10 h-10" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#525252]">
              CRIMINAL &amp; AFFECTIONATE MISC. PETITION NO. 027 / BIRTHDAY
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 items-center gap-2 text-xs border-y border-dashed border-[#0a0a0a]/40 py-2.5 bg-[#fefce8]">
              <div>
                <strong className="uppercase block">Petitioners</strong>
                <span>Little Sister, Little Brother &amp; Squad</span>
              </div>
              <div className="font-bold text-[#dc2626] tracking-widest">
                — VERSUS —
              </div>
              <div>
                <strong className="uppercase block">Respondent</strong>
                <span>{displayName} (Counsel &amp; Birthday Star)</span>
              </div>
            </div>
          </div>

          {/* Legalistic Preamble */}
          <p className="font-type text-xs sm:text-sm leading-relaxed text-[#262626] mb-6">
            <strong className="uppercase">MOST RESPECTFULLY SHOWETH:</strong>{' '}
            WHEREAS the Respondent above-named has been accused of excessive charm,
            undefeated courtroom arguments, and unlawfully delicious cooking; the
            undersigned family members and friends hereby place the following sworn
            grievances and First Information Reports upon the birthday record:
          </p>

          {/* Numbered Formal Petitions */}
          <div className="space-y-5">
            {complaints.map((cmp, idx) => {
              const isAdmitted = !!admittedMap[cmp.id];
              const slotId = cmp.id.startsWith('fir-complaint-custom-')
                ? cmp.id
                : `fir-complaint-${cmp.id}`;
              return (
                <article
                  key={cmp.id}
                  {...inspectAttrs({
                    tab: 'inside',
                    label: `Grievance · ${cmp.filedBy}`,
                    insideSlotId: slotId,
                    insideCategory: 'legal_fir',
                  })}
                  className="ruled-paper card-3d-hover border-2 border-[#0a0a0a] p-4 sm:p-5 bg-[#fffefa] relative"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/35 pb-2 mb-3 font-type">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#0a0a0a] text-[#facc15] text-[10px] font-bold uppercase tracking-widest px-2 py-0.5">
                        PARA {idx + 1} · {cmp.filedBy}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                        {cmp.badge}
                      </span>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-[#525252]">
                      {cmp.caseNo}
                    </span>
                  </div>

                  <p className="font-type text-xs font-bold uppercase text-[#991b1b] mb-1.5">
                    Charge Under: {cmp.charge}
                  </p>

                  <p className="font-hand font-bold text-[1.6rem] leading-[1.2] text-[#0a0a0a]">
                    “{cmp.statement}”
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-2.5 border-t border-[#0a0a0a]/20 font-type">
                    <span className="text-[11px] uppercase tracking-wider text-[#404040]">
                      Prayer / Relief: <strong>{cmp.verdict}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playPaperTap();
                        const nextVal = !admittedMap[cmp.id];
                        setAdmittedMap((prev) => ({
                          ...prev,
                          [cmp.id]: nextVal,
                        }));
                        if (nextVal) {
                          onHighlight?.(`Admitted: ${cmp.filedBy}’s exhibit`);
                        }
                      }}
                      className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 border-2 cursor-pointer ${
                        isAdmitted
                          ? 'border-[#dc2626] text-[#dc2626] bg-[#fefce8] -rotate-2'
                          : 'border-[#0a0a0a] bg-[#facc15] text-[#0a0a0a]'
                      }`}
                    >
                      {isAdmitted ? 'ADMITTED TO RECORD ✓' : 'Stamp: Admit Evidence'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Interactive Gavel Strike & Formal Seal Footer */}
          <div className="mt-8 pt-6 border-t-2 border-[#0a0a0a] flex flex-wrap items-center justify-between gap-5 relative">
            <div className="font-type text-xs space-y-1">
              <p className="uppercase font-bold text-[#0a0a0a]">
                Verification: Signed by Sister, Brother &amp; Counsel’s Friends
              </p>
              <p className="text-[#525252]">
                Place: Table for You Chambers · Date: {fir.dateFiled}
              </p>
              <p className="text-[#991b1b] font-bold">
                {sectionCopy.firDecree}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {/* Interactive Legal Gavel Widget */}
              <button
                type="button"
                onClick={handleCourtStamp}
                aria-label="Strike gavel to seal the legal grievances document"
                className="paper-card bg-[#fefce8] border-2 border-[#0a0a0a] px-4 py-2 flex items-center gap-3 cursor-pointer hover:bg-[#fef08a] transition-colors min-h-[56px]"
              >
                <div className={gavelStriking ? 'anim-gavel-strike' : ''}>
                  <GavelStickerSvg className="w-11 h-11" />
                </div>
                <div className="text-left">
                  <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626] block">
                    Strike Gavel
                  </span>
                  <span className="font-hand font-bold text-xl leading-none text-[#0a0a0a]">
                    {orderStamped ? 'Thump again!' : 'Tap to seal order'}
                  </span>
                </div>
              </button>

              {orderStamped && (
                <div className="anim-stamp-slam inline-block border-[4px] border-[#dc2626] text-[#dc2626] bg-[#fffefa] font-type font-bold text-xs uppercase tracking-widest px-3 py-2 -rotate-3 shadow-[2px_3px_0_rgba(220,38,38,0.2)]">
                  SEALED · {sectionCopy.firDecree}
                </div>
              )}
            </div>

            {stampingAnim && (
              <div className="anim-rubber-stamp absolute right-12 -top-8 pointer-events-none z-20">
                <RubberStampSvg className="w-16 h-16" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
