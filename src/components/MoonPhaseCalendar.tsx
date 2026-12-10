import React, { useMemo } from 'react';
import { CONFIG } from '../config';
import { type MysteryPayload } from '../lib/crypto';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  formatOpenWait,
  parseBirthdayDate,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import { getMoonPhaseInfo, MoonPhaseIcon } from './MoonPhaseIcon';

interface MoonPhaseCalendarProps {
  daysLeft: number;
  countdownMode?: CountdownMode;
  birthdayIso?: string;
  unlockedMap: Record<number, MysteryPayload>;
  brokenWaxSeals: Record<number, boolean>;
  onSelectDay?: (day: number) => void;
  onClose?: () => void;
  embedded?: boolean;
  bloomScale?: number;
  staggerEntrance?: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseLocalMidnight(iso: string): Date {
  const bday = parseBirthdayDate(iso);
  return new Date(bday.getFullYear(), bday.getMonth(), bday.getDate(), 0, 0, 0, 0);
}

function addDays(base: Date, delta: number): Date {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Ambient lunar orb for non-countdown calendar days, tracing a continuous ~29.5-day
 * lunar cycle synchronized so Day 12 is New Moon (0.0) and Day 1 is Full Moon (1.0).
 */
function AmbientMonthMoon({
  illumination,
  waxing,
  size = 16,
}: {
  illumination: number;
  waxing: boolean;
  size?: number;
}) {
  const r = 16;
  const cx = 24;
  const cy = 24;
  const clamped = Math.max(0, Math.min(1, illumination));

  let litPath = '';
  if (clamped > 0.03 && clamped < 0.97) {
    const k = Math.abs(1 - 2 * clamped);
    const rx = Math.max(0.25, k * r);
    if (waxing) {
      const sweepTerminator = clamped < 0.5 ? 0 : 1;
      litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${
        cy + r
      } A ${rx.toFixed(2)} ${r} 0 0 ${sweepTerminator} ${cx} ${cy - r} Z`;
    } else {
      const sweepTerminator = clamped < 0.5 ? 1 : 0;
      litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${
        cy + r
      } A ${rx.toFixed(2)} ${r} 0 0 ${sweepTerminator} ${cx} ${cy - r} Z`;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="opacity-85 shrink-0"
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="#171717"
        stroke="rgba(10, 10, 10, 0.35)"
        strokeWidth="1.5"
      />
      {clamped >= 0.97 ? (
        <circle cx={cx} cy={cy} r={r - 0.6} fill="#fef9c3" />
      ) : (
        litPath && <path d={litPath} fill="#fef9c3" />
      )}
    </svg>
  );
}

export function MoonPhaseCalendar({
  daysLeft,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  birthdayIso = CONFIG.BIRTHDAY,
  unlockedMap,
  brokenWaxSeals,
  onSelectDay,
  onClose,
  embedded = false,
  bloomScale = 1,
  staggerEntrance = false,
}: MoonPhaseCalendarProps) {
  const unitPrefix = formatCheckpointPrefix(countdownMode);
  const shortPrefix = formatCheckpointShortPrefix(countdownMode);
  const isHourly = countdownMode === '12-hour';

  const hourlySlots = useMemo(() => {
    const exactBday = parseBirthdayDate(birthdayIso || CONFIG.BIRTHDAY);
    return Array.from({ length: 12 }, (_, idx) => {
      const hourNum = 12 - idx;
      const openTime = new Date(exactBday.getTime() - hourNum * 3600000);
      return {
        hour: hourNum,
        clockLabel: openTime.toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        }),
      };
    });
  }, [birthdayIso]);

  const calendarData = useMemo(() => {
    const birthdayDate = parseLocalMidnight(birthdayIso || CONFIG.BIRTHDAY);
    const day12Date = addDays(birthdayDate, -11);
    // Display the month that contains the countdown & birthday
    const anchorDate = birthdayDate;
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const monthLabel = anchorDate.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = firstOfMonth.getDay();

    const countdownByDateKey = new Map<string, number>();
    if (!isHourly) {
      for (let cd = 12; cd >= 1; cd--) {
        const d = addDays(birthdayDate, -(cd - 1));
        countdownByDateKey.set(toDayKey(d), cd);
      }
    }
    const birthdayKey = toDayKey(birthdayDate);

    // Build monthly cells
    const cells: Array<{
      date: Date;
      dateNum: number;
      key: string;
      countdownDay: number | null;
      isBirthday: boolean;
      ambientIllum: number;
      ambientWaxing: boolean;
    }> = [];

    const msPerDay = 24 * 60 * 60 * 1000;
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const date = new Date(year, month, dayNum);
      const key = toDayKey(date);
      const countdownDay = countdownByDateKey.get(key) ?? null;
      const isBirthday = key === birthdayKey;

      // Sync continuous lunar wave around Day 12 (New Moon) -> Day 1 / Birthday (Full Moon)
      const diffFromDay12 = Math.round(
        (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
          Date.UTC(
            day12Date.getFullYear(),
            day12Date.getMonth(),
            day12Date.getDate()
          )) /
          msPerDay
      );
      const cyclePos = ((diffFromDay12 / 22) % 1 + 1) % 1;
      const ambientWaxing = cyclePos <= 0.5;
      const ambientIllum = ambientWaxing
        ? cyclePos * 2
        : 2 - cyclePos * 2;

      cells.push({
        date,
        dateNum: dayNum,
        key,
        countdownDay,
        isBirthday,
        ambientIllum,
        ambientWaxing,
      });
    }

    return {
      monthLabel,
      leadingBlanks,
      cells,
    };
  }, [birthdayIso, isHourly]);

  return (
    <div
      className={
        embedded
          ? `text-left text-[#0a0a0a] ${staggerEntrance ? '' : 'anim-treat-pop'}`
          : 'paper-card-strong ruled-paper border-2 border-[#0a0a0a] p-4 sm:p-6 mb-8 text-left text-[#0a0a0a] anim-treat-pop'
      }
    >
      <div
        style={
          staggerEntrance
            ? ({ '--stagger-delay': '0ms' } as React.CSSProperties)
            : undefined
        }
        className={`flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#0a0a0a]/30 pb-3 mb-4 ${
          staggerEntrance ? 'anim-tab-stagger' : ''
        }`}
      >
        <div>
          <span className="font-type text-[11px] font-bold uppercase tracking-[0.16em] text-[#dc2626]">
            ☾ Moon Phase Calendar · {calendarData.monthLabel}
          </span>
          <p className="font-type text-[11px] text-[#525252] mt-0.5 mb-0">
            {isHourly
              ? 'Birthday-day 12-hour lunar schedule from New Moon (Hour 12) to Full Glowing Moon (Hour 1).'
              : 'Monthly lunar cycle highlighting the 12 countdown nights from New Moon (Day 12) to Full Glowing Moon (Day 1).'}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playPaperTap();
              onClose();
            }}
            className="font-type text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 border border-[#0a0a0a]/30 bg-[#fffefa] cursor-pointer"
          >
            Close Calendar ✕
          </button>
        )}
      </div>

      {/* 12-Hour Schedule Strip when countdownMode === '12-hour' */}
      {isHourly && (
        <div className="mb-4 bg-[#fefce8] border-2 border-[#0a0a0a] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-dashed border-[#0a0a0a]/25">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              ⏰ 12-Hour Birthday Schedule (Hours 12 → 1)
            </span>
            <span className="font-type text-[9.5px] font-bold uppercase tracking-wider text-[#525252]">
              Tap any hour to jump on the road
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {hourlySlots.map((slot) => {
              const isCurrentHour = slot.hour === daysLeft;
              const isLocked = slot.hour < daysLeft;
              const isUnlocked = Boolean(unlockedMap[slot.hour]);
              return (
                <button
                  key={slot.hour}
                  type="button"
                  onClick={() => {
                    if (onSelectDay) {
                      soundEngine.playPaperTap();
                      onSelectDay(slot.hour);
                    }
                  }}
                  onMouseEnter={() => {
                    const dir = slot.hour === 12 ? 'waning' : 'waxing';
                    soundEngine.playMoonPhaseHover(slot.hour, dir);
                  }}
                  className={`p-1.5 border text-left cursor-pointer transition-transform hover:-translate-y-0.5 ${
                    isCurrentHour
                      ? 'bg-[#facc15] border-2 border-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                      : isUnlocked
                      ? 'bg-[#fffefa] border-2 border-[#991b1b]'
                      : isLocked
                      ? 'bg-[#e7e4dc] border-[#0a0a0a]/40 text-[#525252]'
                      : 'bg-[#fffefa] border-[#0a0a0a]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-type text-[9px] font-bold uppercase">
                      {shortPrefix}
                      {slot.hour}
                    </span>
                    <span className="inline-flex rounded-full bg-[#0a0a0a] p-[1px]">
                      <MoonPhaseIcon day={slot.hour} size={13} pulse />
                    </span>
                  </div>
                  <span className="block font-type text-[9px] font-bold text-[#0a0a0a] mt-0.5 tabular-nums">
                    {slot.clockLabel}
                  </span>
                  <span className="block font-type text-[8px] uppercase text-[#525252] truncate">
                    {isCurrentHour
                      ? 'Now'
                      : isUnlocked
                      ? 'Opened ✓'
                      : isLocked
                      ? `in ${formatOpenWait(daysLeft - slot.hour, countdownMode)}`
                      : 'Open'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div
        style={
          staggerEntrance
            ? ({ '--stagger-delay': '40ms' } as React.CSSProperties)
            : undefined
        }
        className={`flex flex-wrap items-center gap-3 mb-3 text-[10px] font-type uppercase tracking-wider text-[#525252] ${
          staggerEntrance ? 'anim-tab-stagger' : ''
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-[#facc15] border border-[#0a0a0a]" />
          {isHourly ? 'Active Hour' : "Today's Moon"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-[#fefce8] border-2 border-[#991b1b]" />
          {isHourly ? 'Countdown Hours (12 → 1)' : 'Countdown Days (12 → 1)'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-[#dc2626] border border-[#0a0a0a]" />
          Birthday Arrival
        </span>
      </div>

      {/* Weekday Header */}
      <div
        style={
          staggerEntrance
            ? ({ '--stagger-delay': '75ms' } as React.CSSProperties)
            : undefined
        }
        className={`grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 ${
          staggerEntrance ? 'anim-tab-stagger' : ''
        }`}
      >
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="text-center font-type text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#525252] py-1"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {Array.from({ length: calendarData.leadingBlanks }, (_, idx) => (
          <div
            key={`blank-${idx}`}
            aria-hidden="true"
            className="min-h-[68px] sm:min-h-[86px] bg-[#0a0a0a]/[0.03] border border-dashed border-[#0a0a0a]/10"
          />
        ))}

        {calendarData.cells.map((cell, cellIdx) => {
          const cd = cell.countdownDay;
          const isCountdown = cd !== null;
          const isToday = isCountdown && cd === daysLeft;
          const isLocked = isCountdown && cd < daysLeft;
          const isUnlocked = isCountdown && Boolean(unlockedMap[cd]);
          const isUnsealed = isCountdown && Boolean(brokenWaxSeals[cd]);
          const moonInfo = isCountdown ? getMoonPhaseInfo(cd) : null;
          const staggerStyle = staggerEntrance
            ? ({
                '--stagger-delay': `${95 + Math.min(cellIdx, 20) * 14}ms`,
              } as React.CSSProperties)
            : undefined;

          if (cell.isBirthday) {
            return (
              <button
                key={cell.key}
                type="button"
                style={staggerStyle}
                onMouseEnter={() => {
                  soundEngine.playMoonPhaseHover(0, 'waxing');
                  soundEngine.playLunarEcho(0, 'waxing');
                }}
                onClick={() => {
                  if (onSelectDay) {
                    soundEngine.playPaperTap();
                    onSelectDay(1);
                  }
                }}
                title={`${
                  isHourly ? 'Birthday Arrival (12-Hour Road)' : 'Day 1'
                } · Birthday Celebration! Full Luminous Harvest`}
                className={`min-h-[68px] sm:min-h-[86px] p-1.5 sm:p-2 bg-[#dc2626] text-white border-2 border-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a] grid grid-rows-[auto_1fr_auto] justify-items-center items-center text-center cursor-pointer transition-transform hover:-translate-y-0.5 ${
                  daysLeft === 1 ? 'ring-2 ring-[#facc15]' : ''
                } ${staggerEntrance ? 'anim-tab-stagger' : ''}`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="font-type text-[10px] font-bold tabular-nums">
                    {cell.dateNum}
                  </span>
                  <span className="font-type text-[8px] font-bold uppercase tracking-wider bg-[#facc15] text-[#0a0a0a] px-1">
                    {isHourly ? '12-HR' : 'DAY 1'}
                  </span>
                </div>
                <span className="inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-0.5 my-0.5">
                  <MoonPhaseIcon day={0} size={20} pulse bloomScale={bloomScale} />
                </span>
                <span className="font-hand font-bold text-sm sm:text-base leading-none text-[#fef08a]">
                  Birthday!
                </span>
              </button>
            );
          }

          if (isCountdown && moonInfo) {
            return (
              <button
                key={cell.key}
                type="button"
                style={staggerStyle}
                onMouseEnter={() => {
                  const dir = cd === 12 ? 'waning' : 'waxing';
                  soundEngine.playMoonPhaseHover(cd, dir);
                  soundEngine.playLunarEcho(cd, dir);
                }}
                onClick={() => {
                  if (onSelectDay) {
                    soundEngine.playPaperTap();
                    onSelectDay(cd);
                  }
                }}
                title={`${unitPrefix} ${cd} · ${moonInfo.name} — ${moonInfo.myth}`}
                className={`group min-h-[68px] sm:min-h-[86px] p-1 sm:p-2 grid grid-rows-[auto_1fr_auto] justify-items-center items-center text-center cursor-pointer transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#dc2626] ${
                  staggerEntrance ? 'anim-tab-stagger' : ''
                } ${
                  isToday
                    ? 'bg-[#facc15] border-2 border-[#0a0a0a] shadow-[2px_2px_0_#0a0a0a]'
                    : isUnlocked
                    ? 'bg-[#fefce8] border-2 border-[#991b1b]'
                    : isLocked
                    ? 'bg-[#e7e4dc] border border-[#0a0a0a]/45 text-[#525252]'
                    : 'bg-[#fffefa] border-2 border-[#0a0a0a]'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-0.5">
                  <span className="font-type text-[9px] sm:text-[10px] font-bold tabular-nums">
                    {cell.dateNum}
                  </span>
                  <span
                    className={`font-type text-[8px] font-bold uppercase px-1 leading-tight ${
                      isToday
                        ? 'bg-[#0a0a0a] text-[#facc15]'
                        : isUnsealed
                        ? 'bg-[#dc2626] text-white'
                        : 'bg-[#0a0a0a]/10 text-[#0a0a0a]'
                    }`}
                  >
                    {shortPrefix}{cd}
                  </span>
                </div>

                <span className="inline-flex items-center justify-center rounded-full bg-[#0a0a0a] p-0.5 my-0.5">
                  <MoonPhaseIcon day={cd} size={20} pulse bloomScale={bloomScale} />
                </span>

                <span className="font-type text-[8px] sm:text-[9px] uppercase tracking-tight leading-tight line-clamp-1 max-w-full">
                  {isUnsealed
                    ? '✓ Open'
                    : isUnlocked
                    ? 'Wax Seal'
                    : isToday
                    ? isHourly
                      ? 'Now'
                      : 'Today'
                    : isLocked
                    ? 'Locked'
                    : 'Open'}
                </span>
              </button>
            );
          }

          return (
            <div
              key={cell.key}
              style={staggerStyle}
              onMouseEnter={() => {
                const dir = cell.ambientWaxing ? 'waxing' : 'waning';
                const dayForTone = cell.ambientWaxing ? 7 : 12;
                soundEngine.playMoonPhaseHover(dayForTone, dir);
                soundEngine.playLunarEcho(dayForTone, dir);
              }}
              className={`min-h-[68px] sm:min-h-[86px] p-1 sm:p-2 bg-[#fffefa]/75 border border-[#0a0a0a]/20 grid grid-rows-[auto_1fr_auto] justify-items-center items-center text-center text-[#262626] ${
                staggerEntrance ? 'anim-tab-stagger' : ''
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-type text-[9px] sm:text-[10px] font-bold tabular-nums">
                  {cell.dateNum}
                </span>
              </div>
              <AmbientMonthMoon
                illumination={cell.ambientIllum}
                waxing={cell.ambientWaxing}
                size={16}
              />
              <span className="font-type text-[8px] font-bold uppercase tracking-wider text-[#404040]">
                {cell.ambientIllum >= 0.92
                  ? 'Full'
                  : cell.ambientIllum <= 0.08
                  ? 'New'
                  : cell.ambientWaxing
                  ? 'Wax'
                  : 'Wane'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
