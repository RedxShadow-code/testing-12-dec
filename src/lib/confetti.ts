export const CONFETTI_COUNT_STORAGE_KEY = 'tfy-day0-confetti-count-v1';
export const DEFAULT_CONFETTI_COUNT = 48;
export const MIN_CONFETTI_COUNT = 12;
export const MAX_CONFETTI_COUNT = 140;

export function clampConfettiCount(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CONFETTI_COUNT;
  return Math.max(
    MIN_CONFETTI_COUNT,
    Math.min(MAX_CONFETTI_COUNT, Math.round(value))
  );
}

export function loadConfettiCount(): number {
  if (typeof window === 'undefined') return DEFAULT_CONFETTI_COUNT;
  try {
    const raw = window.localStorage.getItem(CONFETTI_COUNT_STORAGE_KEY);
    if (raw === null) return DEFAULT_CONFETTI_COUNT;
    const parsed = Number(raw);
    return Number.isFinite(parsed)
      ? clampConfettiCount(parsed)
      : DEFAULT_CONFETTI_COUNT;
  } catch {
    return DEFAULT_CONFETTI_COUNT;
  }
}

export function saveConfettiCount(count: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CONFETTI_COUNT_STORAGE_KEY,
      String(clampConfettiCount(count))
    );
  } catch {
    // Ignore storage quota / privacy errors
  }
}
