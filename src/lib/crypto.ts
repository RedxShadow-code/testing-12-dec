/**
 * Real client-side encryption using Web Crypto PBKDF2 + AES-GCM-256.
 * Daily mystery content is never stored in plain text in the bundle;
 * entering the matching daily code derives the AES key to decrypt it.
 */

export type MysteryFormatType =
  | 'photo'
  | 'line'
  | 'voice'
  | 'trailer'
  | 'reel'
  | 'letter'
  | 'quiz';

export type ReelFilterPreset = 'kodak' | 'super8' | 'noir' | 'sunlit';

export interface MysteryPayload {
  day: number;
  type: MysteryFormatType;
  label: string;
  title: string;
  caption: string;
  mediaUrl?: string;
  // Open-When Wax Letter with typewriter reveal
  envelopePrompt?: string;
  letterSalutation?: string;
  letterBody?: string;
  letterSignoff?: string;
  letterPaperTint?: 'cream' | 'blush' | 'linen';
  // Custom Quiz / Personal Memory Riddle
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  quizHint?: string;
  quizSuccessNote?: string;
  // Video / 9:16 Reel presentation
  videoAspect?: '9:16' | '16:9' | 'auto';
  reelFilter?: ReelFilterPreset;
  // Connected 12-day journey
  requireMiniGame?: boolean;
  miniGamePromptOverride?: string;
  stampLabel?: string;
  clueFragment?: string;
}

export interface FinalVaultRewardPayload {
  rewardType: 'letter' | 'photo' | 'reel';
  title: string;
  body: string;
  mediaUrl?: string;
  signoff?: string;
}

export interface FinalVaultPublicConfig {
  enabled: boolean;
  unlockMode: 'all-stamps' | 'riddle-code';
  vaultTitle: string;
  vaultRiddlePrompt: string;
  encryptedReward?: EncryptedMystery | null;
  directReward?: FinalVaultRewardPayload | null;
}

export interface EncryptedMystery {
  day: number;
  salt: string;
  iv: string;
  ct: string;
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

async function deriveAesKey(code: string, salt: Uint8Array): Promise<CryptoKey> {
  const normalized = 'tfy:' + code.trim().toLowerCase();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(normalized),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMystery(
  code: string,
  payload: MysteryPayload
): Promise<EncryptedMystery> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(code, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(encoded)
  );
  return {
    day: payload.day,
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    ct: bytesToB64(new Uint8Array(ctBuf)),
  };
}

export async function decryptMystery(
  code: string,
  encrypted: EncryptedMystery
): Promise<MysteryPayload | null> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  try {
    const salt = b64ToBytes(encrypted.salt);
    const iv = b64ToBytes(encrypted.iv);
    const ct = b64ToBytes(encrypted.ct);
    const key = await deriveAesKey(code, salt);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ct)
    );
    const json = new TextDecoder().decode(plainBuf);
    return JSON.parse(json) as MysteryPayload;
  } catch {
    return null;
  }
}

const STORAGE_KEY_UNLOCKED = 'tfy-unlocked-payloads-v1';
const STORAGE_KEY_BROKEN_WAX = 'tfy-broken-wax-seals-v1';
const STORAGE_KEY_MOON_DIARY = 'tfy-moon-phase-diary-v1';
const STORAGE_KEY_SOLVED_QUIZZES = 'tfy-solved-quizzes-v1';
const STORAGE_KEY_COMPLETED_MINIGAMES = 'tfy-completed-minigames-v1';
const STORAGE_KEY_FINAL_VAULT_REWARD = 'tfy-final-vault-reward-v1';
const STORAGE_KEY_RESET_VERSION = 'tfy-reset-version-v1';
const STORAGE_KEY_CARD_RESET_VERSIONS = 'tfy-card-reset-versions-v1';
const STORAGE_KEY_WISH = 'tfy-birthday-wish-v1';
const STORAGE_KEY_REPLY = 'tfy-birthday-reply-v1';

export interface MoonDiaryEntry {
  text: string;
  updatedAt: number;
}

export function loadMoonDiary(): Record<number, MoonDiaryEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MOON_DIARY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<number, MoonDiaryEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const day = Number(k);
      if (
        Number.isFinite(day) &&
        v &&
        typeof v === 'object' &&
        typeof (v as MoonDiaryEntry).text === 'string'
      ) {
        clean[day] = {
          text: (v as MoonDiaryEntry).text,
          updatedAt:
            typeof (v as MoonDiaryEntry).updatedAt === 'number'
              ? (v as MoonDiaryEntry).updatedAt
              : Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveMoonDiary(map: Record<number, MoonDiaryEntry>): void {
  try {
    localStorage.setItem(STORAGE_KEY_MOON_DIARY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadBrokenWaxSeals(): Record<number, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BROKEN_WAX);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, boolean>;
  } catch {
    return {};
  }
}

export function saveBrokenWaxSeals(map: Record<number, boolean>): void {
  try {
    localStorage.setItem(STORAGE_KEY_BROKEN_WAX, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadUnlockedMap(): Record<number, MysteryPayload> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_UNLOCKED);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, MysteryPayload>;
  } catch {
    return {};
  }
}

export function saveUnlockedMap(map: Record<number, MysteryPayload>): void {
  try {
    localStorage.setItem(STORAGE_KEY_UNLOCKED, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadSolvedQuizDays(): Record<number, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SOLVED_QUIZZES);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, boolean>;
  } catch {
    return {};
  }
}

export function saveSolvedQuizDays(map: Record<number, boolean>): void {
  try {
    localStorage.setItem(STORAGE_KEY_SOLVED_QUIZZES, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadCompletedMiniGameDays(): Record<number, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_COMPLETED_MINIGAMES);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, boolean>;
  } catch {
    return {};
  }
}

export function saveCompletedMiniGameDays(map: Record<number, boolean>): void {
  try {
    localStorage.setItem(STORAGE_KEY_COMPLETED_MINIGAMES, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadFinalVaultReward(): FinalVaultRewardPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FINAL_VAULT_REWARD);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FinalVaultRewardPayload;
    if (!parsed || typeof parsed.title !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveFinalVaultReward(reward: FinalVaultRewardPayload | null): void {
  try {
    if (reward) {
      localStorage.setItem(STORAGE_KEY_FINAL_VAULT_REWARD, JSON.stringify(reward));
    } else {
      localStorage.removeItem(STORAGE_KEY_FINAL_VAULT_REWARD);
    }
  } catch {
    // Ignore
  }
}

export function clearUnlockedMap(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_UNLOCKED);
    localStorage.removeItem(STORAGE_KEY_BROKEN_WAX);
    localStorage.removeItem(STORAGE_KEY_MOON_DIARY);
    localStorage.removeItem(STORAGE_KEY_SOLVED_QUIZZES);
    localStorage.removeItem(STORAGE_KEY_COMPLETED_MINIGAMES);
    localStorage.removeItem(STORAGE_KEY_FINAL_VAULT_REWARD);
  } catch {
    // Ignore
  }
}

export function clearCardLocalProgress(day: number): void {
  try {
    const nextUnlocked = { ...loadUnlockedMap() };
    delete nextUnlocked[day];
    saveUnlockedMap(nextUnlocked);

    const nextWax = { ...loadBrokenWaxSeals() };
    delete nextWax[day];
    saveBrokenWaxSeals(nextWax);

    const nextQuizzes = { ...loadSolvedQuizDays() };
    delete nextQuizzes[day];
    saveSolvedQuizDays(nextQuizzes);

    const nextMini = { ...loadCompletedMiniGameDays() };
    delete nextMini[day];
    saveCompletedMiniGameDays(nextMini);
  } catch {
    // Ignore
  }
}

export function loadResetVersion(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RESET_VERSION);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function saveResetVersion(version: number): void {
  try {
    localStorage.setItem(STORAGE_KEY_RESET_VERSION, String(version));
  } catch {
    // Ignore
  }
}

export function loadCardResetVersions(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CARD_RESET_VERSIONS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCardResetVersions(map: Record<string, number>): void {
  try {
    localStorage.setItem(STORAGE_KEY_CARD_RESET_VERSIONS, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadSavedWish(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_WISH) || '';
  } catch {
    return '';
  }
}

export function saveWish(wish: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_WISH, wish);
  } catch {
    // Ignore
  }
}

export function loadSavedReply(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_REPLY) || '';
  } catch {
    return '';
  }
}

export function saveReply(reply: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_REPLY, reply);
  } catch {
    // Ignore
  }
}
