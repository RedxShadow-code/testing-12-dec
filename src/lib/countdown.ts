import { CONFIG } from '../config';

export type CountdownMode = '12-hour' | '12-day';

export const DEFAULT_COUNTDOWN_MODE: CountdownMode = '12-hour';

export interface BirthdayCountdown {
  mode: CountdownMode;
  /**
   * Remaining checkpoint index (12 down to 1, then 0 upon arrival):
   * - In '12-hour' mode: ceil((birthdayMs - nowMs) / 3600000), so 11h01m..12h00m left => 12,
   *   ..., 1ms..1h left => 1, and <= 0 => 0.
   * - In '12-day' mode: calendar days until birthday + 1 (11 days before => 12, on birthday => 1, after => 0).
   */
  daysLeft: number;
  /** Whole hours remaining (ceil) until birthday arrival */
  hoursLeft: number;
  /** Whole seconds remaining until the local birthday timestamp */
  secondsLeft: number;
  /** True once local clock reaches or passes the target birthday timestamp */
  hasArrived: boolean;
  /** Local timestamp when Checkpoint 12 opens (12 hours before arrival in 12-hour mode, or 11 days prior in 12-day mode) */
  day12StartDate: Date;
  /** Target local birthday date & time */
  birthdayDate: Date;
}

const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i;

export function parseBirthdayDate(iso: string): Date {
  const raw = typeof iso === 'string' ? iso.trim() : '';
  const match =
    (raw ? ISO_DATETIME_REGEX.exec(raw) : null) ??
    ISO_DATETIME_REGEX.exec(CONFIG.BIRTHDAY);
  if (!match) {
    return new Date(2026, 11, 12, 0, 0, 0, 0);
  }

  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  const ms = match[7] !== undefined ? Number(match[7].padEnd(3, '0')) : 0;
  const tz = match[8];

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(monthIdx) ||
    !Number.isFinite(day) ||
    monthIdx < 0 ||
    monthIdx > 11 ||
    day < 1 ||
    day > 31
  ) {
    return new Date(2026, 11, 12, 0, 0, 0, 0);
  }

  if (tz) {
    let offsetMinutes = 0;
    if (tz.toUpperCase() !== 'Z') {
      const sign = tz[0] === '-' ? -1 : 1;
      const digits = tz.slice(1).replace(':', '');
      const offH = Number(digits.slice(0, 2));
      const offM = digits.length >= 4 ? Number(digits.slice(2, 4)) : 0;
      if (Number.isFinite(offH) && Number.isFinite(offM)) {
        offsetMinutes = sign * (offH * 60 + offM);
      }
    }
    const utcMs =
      Date.UTC(year, monthIdx, day, hour, minute, second, ms) -
      offsetMinutes * 60000;
    const parsed = new Date(utcMs);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return new Date(year, monthIdx, day, hour, minute, second, ms);
}

export function parseLocalDateParts(iso: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const d = parseBirthdayDate(iso);
  return {
    year: d.getFullYear(),
    month: d.getMonth(),
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
    second: d.getSeconds(),
  };
}

export function computeBirthdayCountdown(
  birthdayIso: string,
  nowMs = Date.now(),
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): BirthdayCountdown {
  const birthdayDate = parseBirthdayDate(birthdayIso);
  const rawDiffMs = birthdayDate.getTime() - nowMs;
  const hasArrived = rawDiffMs <= 0;
  const diffMs = Math.max(0, rawDiffMs);
  const secondsLeft = hasArrived ? 0 : Math.ceil(diffMs / 1000);
  const hoursLeft = hasArrived ? 0 : Math.ceil(diffMs / 3600000);

  if (mode === '12-hour') {
    const day12StartDate = new Date(birthdayDate.getTime() - 12 * 3600000);
    return {
      mode,
      daysLeft: hoursLeft,
      hoursLeft,
      secondsLeft,
      hasArrived,
      day12StartDate,
      birthdayDate,
    };
  }

  const now = new Date(nowMs);
  const targetUtcDay = Date.UTC(
    birthdayDate.getFullYear(),
    birthdayDate.getMonth(),
    birthdayDate.getDate()
  );
  const todayUtcDay = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const calendarDaysDiff = Math.round((targetUtcDay - todayUtcDay) / 86400000);
  const daysLeft = hasArrived
    ? 0
    : calendarDaysDiff >= 0
    ? calendarDaysDiff + 1
    : 0;
  const day12StartDate = new Date(
    birthdayDate.getFullYear(),
    birthdayDate.getMonth(),
    birthdayDate.getDate() - 11,
    0,
    0,
    0,
    0
  );

  return {
    mode,
    daysLeft,
    hoursLeft,
    secondsLeft,
    hasArrived,
    day12StartDate,
    birthdayDate,
  };
}

export function formatCountdownUnit(
  count: number,
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): string {
  if (mode === '12-hour') {
    return count === 1 ? 'hour' : 'hours';
  }
  return count === 1 ? 'day' : 'days';
}

export function formatCheckpointPrefix(
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): string {
  return mode === '12-hour' ? 'Hour' : 'Day';
}

export function formatCheckpointShortPrefix(
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): string {
  return mode === '12-hour' ? 'H' : 'D';
}

export function formatOpenWait(
  delta: number,
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): string {
  const safe = Math.max(1, delta);
  return mode === '12-hour' ? `${safe}h` : `${safe}d`;
}

export function getCheckpointUnlockClockLabel(
  birthdayIso: string,
  checkpointIndex: number,
  mode: CountdownMode = DEFAULT_COUNTDOWN_MODE
): string {
  const { birthdayDate } = computeBirthdayCountdown(birthdayIso, Date.now(), mode);
  if (mode === '12-hour') {
    const openDate = new Date(birthdayDate.getTime() - checkpointIndex * 3600000);
    return openDate.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  const openDate = new Date(
    birthdayDate.getFullYear(),
    birthdayDate.getMonth(),
    birthdayDate.getDate() - (checkpointIndex - 1)
  );
  return openDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}
