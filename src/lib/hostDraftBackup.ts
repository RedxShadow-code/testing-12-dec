import type { CountdownMode } from './countdown';
import type { HostCheckpointDraft, HostFinalVaultDraft } from './firestoreStore';

const HOST_DRAFT_BACKUP_KEY = 'tfy-host-drafts-backup-v1';

export interface HostDraftBackupState {
  byDay: Record<number, HostCheckpointDraft>;
  day12Showcase: HostCheckpointDraft | null;
  finalVault: HostFinalVaultDraft | null;
  birthdayDate?: string | null;
  countdownMode?: CountdownMode;
  openingPhotoUrl?: string | null;
  updatedAt: number;
}

export function loadHostDraftBackup(): HostDraftBackupState {
  if (typeof window === 'undefined') {
    return { byDay: {}, day12Showcase: null, finalVault: null, updatedAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(HOST_DRAFT_BACKUP_KEY);
    if (!raw) {
      return { byDay: {}, day12Showcase: null, finalVault: null, updatedAt: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<HostDraftBackupState>;
    const byDay: Record<number, HostCheckpointDraft> = {};
    if (parsed.byDay && typeof parsed.byDay === 'object') {
      for (const [k, v] of Object.entries(parsed.byDay)) {
        const dayNum = Number(k);
        if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 12 && v && typeof v === 'object') {
          byDay[dayNum] = v as HostCheckpointDraft;
        }
      }
    }
    return {
      byDay,
      day12Showcase:
        parsed.day12Showcase && typeof parsed.day12Showcase === 'object'
          ? (parsed.day12Showcase as HostCheckpointDraft)
          : null,
      finalVault:
        parsed.finalVault && typeof parsed.finalVault === 'object'
          ? (parsed.finalVault as HostFinalVaultDraft)
          : null,
      ...(typeof parsed.birthdayDate === 'string' || parsed.birthdayDate === null
        ? { birthdayDate: parsed.birthdayDate }
        : {}),
      ...(parsed.countdownMode === '12-hour' || parsed.countdownMode === '12-day'
        ? { countdownMode: parsed.countdownMode }
        : {}),
      ...(typeof parsed.openingPhotoUrl === 'string' || parsed.openingPhotoUrl === null
        ? { openingPhotoUrl: parsed.openingPhotoUrl }
        : {}),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return { byDay: {}, day12Showcase: null, finalVault: null, updatedAt: 0 };
  }
}

export function saveHostDraftBackup(
  patch: Partial<{
    byDay: Record<number, HostCheckpointDraft>;
    day12Showcase: HostCheckpointDraft | null;
    finalVault: HostFinalVaultDraft | null;
    birthdayDate: string | null;
    countdownMode: CountdownMode;
    openingPhotoUrl: string | null;
  }>
): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadHostDraftBackup();
    const next: HostDraftBackupState = {
      byDay: patch.byDay ? { ...current.byDay, ...patch.byDay } : current.byDay,
      day12Showcase:
        'day12Showcase' in patch ? patch.day12Showcase ?? null : current.day12Showcase,
      finalVault:
        'finalVault' in patch ? patch.finalVault ?? null : current.finalVault,
      birthdayDate:
        'birthdayDate' in patch ? patch.birthdayDate : current.birthdayDate,
      countdownMode:
        'countdownMode' in patch ? patch.countdownMode : current.countdownMode,
      openingPhotoUrl:
        'openingPhotoUrl' in patch
          ? patch.openingPhotoUrl
          : current.openingPhotoUrl,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(HOST_DRAFT_BACKUP_KEY, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota/privacy errors
  }
}

export function removeHostDraftBackupDay(day: number): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadHostDraftBackup();
    const nextByDay = { ...current.byDay };
    delete nextByDay[day];
    const next: HostDraftBackupState = {
      ...current,
      byDay: nextByDay,
      ...(day === 12 ? { day12Showcase: null } : {}),
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(HOST_DRAFT_BACKUP_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export function clearHostDraftBackup(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(HOST_DRAFT_BACKUP_KEY);
  } catch {
    // Ignore storage error
  }
}
