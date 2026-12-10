import React, { useEffect, useState } from 'react';
import {
  type EncryptedMystery,
  type MysteryPayload,
} from '../lib/crypto';
import type {
  CheckpointActivityRecord,
  HostCheckpointDraft,
} from '../lib/firestoreStore';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  formatOpenWait,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import {
  CheckpointExperienceBody,
  getFormatMeta,
} from './CheckpointExperienceFormats';
import { DailyFortune } from './DailyFortune';
import { DailyMysteryExperience } from './DailyMysteryExperience';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import { getMoonPhaseInfo, MoonPhaseIcon } from './MoonPhaseIcon';
import { PadlockSvg } from './PaperMotifs';

type PreviewStage = 'unsealed' | 'envelope' | 'minigame' | 'locked';

interface AdminLivePreviewSectionProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  hostDrafts: Record<number, HostCheckpointDraft>;
  day12Public: MysteryPayload | null;
  unlockedMap: Record<number, MysteryPayload>;
  encryptedMysteries: EncryptedMystery[];
  customizedDays: number[];
  daysLeft?: number;
  countdownMode?: CountdownMode;
  resetVersion?: number;
  checkpointActivity?: Record<number, CheckpointActivityRecord>;
  onEditDayInStudio: (day: number) => void;
  onOpenHostRoadView?: () => void;
}

export function AdminLivePreviewSection({
  selectedDay,
  onSelectDay,
  hostDrafts,
  day12Public,
  unlockedMap,
  encryptedMysteries,
  customizedDays,
  daysLeft = 12,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  resetVersion = 0,
  checkpointActivity = {},
  onEditDayInStudio,
  onOpenHostRoadView,
}: AdminLivePreviewSectionProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const shortPrefix = formatCheckpointShortPrefix(countdownMode);
  const isHourly = countdownMode === '12-hour';
  const [stage, setStage] = useState<PreviewStage>('unsealed');
  const [crackingSeal, setCrackingSeal] = useState(false);
  const [previewQuizSolved, setPreviewQuizSolved] = useState(false);
  const [previewMiniGameDone, setPreviewMiniGameDone] = useState(false);
  const [replaySeed, setReplaySeed] = useState(0);

  useEffect(() => {
    setStage('unsealed');
    setCrackingSeal(false);
    setPreviewQuizSolved(false);
    setPreviewMiniGameDone(false);
  }, [selectedDay]);

  const savedDraft = hostDrafts[selectedDay];
  const publicUnlocked = unlockedMap[selectedDay];
  const day12Fallback = selectedDay === 12 ? day12Public : null;
  const resolvedSource = savedDraft ?? day12Fallback ?? publicUnlocked ?? null;
  const hasCipherSaved =
    customizedDays.includes(selectedDay) ||
    encryptedMysteries.some((m) => m.day === selectedDay);

  const previewPayload: MysteryPayload = resolvedSource ?? {
    day: selectedDay,
    type: 'line',
    label: `${unitPrefix} ${selectedDay}`,
    title: `${unitPrefix} ${selectedDay} · Waiting for Your Surprise`,
    caption: `No custom letter, photo, quiz, or reel has been saved for ${unitPrefix} ${selectedDay} yet. Click “Edit ${unitPrefix} ${selectedDay}” below to craft it.`,
  };

  const moonInfo = getMoonPhaseInfo(selectedDay);
  const formatMeta = getFormatMeta(previewPayload.type);
  const isDayUnlockedPublicly = Boolean(publicUnlocked);
  const hasMiniGameGate = Boolean(previewPayload.requireMiniGame);

  const handleCrackPreviewSeal = () => {
    if (crackingSeal) return;
    soundEngine.playWaxCrack(selectedDay);
    setCrackingSeal(true);
    window.setTimeout(() => {
      setCrackingSeal(false);
      if (hasMiniGameGate && !previewMiniGameDone) {
        setStage('minigame');
      } else {
        setStage('unsealed');
      }
      setReplaySeed((s) => s + 1);
    }, 540);
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="bg-[#0a0a0a] text-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[3px_3px_0_#facc15]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#facc15] block">
              Host-Only Live Preview · No Access Code Needed
            </span>
            <h3 className="font-hand font-bold text-3xl leading-none text-white mt-0.5 m-0">
              Preview All {isHourly ? '12-Hour' : '12-Day'} Cards as a Visitor
            </h3>
            <p className="font-type text-[11px] text-[#e5e5e5] mt-1.5 mb-0 leading-relaxed">
              Inspect every checkpoint card, wax envelope, quiz, and mini-game exactly as she will see it — without unlocking anything for public visitors.
            </p>
          </div>
          {onOpenHostRoadView && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUnlockChime();
                onOpenHostRoadView();
              }}
              className="shrink-0 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-ui font-extrabold text-[11px] uppercase tracking-wider px-3 py-2 cursor-pointer"
            >
              Preview Full Road →
            </button>
          )}
        </div>
      </div>

      {/* 12-Checkpoint Selector Strip */}
      <div className="bg-[#f5f3ed] border-2 border-[#0a0a0a] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252]">
            Choose a {unitPrefix} Card to Preview ({unitPrefix} 12 → {unitPrefix} 1)
          </span>
          <span className="font-type text-[10.5px] text-[#525252]">
            {customizedDays.length} / 12 sealed · {Object.keys(unlockedMap).filter((k) => Number(k) >= 1 && Number(k) <= 12).length} / 12 unlocked for visitors
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((d) => {
            const hasContent = Boolean(
              hostDrafts[d] || (d === 12 && day12Public) || unlockedMap[d]
            );
            const isCiphered =
              customizedDays.includes(d) ||
              encryptedMysteries.some((m) => m.day === d);
            const isVisitorUnlocked = Boolean(unlockedMap[d]);
            const act = checkpointActivity[d];
            const isSeen = Boolean(act?.seenByVisitor);
            const isCodeUnlocked = Boolean(act?.unlockedByCode) || isVisitorUnlocked;
            const isSelected = selectedDay === d;

            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onSelectDay(d);
                }}
                className={`p-2 border-2 border-[#0a0a0a] font-type text-xs font-bold cursor-pointer flex flex-col items-center justify-center transition-transform ${
                  isSelected
                    ? 'bg-[#dc2626] text-white shadow-[2px_3px_0_#0a0a0a] -translate-y-0.5'
                    : isSeen
                    ? 'bg-[#dcfce7] text-[#0a0a0a] hover:bg-[#bbf7d0]'
                    : isCodeUnlocked
                    ? 'bg-[#e0f2fe] text-[#0a0a0a] hover:bg-[#bae6fd]'
                    : hasContent || isCiphered
                    ? 'bg-[#fef08a] text-[#0a0a0a] hover:bg-[#fde047]'
                    : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
                }`}
              >
                <span>{unitPrefix} {d}</span>
                <span className="text-[9px] font-normal opacity-90">
                  {isSeen
                    ? `Seen (${act?.viewCount ?? 1}) ✓`
                    : isCodeUnlocked
                    ? 'Code OK · Sealed'
                    : hasContent || isCiphered
                    ? 'Ready'
                    : 'Empty'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Switcher + Quick Metadata Line */}
      <div className="bg-[#fffefa] border-2 border-[#0a0a0a] p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/25 pb-2.5">
          <div className="font-type text-[11px] text-[#0a0a0a] space-y-1">
            <div>
              <strong>{unitPrefix} {selectedDay}</strong>
              <span aria-hidden="true"> · </span>
              <span>{moonInfo.name}</span>
              <span aria-hidden="true"> · </span>
              <span>{resolvedSource ? formatMeta.label : 'Not Yet Customized'}</span>
              {savedDraft?.unlockCode && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#991b1b] font-bold">
                    Code: {savedDraft.unlockCode}
                  </span>
                </>
              )}
            </div>
            {(() => {
              const act = checkpointActivity[selectedDay];
              if (act?.seenByVisitor) {
                const ts = act.lastSeenAt || act.firstSeenAt;
                return (
                  <div className="text-[10px] text-[#166534] font-bold">
                    ● Visitor Activity: Seen & Opened ({act.viewCount} {act.viewCount === 1 ? 'view' : 'views'}
                    {ts ? ` · Last viewed ${new Date(ts).toLocaleString()}` : ''})
                  </div>
                );
              }
              if (act?.unlockedByCode || isDayUnlockedPublicly) {
                const ts = act?.unlockedAt;
                return (
                  <div className="text-[10px] text-[#0369a1] font-bold">
                    ◐ Visitor Activity: Code Unlocked · Wax Seal Not Cracked Yet
                    {ts ? ` (${new Date(ts).toLocaleString()})` : ''}
                  </div>
                );
              }
              return (
                <div className="text-[10px] text-[#525252]">
                  ○ Visitor Activity: Waiting for visitor to unlock & open
                </div>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                onEditDayInStudio(selectedDay);
              }}
              className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
            >
              Edit {unitPrefix} {selectedDay} ✎
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setPreviewQuizSolved(false);
                setPreviewMiniGameDone(false);
                setReplaySeed((s) => s + 1);
              }}
              className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
            >
              ↻ Replay Reveal
            </button>
          </div>
        </div>

        {/* Visitor Journey Stage Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'unsealed', label: 'Unsealed Card (Full View)' },
              { id: 'envelope', label: 'Wax-Sealed Envelope' },
              ...(hasMiniGameGate
                ? [{ id: 'minigame' as const, label: 'Mini-Game Gate' }]
                : []),
              { id: 'locked', label: 'Before Code Entry' },
            ] as { id: PreviewStage; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setStage(tab.id);
              }}
              className={`px-3 py-1.5 border font-type text-[10.5px] font-bold uppercase tracking-wider cursor-pointer ${
                stage === tab.id
                  ? 'bg-[#0a0a0a] text-[#facc15] border-[#0a0a0a]'
                  : 'bg-[#f5f3ed] text-[#0a0a0a] border-[#0a0a0a]/40 hover:bg-[#fefce8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Exact Visitor Checkpoint Modal Frame */}
        <div className="bg-[#1b1916] border-2 border-[#0a0a0a] p-4 sm:p-6 flex flex-col items-center justify-center">
          <div
            key={`${selectedDay}-${stage}-${replaySeed}`}
            style={{ transform: 'rotate(-0.4deg)' }}
            className="paper-card-strong w-full max-w-[440px] pt-8 pb-6 px-5 sm:px-6 text-center relative overflow-visible"
          >
            <i className="paper-tape" />

            {/* Modal Header identical to TwelveDayRoad.tsx */}
            <div className="relative flex items-center justify-center gap-2 py-1 px-2">
              <span className="inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-1 border border-[#0a0a0a]">
                <MoonPhaseIcon day={selectedDay} size={22} pulse />
              </span>
              <span className="font-type text-xs font-bold uppercase tracking-[0.16em] text-[#171717]">
                {unitPrefix} {selectedDay} · {moonInfo.name}
              </span>
            </div>

            {stage === 'locked' && (
              <div className="mt-3 py-2">
                <div className="flex items-center justify-center gap-3">
                  <PadlockSvg unlocked={false} rattle={false} />
                  <MoltenWaxSeal
                    text={`${shortPrefix}${selectedDay}`}
                    locked
                    size="md"
                    variant="crimson"
                    pouring
                  />
                </div>
                {selectedDay === 12 && day12Public && !hasCipherSaved ? (
                  <>
                    <p className="font-hand font-bold text-[1.75rem] leading-tight text-[#0a0a0a] mt-2">
                      Open automatically on {unitPrefix} 12
                    </p>
                    <p className="font-type text-xs text-[#525252] mt-1.5 leading-relaxed">
                      Visitors tap {unitPrefix} 12 directly and crack the wax seal without needing a code.
                    </p>
                  </>
                ) : hasCipherSaved || resolvedSource ? (
                  <>
                    <p className="font-hand font-bold text-[1.75rem] leading-tight text-[#0a0a0a] mt-2">
                      {isHourly ? 'Enter this hour’s code' : 'Enter today’s code'}
                    </p>
                    <div className="mt-2 w-full border-2 border-[#0a0a0a] bg-white text-[#9ca3af] font-hand font-bold text-2xl text-center uppercase tracking-[0.14em] py-2 px-3">
                      CODE
                    </div>
                    <p className="font-type text-[10.5px] text-[#525252] mt-2">
                      {selectedDay < daysLeft
                        ? `Signpost shows “opens in ${formatOpenWait(daysLeft - selectedDay, countdownMode)}” until ${unitPrefix} ${selectedDay} arrives.`
                        : 'Visitor enters your secret code here to unlock the wax envelope.'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-hand font-bold text-[1.75rem] leading-tight text-[#0a0a0a] mt-2">
                      Being sealed with care
                    </p>
                    <p className="font-type text-xs text-[#525252] mt-1.5 leading-relaxed">
                      {unitPrefix} {selectedDay}’s surprise is still being sealed by the host — check back in a little while.
                    </p>
                  </>
                )}
              </div>
            )}

            {stage === 'envelope' && (
              <div className="mt-3 my-2 bg-[#f7f1e1] border-2 border-[#0a0a0a] p-5 relative overflow-hidden">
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
                  Wax-Sealed Mystery · {unitPrefix} {selectedDay}
                </span>

                <p className="font-hand font-bold text-[1.6rem] leading-tight text-[#0a0a0a] mb-3">
                  {crackingSeal ? 'Breaking the seal…' : 'Sealed in crimson wax'}
                </p>

                <div className="relative inline-flex items-center justify-center my-1">
                  <MoltenWaxSeal
                    text={`${shortPrefix}${selectedDay}`}
                    subText={crackingSeal ? 'CRACK' : 'BREAK'}
                    variant="crimson"
                    size="lg"
                    pouring={!crackingSeal}
                    cracking={crackingSeal}
                    interactive
                    onClick={handleCrackPreviewSeal}
                    ariaLabel={`Break wax seal preview for ${unitPrefix} ${selectedDay}`}
                  />
                </div>

                <p className="font-type text-[11px] uppercase tracking-[0.12em] text-[#525252] mt-3">
                  Tap the wax stamp above to preview cracking it open
                </p>
              </div>
            )}

            {stage === 'minigame' && (
              <div className="mt-3 text-left space-y-2.5">
                <DailyMysteryExperience
                  day={selectedDay}
                  countdownMode={countdownMode}
                  customPrompt={previewPayload.miniGamePromptOverride}
                  gateMode
                  completed={previewMiniGameDone}
                  onComplete={() => {
                    soundEngine.playUnlockChime();
                    setPreviewMiniGameDone(true);
                    setStage('unsealed');
                  }}
                />
              </div>
            )}

            {stage === 'unsealed' && (
              <div className="mt-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-block border-[3px] border-[#dc2626] text-[#dc2626] font-type font-bold text-sm px-2.5 py-0.5 tracking-[0.16em]">
                    UNLOCKED
                  </span>
                  <span className="inline-block bg-[#0a0a0a] text-[#facc15] font-type font-bold text-[10px] uppercase tracking-[0.14em] px-2 py-1">
                    {formatMeta.icon} {formatMeta.label}
                  </span>
                </div>

                <CheckpointExperienceBody
                  payload={previewPayload}
                  countdownMode={countdownMode}
                  quizSolved={previewQuizSolved}
                  onQuizSolved={() => setPreviewQuizSolved(true)}
                />

                <DailyMysteryExperience
                  day={selectedDay}
                  countdownMode={countdownMode}
                  customPrompt={previewPayload.miniGamePromptOverride}
                  completed={previewMiniGameDone}
                  onComplete={() => setPreviewMiniGameDone(true)}
                />
              </div>
            )}

            <DailyFortune day={selectedDay} resetVersion={resetVersion} />
          </div>

          <p className="mt-3 font-type text-[10.5px] text-[#d4d4d4] text-center m-0">
            {isDayUnlockedPublicly
              ? `Status: ${unitPrefix} ${selectedDay} is currently unlocked on the live visitor site.`
              : resolvedSource
              ? `Host Preview Only: ${unitPrefix} ${selectedDay} remains safely sealed for visitors until the code is entered.`
              : `No custom content saved for ${unitPrefix} ${selectedDay} yet — previewing placeholder card.`}
          </p>
        </div>
      </div>
    </div>
  );
}
