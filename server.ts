import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Confined server-side data store
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'admin-store.json');
const MEDIA_DIR = path.resolve(DATA_DIR, 'media');
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}
if (!MEDIA_DIR.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid media directory configuration.');
}

interface StoredEncryptedMystery {
  day: number;
  salt: string;
  iv: string;
  ct: string;
}

interface StoredSticker {
  id: string;
  label: string;
  dataUrl: string;
  style?: 'diecut' | 'raw' | 'circle';
  createdAt: number;
}

interface StoredDeskBackground {
  presetId: 'classic' | 'wood' | 'velvet' | 'parchment' | 'custom';
  label: string;
  baseColor: string;
  tileDataUrl?: string;
  cssSize?: string;
  updatedAt: number;
}

interface StoredMailboxMessage {
  id: string;
  sender: string;
  title: string;
  body: string;
  revealed: boolean;
  createdAt: number;
  updatedAt: number;
}

interface StoredGuestbookNote {
  id: string;
  author: string;
  note: string;
  signatureDataUrl: string;
  inkColor: string;
  createdAt: number;
  seenByHost?: boolean;
  hostSeenAt?: number | null;
}

type StoredFormatType =
  | 'photo'
  | 'line'
  | 'voice'
  | 'trailer'
  | 'reel'
  | 'letter'
  | 'quiz';

interface StoredDay12Showcase {
  mode: 'public' | 'code';
  type: StoredFormatType;
  title: string;
  caption: string;
  mediaUrl?: string;
  envelopePrompt?: string;
  letterSalutation?: string;
  letterBody?: string;
  letterSignoff?: string;
  letterPaperTint?: 'cream' | 'blush' | 'linen';
  quizQuestion?: string;
  quizOptions?: string[];
  quizCorrectIndex?: number;
  quizHint?: string;
  quizSuccessNote?: string;
  videoAspect?: '9:16' | '16:9' | 'auto';
  reelFilter?: 'kodak' | 'super8' | 'noir' | 'sunlit';
  requireMiniGame?: boolean;
  miniGamePromptOverride?: string;
  stampLabel?: string;
  clueFragment?: string;
  updatedAt: number;
}

interface StoredFinalVault {
  enabled: boolean;
  unlockMode: 'all-stamps' | 'riddle-code';
  vaultTitle: string;
  vaultRiddlePrompt: string;
  rewardType: 'letter' | 'photo' | 'reel';
  rewardTitle: string;
  rewardBody: string;
  rewardMediaUrl?: string;
  rewardSignoff?: string;
  encryptedReward?: StoredEncryptedMystery | null;
  updatedAt: number;
}

interface StoredPublicUnlock {
  day: number;
  payload: Record<string, unknown>;
  unlockedAt: number;
}

interface StoredCheckpointActivity {
  day: number;
  cardTitle: string;
  cardType: string;
  unlockedByCode: boolean;
  unlockMethod: 'code' | 'public' | 'none';
  unlockedAt: number | null;
  sealBroken: boolean;
  sealBrokenAt: number | null;
  seenByVisitor: boolean;
  firstSeenAt: number | null;
  lastSeenAt: number | null;
  viewCount: number;
  updatedAt: number;
}

interface StoredGuestbookActivity {
  noteId: string;
  author: string;
  seenByVisitor: boolean;
  firstSeenAt: number;
  lastSeenAt: number;
  viewCount: number;
  updatedAt: number;
}

interface StoredInsideMedia {
  slotId: string;
  category:
    | 'hero_clips'
    | 'photo_table'
    | 'timeline'
    | 'carousel'
    | 'magazine'
    | 'chambers'
    | 'foodie'
    | 'cafe_menu'
    | 'qa_notes'
    | 'legal_fir';
  kind: 'photo' | 'video' | 'text';
  mediaUrl: string;
  tag?: string;
  title?: string;
  caption?: string;
  extra?: string;
  isPublic: boolean;
  updatedAt: number;
}

type StoredMediaUsageTag = 'Road Day' | 'Birthday Film' | 'General Gallery';

interface StoredMediaLibraryAsset {
  id: string;
  kind: 'photo' | 'video';
  mediaUrl: string;
  title: string;
  usageTags: StoredMediaUsageTag[];
  customTag?: string;
  notes?: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: number;
  updatedAt: number;
}

interface AdminStore {
  adminPasscodeHash: string | null;
  tokenVersion: number;
  checkpointOverrides: Record<string, StoredEncryptedMystery>;
  publicUnlocks: Record<string, StoredPublicUnlock>;
  checkpointActivity: Record<string, StoredCheckpointActivity>;
  guestbookActivity: Record<string, StoredGuestbookActivity>;
  cardResetVersions: Record<string, number>;
  customStickers: StoredSticker[];
  resetVersion: number;
  deskBackground: StoredDeskBackground | null;
  mailboxMessages: StoredMailboxMessage[];
  guestbookNotes: StoredGuestbookNote[];
  customInkColor: string;
  nebulaColor: string;
  birthdayDate: string | null;
  countdownMode: '12-hour' | '12-day';
  day12Showcase: StoredDay12Showcase | null;
  finalVault: StoredFinalVault | null;
  midnightWishEnabled: boolean;
  guestbookLocked: boolean;
  journalLocked: boolean;
  mainFilmUnlocked: boolean;
  openingPhotoUrl: string | null;
  insideMedia: Record<string, StoredInsideMedia>;
  mediaLibrary: Record<string, StoredMediaLibraryAsset>;
  hostDrafts: Record<string, unknown>;
}

const DEFAULT_STORE: AdminStore = {
  adminPasscodeHash: null,
  tokenVersion: 1,
  checkpointOverrides: {},
  publicUnlocks: {},
  checkpointActivity: {},
  guestbookActivity: {},
  cardResetVersions: {},
  customStickers: [],
  resetVersion: 1,
  deskBackground: null,
  mailboxMessages: [],
  guestbookNotes: [],
  customInkColor: '#0a0a0a',
  nebulaColor: '#ffffff',
  birthdayDate: null,
  countdownMode: '12-hour',
  day12Showcase: null,
  finalVault: null,
  midnightWishEnabled: false,
  guestbookLocked: true,
  journalLocked: true,
  mainFilmUnlocked: false,
  openingPhotoUrl: null,
  insideMedia: {},
  mediaLibrary: {},
  hostDrafts: {},
};

function readStore(): AdminStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { ...DEFAULT_STORE };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminStore>;
    return {
      adminPasscodeHash:
        typeof parsed.adminPasscodeHash === 'string'
          ? parsed.adminPasscodeHash
          : null,
      tokenVersion:
        typeof parsed.tokenVersion === 'number' &&
        Number.isInteger(parsed.tokenVersion) &&
        parsed.tokenVersion >= 1
          ? parsed.tokenVersion
          : 1,
      checkpointOverrides:
        parsed.checkpointOverrides && typeof parsed.checkpointOverrides === 'object'
          ? parsed.checkpointOverrides
          : {},
      publicUnlocks:
        parsed.publicUnlocks && typeof parsed.publicUnlocks === 'object'
          ? parsed.publicUnlocks
          : {},
      checkpointActivity:
        parsed.checkpointActivity && typeof parsed.checkpointActivity === 'object'
          ? parsed.checkpointActivity
          : {},
      guestbookActivity:
        parsed.guestbookActivity && typeof parsed.guestbookActivity === 'object'
          ? parsed.guestbookActivity
          : {},
      cardResetVersions:
        parsed.cardResetVersions && typeof parsed.cardResetVersions === 'object'
          ? parsed.cardResetVersions
          : {},
      customStickers: Array.isArray(parsed.customStickers)
        ? parsed.customStickers
        : [],
      resetVersion:
        typeof parsed.resetVersion === 'number' && parsed.resetVersion > 0
          ? parsed.resetVersion
          : 1,
      deskBackground:
        parsed.deskBackground && typeof parsed.deskBackground === 'object'
          ? parsed.deskBackground
          : null,
      mailboxMessages: Array.isArray(parsed.mailboxMessages)
        ? parsed.mailboxMessages
        : [],
      guestbookNotes: Array.isArray(parsed.guestbookNotes)
        ? parsed.guestbookNotes.map((g) => ({
            ...g,
            seenByHost: Boolean(g?.seenByHost),
            hostSeenAt:
              typeof g?.hostSeenAt === 'number' &&
              Number.isFinite(g.hostSeenAt) &&
              g.hostSeenAt > 0
                ? g.hostSeenAt
                : null,
          }))
        : [],
      customInkColor:
        typeof parsed.customInkColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(parsed.customInkColor)
          ? parsed.customInkColor
          : '#0a0a0a',
      nebulaColor:
        typeof parsed.nebulaColor === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(parsed.nebulaColor)
          ? parsed.nebulaColor
          : '#ffffff',
      birthdayDate:
        typeof parsed.birthdayDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(parsed.birthdayDate)
          ? parsed.birthdayDate
          : null,
      countdownMode: '12-hour',
      day12Showcase:
        parsed.day12Showcase && typeof parsed.day12Showcase === 'object'
          ? parsed.day12Showcase
          : null,
      finalVault:
        parsed.finalVault && typeof parsed.finalVault === 'object'
          ? parsed.finalVault
          : null,
      midnightWishEnabled: Boolean(parsed.midnightWishEnabled),
      guestbookLocked:
        typeof parsed.guestbookLocked === 'boolean'
          ? parsed.guestbookLocked
          : true,
      journalLocked:
        typeof parsed.journalLocked === 'boolean'
          ? parsed.journalLocked
          : true,
      mainFilmUnlocked: Boolean(parsed.mainFilmUnlocked),
      openingPhotoUrl:
        typeof parsed.openingPhotoUrl === 'string' && parsed.openingPhotoUrl.trim()
          ? parsed.openingPhotoUrl.trim()
          : null,
      insideMedia:
        parsed.insideMedia && typeof parsed.insideMedia === 'object'
          ? parsed.insideMedia
          : {},
      mediaLibrary:
        parsed.mediaLibrary && typeof parsed.mediaLibrary === 'object'
          ? parsed.mediaLibrary
          : {},
      hostDrafts:
        parsed.hostDrafts && typeof parsed.hostDrafts === 'object'
          ? parsed.hostDrafts
          : {},
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

function writeStore(next: AdminStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = path.resolve(DATA_DIR, `admin-store.${process.pid}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary store path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

// Ephemeral in-memory fallback session secret if ADMIN_SESSION_SECRET is not set
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const ADMIN_COOKIE_NAME = 'tfy_admin_jwt';
const JWT_ISSUER = 'table-no-27';
const JWT_SUBJECT = 'host-admin';
const HOST_ADMIN_EMAIL = 'scquanta@gmail.com';
const HOST_ADMIN_EMAILS = new Set(['scquanta@gmail.com', 'lofiboy468@gmail.com', 'fsktehrsulyudul@gmail.com']);
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function resolveFirebaseProjectId(): string {
  const envId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  if (envId) return envId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: unknown;
      };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore parse error; verifyFirebaseHostIdToken will return explicit 500
  }
  return '';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null =
  null;

async function fetchGoogleFirebaseCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedFirebaseCerts &&
    cachedFirebaseCerts.expiresAt > now
  ) {
    return cachedFirebaseCerts.certs;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(FIREBASE_CERTS_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Cert endpoint returned ${res.status}`);
    }
    const certs = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') || '';
    const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
    const ttlMs =
      Number.isFinite(maxAgeSec) && maxAgeSec > 0
        ? Math.min(maxAgeSec * 1000, 6 * 60 * 60 * 1000)
        : 3600 * 1000;
    cachedFirebaseCerts = { certs, expiresAt: now + ttlMs };
    return certs;
  } finally {
    clearTimeout(timer);
  }
}

type FirebaseVerifyResult =
  | { ok: true; uid: string; email: string }
  | { ok: false; status: number; error: string };

async function verifyFirebaseHostIdToken(
  idToken: unknown
): Promise<FirebaseVerifyResult> {
  if (!FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      status: 500,
      error: 'Firebase project configuration is missing on the server.',
    };
  }
  if (typeof idToken !== 'string' || !idToken.trim()) {
    return {
      ok: false,
      status: 401,
      error: `Sign up / sign in with verified Host Gmail (${HOST_ADMIN_EMAIL}) first, then enter your Host Code.`,
    };
  }

  const parts = idToken.trim().split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid Google sign-in token. Please sign in with Gmail again.',
    };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: unknown; kid?: unknown };
  let payload: {
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    email_verified?: unknown;
  };
  try {
    header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8')
    ) as { alg?: unknown; kid?: unknown };
    payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as typeof payload;
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'Malformed Google sign-in token. Please sign in with Gmail again.',
    };
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return {
      ok: false,
      status: 401,
      error: 'Unsupported Google sign-in token. Please sign in with Gmail again.',
    };
  }

  let certs: Record<string, string>;
  try {
    certs = await fetchGoogleFirebaseCerts(false);
    if (!certs[header.kid]) {
      certs = await fetchGoogleFirebaseCerts(true);
    }
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Could not verify Google sign-in right now. Please try again.',
    };
  }

  const certPem = certs[header.kid];
  if (typeof certPem !== 'string' || !certPem.includes('BEGIN CERTIFICATE')) {
    return {
      ok: false,
      status: 401,
      error: 'Google sign-in key expired. Please sign in with Gmail again.',
    };
  }

  let sigValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    sigValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  } catch {
    sigValid = false;
  }
  if (!sigValid) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid Google sign-in signature. Please sign in with Gmail again.',
    };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300)
  ) {
    return {
      ok: false,
      status: 401,
      error: 'Google sign-in session expired. Please sign in with Gmail again.',
    };
  }

  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (payload.email_verified !== true || !email.includes('@')) {
    return {
      ok: false,
      status: 403,
      error: 'Please sign in with a verified Gmail / Google account first.',
    };
  }

  return { ok: true, uid: payload.sub, email };
}

interface ServerSessionRecord {
  sid: string;
  tokenVersion: number;
  authMethod: 'env-passcode' | 'scrypt-hash';
  googleEmail: string;
  createdAt: number;
  expiresAt: number;
  lastSeenAt: number;
}

const activeSessions = new Map<string, ServerSessionRecord>();

function pruneActiveSessions(now: number): void {
  for (const [sid, rec] of activeSessions.entries()) {
    if (rec.expiresAt <= now) {
      activeSessions.delete(sid);
    }
  }
  while (activeSessions.size >= 200) {
    const oldestKey = activeSessions.keys().next().value;
    if (!oldestKey) break;
    activeSessions.delete(oldestKey);
  }
}

function getEnvPasscode(): string {
  const raw = (process.env.ADMIN_PASSCODE || '').trim();
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function validateNewPasscodeStrength(passcode: string): string | null {
  if (passcode.length < 8 || passcode.length > 128) {
    return 'Choose a host passcode between 8 and 128 characters.';
  }
  const hasLetter = /[a-zA-Z]/.test(passcode);
  const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(passcode);
  if (!hasLetter || !hasDigitOrSymbol) {
    return 'Include both letters and at least one number or symbol in your host passcode.';
  }
  const lower = passcode.toLowerCase();
  if (
    /^(.)\1+$/.test(lower) ||
    ['password', 'password1', '12345678', 'qwerty12', 'admin123'].includes(lower)
  ) {
    return 'Avoid common or repeating passcodes.';
  }
  return null;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeComparePlain(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function createServerAdminSession(
  tokenVersion: number,
  authMethod: 'env-passcode' | 'scrypt-hash',
  googleEmail: string
): { token: string; expiresAt: number; session: ServerSessionRecord } {
  const now = Date.now();
  pruneActiveSessions(now);
  const expiresAt = now + SESSION_TTL_MS;
  const sid = crypto.randomBytes(16).toString('hex');
  const session: ServerSessionRecord = {
    sid,
    tokenVersion,
    authMethod,
    googleEmail,
    createdAt: now,
    expiresAt,
    lastSeenAt: now,
  };
  activeSessions.set(sid, session);

  const iatSec = Math.floor(now / 1000);
  const expSec = Math.floor(expiresAt / 1000);

  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    'utf8'
  ).toString('base64url');

  const payloadB64 = Buffer.from(
    JSON.stringify({
      iss: JWT_ISSUER,
      sub: JWT_SUBJECT,
      role: 'admin',
      sid,
      ver: tokenVersion,
      jti: crypto.randomBytes(8).toString('hex'),
      iat: iatSec,
      nbf: iatSec,
      exp: expSec,
    }),
    'utf8'
  ).toString('base64url');

  const signingInput = `${headerB64}.${payloadB64}`;
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(signingInput)
    .digest('base64url');

  return { token: `${signingInput}.${sigB64}`, expiresAt, session };
}

function verifyAdminJwt(
  token: string,
  expectedTokenVersion: number
): ServerSessionRecord | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;
  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(signingInput)
      .digest('base64url');
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8')
    ) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as {
      iss?: string;
      sub?: string;
      role?: string;
      sid?: string;
      ver?: number;
      iat?: number;
      nbf?: number;
      exp?: number;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      decoded.iss !== JWT_ISSUER ||
      decoded.sub !== JWT_SUBJECT ||
      decoded.role !== 'admin' ||
      typeof decoded.sid !== 'string' ||
      decoded.ver !== expectedTokenVersion ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= nowSec ||
      (typeof decoded.nbf === 'number' && decoded.nbf > nowSec + 30)
    ) {
      return null;
    }

    const session = activeSessions.get(decoded.sid);
    if (
      !session ||
      session.tokenVersion !== expectedTokenVersion ||
      session.expiresAt <= Date.now() ||
      !session.googleEmail ||
      session.googleEmail.length > 160
    ) {
      if (session) activeSessions.delete(decoded.sid);
      return null;
    }

    session.lastSeenAt = Date.now();
    return session;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractAdminToken(req: Request): {
  token: string | null;
  source: 'bearer' | 'cookie' | null;
} {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const bearer = auth.slice(7).trim();
    if (bearer) return { token: bearer, source: 'bearer' };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME]?.trim();
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return { token: null, source: null };
}

function isRequestHttps(req: Request): boolean {
  const forwardedProto = (req.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function setAdminSessionCookie(req: Request, res: Response, jwt: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(jwt)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isRequestHttps(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isRequestHttps(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

interface AdminRequest extends Request {
  adminSession?: ServerSessionRecord;
}

function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  const { token, source } = extractAdminToken(req);
  const store = readStore();
  const session = token ? verifyAdminJwt(token, store.tokenVersion) : null;
  if (!session) {
    if (source === 'cookie') {
      clearAdminSessionCookie(req, res);
    }
    res.status(401).json({ error: 'Host authentication required.' });
    return;
  }
  req.adminSession = session;
  next();
}

// Bounded in-memory rate limit for auth & submission endpoints
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function pruneRateLimitMap(now: number): void {
  if (authAttempts.size < 500) return;
  for (const [k, v] of authAttempts.entries()) {
    if (v.resetAt <= now) {
      authAttempts.delete(k);
    }
  }
  while (authAttempts.size >= 2000) {
    const oldestKey = authAttempts.keys().next().value;
    if (!oldestKey) break;
    authAttempts.delete(oldestKey);
  }
}

function isAuthRateLimited(key: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    return { limited: false, retryAfterSec: 0 };
  }
  if (entry.count >= 5) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

function recordFailedAuthAttempt(key: string): void {
  const now = Date.now();
  pruneRateLimitMap(now);
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function checkAuthRateLimit(key: string, maxRequests = 15): boolean {
  const now = Date.now();
  pruneRateLimitMap(now);
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function clearAuthRateLimit(ip: string): void {
  authAttempts.delete(ip);
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !h ||
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.startsWith('fe80:') ||
    h.startsWith('fc') ||
    h.startsWith('fd')
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function sanitizeSafeMediaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('..') &&
    !/[\r\n\t\s<>]/.test(trimmed) &&
    trimmed.length <= 300
  ) {
    return trimmed;
  }

  if (
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= 450_000
  ) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 2048) {
    try {
      const parsed = new URL(trimmed);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        !parsed.username &&
        !parsed.password &&
        !isPrivateOrLoopbackHost(parsed.hostname)
      ) {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }

  return null;
}

function isValidBase64Chunk(val: unknown, maxLen = 12000): val is string {
  return (
    typeof val === 'string' &&
    val.length > 0 &&
    val.length <= maxLen &&
    /^[A-Za-z0-9+/=]+$/.test(val)
  );
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.json({ limit: '5mb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Built-in gzip compression for JSON API payloads when client supports it
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/') || req.path.startsWith('/api/media/')) {
      next();
      return;
    }
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(acceptEnc)) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const jsonStr = JSON.stringify(body);
      if (!jsonStr || jsonStr.length < 1024) {
        return origJson(body);
      }
      zlib.gzip(Buffer.from(jsonStr, 'utf8'), (err, compressed) => {
        if (err || res.headersSent) {
          if (!res.headersSent) origJson(body);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        res.end(compressed);
      });
      return res;
    }) as Response['json'];
    next();
  });

  app.use('/api/admin', (req, res, next) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private'
    );
    res.setHeader('Pragma', 'no-cache');

    if (
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      req.method !== 'OPTIONS'
    ) {
      const origin = req.headers.origin;
      const expectedHost = (
        req.get('x-forwarded-host') ||
        req.get('host') ||
        ''
      )
        .split(',')[0]
        .trim()
        .toLowerCase();

      if (origin) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          if (expectedHost && originHost !== expectedHost) {
            res.status(403).json({ error: 'Cross-origin host requests are blocked.' });
            return;
          }
        } catch {
          res.status(403).json({ error: 'Invalid request origin.' });
          return;
        }
      } else {
        // When cookie-authenticated without Origin, require explicit custom request header
        const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
        const hasCookie = Boolean(parseCookies(req.headers.cookie)[ADMIN_COOKIE_NAME]);
        const hasXrw = Boolean(req.get('x-requested-with'));
        if (hasCookie && !hasBearer && !hasXrw) {
          res.status(403).json({ error: 'Missing required CSRF verification header.' });
          return;
        }
      }
    }
    next();
  });

  // Public media streaming with HTTP Range support for uploaded video clips
  app.get('/api/media/:filename', (req, res) => {
    const filename = String(req.params.filename || '').trim();
    if (!/^[a-f0-9-]{36}\.(mp4|webm|mov)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    const resolved = path.resolve(MEDIA_DIR, filename);
    if (!resolved.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media clip not found.' });
      return;
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      res.status(404).json({ error: 'Media clip not found.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.webm'
        ? 'video/webm'
        : ext === '.mov'
        ? 'video/quicktime'
        : 'video/mp4';
    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/i.exec(range.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const start = Number(match[1]);
      const requestedEnd = match[2] ? Number(match[2]) : fileSize - 1;
      const end = Math.min(fileSize - 1, requestedEnd);
      if (start >= fileSize || start > end || Number.isNaN(start) || Number.isNaN(end)) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      fs.createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(fileSize));
    fs.createReadStream(resolved).pipe(res);
  });

  // Public state: encrypted checkpoint overrides, stickers, deskBackground, revealed mailbox letters, guestbook notes, ink color, nebula color, birthdayDate, public Day 12 reveal, final vault config, and resetVersion
  app.get('/api/public-state', (_req, res) => {
    const store = readStore();
    const d12 = store.day12Showcase;
    const day12Public =
      d12?.mode === 'public'
        ? {
            day: 12,
            type: d12.type,
            label: 'Hour 12',
            title: d12.title,
            caption: d12.caption,
            ...(d12.mediaUrl ? { mediaUrl: d12.mediaUrl } : {}),
            ...(d12.envelopePrompt ? { envelopePrompt: d12.envelopePrompt } : {}),
            ...(d12.letterSalutation ? { letterSalutation: d12.letterSalutation } : {}),
            ...(d12.letterBody ? { letterBody: d12.letterBody } : {}),
            ...(d12.letterSignoff ? { letterSignoff: d12.letterSignoff } : {}),
            ...(d12.letterPaperTint ? { letterPaperTint: d12.letterPaperTint } : {}),
            ...(d12.quizQuestion ? { quizQuestion: d12.quizQuestion } : {}),
            ...(Array.isArray(d12.quizOptions) ? { quizOptions: d12.quizOptions } : {}),
            ...(typeof d12.quizCorrectIndex === 'number'
              ? { quizCorrectIndex: d12.quizCorrectIndex }
              : {}),
            ...(d12.quizHint ? { quizHint: d12.quizHint } : {}),
            ...(d12.quizSuccessNote ? { quizSuccessNote: d12.quizSuccessNote } : {}),
            ...(d12.videoAspect ? { videoAspect: d12.videoAspect } : {}),
            ...(d12.reelFilter ? { reelFilter: d12.reelFilter } : {}),
            ...(typeof d12.requireMiniGame === 'boolean'
              ? { requireMiniGame: d12.requireMiniGame }
              : {}),
            ...(d12.miniGamePromptOverride
              ? { miniGamePromptOverride: d12.miniGamePromptOverride }
              : {}),
            ...(d12.stampLabel ? { stampLabel: d12.stampLabel } : {}),
            ...(d12.clueFragment ? { clueFragment: d12.clueFragment } : {}),
          }
        : null;
    const day12Mode =
      store.day12Showcase?.mode ??
      (store.checkpointOverrides['12'] ? 'code' : 'unset');

    const fv = store.finalVault;
    const finalVaultPublic = fv?.enabled
      ? {
          enabled: true,
          unlockMode: fv.unlockMode,
          vaultTitle: fv.vaultTitle,
          vaultRiddlePrompt: fv.vaultRiddlePrompt,
          encryptedReward:
            fv.unlockMode === 'riddle-code' ? fv.encryptedReward ?? null : null,
          directReward:
            fv.unlockMode === 'all-stamps'
              ? {
                  rewardType: fv.rewardType,
                  title: fv.rewardTitle,
                  body: fv.rewardBody,
                  ...(fv.rewardMediaUrl ? { mediaUrl: fv.rewardMediaUrl } : {}),
                  ...(fv.rewardSignoff ? { signoff: fv.rewardSignoff } : {}),
                }
              : null,
        }
      : null;

    const guestbookLocked = Boolean(store.guestbookLocked);

    res.json({
      checkpointOverrides: Object.values(store.checkpointOverrides),
      publicUnlocks: Object.values(store.publicUnlocks),
      cardResetVersions: store.cardResetVersions,
      customStickers: store.customStickers,
      resetVersion: store.resetVersion,
      deskBackground: store.deskBackground ?? null,
      publicMailbox: store.mailboxMessages.filter((m) => m.revealed),
      guestbookNotes: guestbookLocked ? [] : store.guestbookNotes,
      guestbookCount: store.guestbookNotes.length,
      customInkColor: store.customInkColor,
      nebulaColor: store.nebulaColor,
      birthdayDate: store.birthdayDate,
      countdownMode: store.countdownMode,
      day12Public,
      day12Mode,
      finalVaultPublic,
      midnightWishEnabled: Boolean(store.midnightWishEnabled),
      guestbookLocked,
      journalLocked: Boolean(store.journalLocked),
      mainFilmUnlocked: Boolean(store.mainFilmUnlocked),
      openingPhotoUrl: store.openingPhotoUrl ?? null,
      insideMedia: Object.values(store.insideMedia ?? {}),
    });
  });

  // Publish globally unlocked checkpoint payload once recipient solves its code
  app.post('/api/public-unlocks/:day', (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(`pub-unlock:${ip}`, 30)) {
      res.status(429).json({ error: 'Too many unlock requests. Please wait a moment.' });
      return;
    }

    const day = Number(req.params.day);
    if (!Number.isInteger(day) || day < 1 || day > 12) {
      res.status(400).json({ error: 'Checkpoint hour must be an integer between 1 and 12.' });
      return;
    }

    const store = readStore();

    const raw = req.body?.payload as Record<string, unknown> | undefined;
    if (!raw || typeof raw !== 'object') {
      res.status(400).json({ error: 'Invalid unlocked payload.' });
      return;
    }

    const allowedTypes = [
      'photo',
      'line',
      'voice',
      'trailer',
      'reel',
      'letter',
      'quiz',
    ] as const;
    const type: StoredFormatType =
      typeof raw.type === 'string' &&
      (allowedTypes as readonly string[]).includes(raw.type)
        ? (raw.type as StoredFormatType)
        : 'letter';

    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

    let safeMediaUrl: string | undefined;
    if (typeof raw.mediaUrl === 'string' && raw.mediaUrl.trim()) {
      const checked = sanitizeSafeMediaUrl(raw.mediaUrl);
      if (checked) safeMediaUrl = checked;
    }

    const quizOptions = Array.isArray(raw.quizOptions)
      ? raw.quizOptions
          .filter((o): o is string => typeof o === 'string')
          .map((o) => o.trim().slice(0, 120))
          .filter(Boolean)
          .slice(0, 4)
      : undefined;

    const sanitizedPayload: Record<string, unknown> = {
      day,
      type,
      label: clean(raw.label, 40) || `Hour ${day}`,
      title: clean(raw.title, 160) || `Checkpoint ${day}`,
      caption: clean(raw.caption, 1000) || `Unlocked memory for checkpoint ${day}.`,
      ...(safeMediaUrl ? { mediaUrl: safeMediaUrl } : {}),
      ...(clean(raw.envelopePrompt, 160)
        ? { envelopePrompt: clean(raw.envelopePrompt, 160) }
        : {}),
      ...(clean(raw.letterSalutation, 120)
        ? { letterSalutation: clean(raw.letterSalutation, 120) }
        : {}),
      ...(clean(raw.letterBody, 6500)
        ? { letterBody: clean(raw.letterBody, 6500) }
        : {}),
      ...(clean(raw.letterSignoff, 120)
        ? { letterSignoff: clean(raw.letterSignoff, 120) }
        : {}),
      ...(raw.letterPaperTint === 'blush' ||
      raw.letterPaperTint === 'linen' ||
      raw.letterPaperTint === 'cream'
        ? { letterPaperTint: raw.letterPaperTint }
        : {}),
      ...(clean(raw.quizQuestion, 300)
        ? { quizQuestion: clean(raw.quizQuestion, 300) }
        : {}),
      ...(quizOptions && quizOptions.length > 0 ? { quizOptions } : {}),
      ...(typeof raw.quizCorrectIndex === 'number' &&
      Number.isInteger(raw.quizCorrectIndex) &&
      raw.quizCorrectIndex >= 0 &&
      raw.quizCorrectIndex <= 3
        ? { quizCorrectIndex: raw.quizCorrectIndex }
        : {}),
      ...(clean(raw.quizHint, 240)
        ? { quizHint: clean(raw.quizHint, 240) }
        : {}),
      ...(clean(raw.quizSuccessNote, 700)
        ? { quizSuccessNote: clean(raw.quizSuccessNote, 700) }
        : {}),
      ...(raw.videoAspect === '9:16' ||
      raw.videoAspect === '16:9' ||
      raw.videoAspect === 'auto'
        ? { videoAspect: raw.videoAspect }
        : {}),
      ...(raw.reelFilter === 'kodak' ||
      raw.reelFilter === 'super8' ||
      raw.reelFilter === 'noir' ||
      raw.reelFilter === 'sunlit'
        ? { reelFilter: raw.reelFilter }
        : {}),
      ...(typeof raw.requireMiniGame === 'boolean'
        ? { requireMiniGame: raw.requireMiniGame }
        : {}),
      ...(clean(raw.miniGamePromptOverride, 200)
        ? { miniGamePromptOverride: clean(raw.miniGamePromptOverride, 200) }
        : {}),
      ...(clean(raw.stampLabel, 60)
        ? { stampLabel: clean(raw.stampLabel, 60) }
        : {}),
      ...(clean(raw.clueFragment, 200)
        ? { clueFragment: clean(raw.clueFragment, 200) }
        : {}),
    };

    const key = String(day);
    const existingUnlock = store.publicUnlocks[key];
    let dirty = false;
    if (!existingUnlock) {
      store.publicUnlocks[key] = {
        day,
        payload: sanitizedPayload,
        unlockedAt: Date.now(),
      };
      dirty = true;
    }

    const now = Date.now();
    const prevAct = store.checkpointActivity[key];
    if (!prevAct || !prevAct.unlockedByCode) {
      store.checkpointActivity[key] = {
        day,
        cardTitle: String(sanitizedPayload.title || prevAct?.cardTitle || `Hour ${day}`),
        cardType: String(sanitizedPayload.type || prevAct?.cardType || 'letter'),
        unlockedByCode: true,
        unlockMethod: 'code',
        unlockedAt: prevAct?.unlockedAt ?? now,
        sealBroken: prevAct?.sealBroken ?? false,
        sealBrokenAt: prevAct?.sealBrokenAt ?? null,
        seenByVisitor: prevAct?.seenByVisitor ?? false,
        firstSeenAt: prevAct?.firstSeenAt ?? null,
        lastSeenAt: prevAct?.lastSeenAt ?? null,
        viewCount: prevAct?.viewCount ?? 0,
        updatedAt: now,
      };
      dirty = true;
    }
    if (dirty) {
      writeStore(store);
    }

    res.json({
      ok: true,
      unlock: store.publicUnlocks[key],
    });
  });

  // Record visitor checkpoint unlock / wax-seal open / view telemetry for Host Admin Panel
  app.post('/api/checkpoint-activity/:day', (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(`cp-activity:${ip}`, 60)) {
      res.status(429).json({ error: 'Too many activity updates. Please wait a moment.' });
      return;
    }

    const day = Number(req.params.day);
    if (!Number.isInteger(day) || day < 1 || day > 12) {
      res.status(400).json({ error: 'Checkpoint hour must be an integer between 1 and 12.' });
      return;
    }

    const rawEvent = typeof req.body?.event === 'string' ? req.body.event : '';
    if (!['unlock', 'seal-broken', 'view', 'public-open'].includes(rawEvent)) {
      res.status(400).json({ error: 'Invalid checkpoint activity event.' });
      return;
    }
    const event = rawEvent as 'unlock' | 'seal-broken' | 'view' | 'public-open';

    const store = readStore();
    const key = String(day);

    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

    const now = Date.now();
    const prev = store.checkpointActivity[key];
    const cardTitle =
      clean(req.body?.title, 160) || prev?.cardTitle || `Hour ${day}`;
    const cardType = clean(req.body?.type, 24) || prev?.cardType || '';
    const requestedMethod =
      req.body?.method === 'code' || req.body?.method === 'public'
        ? (req.body.method as 'code' | 'public')
        : undefined;

    const unlockedByCode =
      Boolean(prev?.unlockedByCode) ||
      event === 'unlock' ||
      requestedMethod === 'code';

    const unlockMethod: 'code' | 'public' | 'none' =
      prev?.unlockMethod === 'code' || unlockedByCode
        ? 'code'
        : event === 'public-open' || requestedMethod === 'public'
        ? 'public'
        : prev?.unlockMethod ?? 'none';

    const isViewEvent =
      event === 'seal-broken' || event === 'view' || event === 'public-open';

    const nextActivity: StoredCheckpointActivity = {
      day,
      cardTitle,
      cardType,
      unlockedByCode,
      unlockMethod,
      unlockedAt:
        prev?.unlockedAt ?? (unlockedByCode ? now : null),
      sealBroken: Boolean(prev?.sealBroken) || isViewEvent,
      sealBrokenAt:
        prev?.sealBrokenAt ?? (isViewEvent ? now : null),
      seenByVisitor: Boolean(prev?.seenByVisitor) || isViewEvent,
      firstSeenAt:
        prev?.firstSeenAt ?? (isViewEvent ? now : null),
      lastSeenAt: isViewEvent ? now : prev?.lastSeenAt ?? null,
      viewCount: isViewEvent
        ? Math.min(10000, (prev?.viewCount ?? 0) + 1)
        : prev?.viewCount ?? 0,
      updatedAt: now,
    };

    store.checkpointActivity[key] = nextActivity;
    writeStore(store);

    res.json({
      ok: true,
      activity: nextActivity,
    });
  });

  // Admin auth status (verifies JWT + active server-side session from Bearer or HttpOnly cookie)
  app.get('/api/admin/status', (req, res) => {
    const store = readStore();
    const envPasscode = getEnvPasscode();
    const usingEnvPasscode = envPasscode.length > 0;
    const needsSetup = !usingEnvPasscode && !store.adminPasscodeHash;
    const { token, source } = extractAdminToken(req);
    const session = token ? verifyAdminJwt(token, store.tokenVersion) : null;
    if (!session && source === 'cookie') {
      clearAdminSessionCookie(req, res);
    }
    res.json({
      needsSetup,
      usingEnvPasscode,
      authenticated: Boolean(session),
      session: session
        ? {
            sid: session.sid.slice(0, 8),
            createdAt: session.createdAt,
            expiresAt: session.expiresAt,
            lastSeenAt: session.lastSeenAt,
            authMethod: session.authMethod,
            googleEmail: session.googleEmail,
            authScheme: 'Host Gmail + Passcode JWT',
          }
        : null,
    });
  });

  // Dedicated server-side session verification endpoint
  app.get('/api/admin/session', requireAdmin, (req: AdminRequest, res) => {
    const s = req.adminSession!;
    res.json({
      authenticated: true,
      session: {
        sid: s.sid.slice(0, 8),
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        lastSeenAt: s.lastSeenAt,
        authMethod: s.authMethod,
        googleEmail: s.googleEmail,
        authScheme: 'Host Gmail + Passcode JWT',
      },
    });
  });

  // One-time atomic first-run admin passcode setup when ADMIN_PASSCODE env is unset (requires verified Host Gmail first)
  app.post('/api/admin/claim', async (req, res) => {
    const ip = req.ip || 'local';
    const rateKey = `auth:${ip}`;
    const rateCheck = isAuthRateLimited(rateKey);
    if (rateCheck.limited) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: `Too many failed attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} min.`,
      });
      return;
    }

    let verifiedEmail = 'host-passcode';
    if (typeof req.body?.firebaseIdToken === 'string' && req.body.firebaseIdToken.trim()) {
      const firebaseCheck = await verifyFirebaseHostIdToken(req.body.firebaseIdToken);
      if (!firebaseCheck.ok) {
        if (firebaseCheck.status === 403) {
          recordFailedAuthAttempt(rateKey);
        }
        res.status(firebaseCheck.status).json({ error: firebaseCheck.error });
        return;
      }
      verifiedEmail = firebaseCheck.email;
    }

    const envPasscode = getEnvPasscode();
    const store = readStore();
    if (envPasscode.length > 0 || store.adminPasscodeHash) {
      recordFailedAuthAttempt(rateKey);
      res
        .status(409)
        .json({ error: 'Host passcode is already configured.' });
      return;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const strengthErr = validateNewPasscodeStrength(passcode);
    if (strengthErr) {
      res.status(400).json({ error: strengthErr });
      return;
    }

    store.adminPasscodeHash = hashPasscode(passcode);
    store.tokenVersion = Math.max(1, store.tokenVersion + 1);
    writeStore(store);
    clearAuthRateLimit(rateKey);

    const { token, expiresAt, session } = createServerAdminSession(
      store.tokenVersion,
      'scrypt-hash',
      verifiedEmail
    );
    setAdminSessionCookie(req, res, token);
    res.json({
      token,
      expiresAt,
      session: {
        sid: session.sid.slice(0, 8),
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        lastSeenAt: session.lastSeenAt,
        authMethod: session.authMethod,
        googleEmail: session.googleEmail,
        authScheme: 'Host Gmail + Passcode JWT',
      },
    });
  });

  // Two-step host login: Step 1 verified Host Gmail ID token + Step 2 server host code (5 failed tries per 15 min)
  app.post('/api/admin/login', async (req, res) => {
    const ip = req.ip || 'local';
    const rateKey = `auth:${ip}`;
    const rateCheck = isAuthRateLimited(rateKey);
    if (rateCheck.limited) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: `Too many failed login attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} min.`,
      });
      return;
    }

    let verifiedEmail = 'host-passcode';
    if (typeof req.body?.firebaseIdToken === 'string' && req.body.firebaseIdToken.trim()) {
      const firebaseCheck = await verifyFirebaseHostIdToken(req.body.firebaseIdToken);
      if (!firebaseCheck.ok) {
        if (firebaseCheck.status === 403) {
          recordFailedAuthAttempt(rateKey);
        }
        res.status(firebaseCheck.status).json({ error: firebaseCheck.error });
        return;
      }
      verifiedEmail = firebaseCheck.email;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Host code is required.' });
      return;
    }

    const envPasscode = getEnvPasscode();
    const store = readStore();

    let valid = false;
    let authMethod: 'env-passcode' | 'scrypt-hash' = 'scrypt-hash';
    if (envPasscode.length > 0) {
      authMethod = 'env-passcode';
      valid = timingSafeComparePlain(passcode, envPasscode);
    } else if (store.adminPasscodeHash) {
      valid = verifyScryptHash(passcode, store.adminPasscodeHash);
    } else {
      res
        .status(400)
        .json({ error: 'Host passcode has not been claimed yet.' });
      return;
    }

    if (!valid) {
      recordFailedAuthAttempt(rateKey);
      res.status(401).json({ error: 'Incorrect host passcode.' });
      return;
    }

    clearAuthRateLimit(rateKey);
    const { token, expiresAt, session } = createServerAdminSession(
      store.tokenVersion,
      authMethod,
      verifiedEmail
    );
    setAdminSessionCookie(req, res, token);
    res.json({
      token,
      expiresAt,
      session: {
        sid: session.sid.slice(0, 8),
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        lastSeenAt: session.lastSeenAt,
        authMethod: session.authMethod,
        googleEmail: session.googleEmail,
        authScheme: 'Host Gmail + Passcode JWT',
      },
    });
  });

  // Revoke all active host sessions server-side & clear HttpOnly JWT cookie
  app.post('/api/admin/logout', requireAdmin, (req: AdminRequest, res) => {
    if (req.adminSession) {
      activeSessions.delete(req.adminSession.sid);
    }
    activeSessions.clear();
    const store = readStore();
    store.tokenVersion = store.tokenVersion + 1;
    writeStore(store);
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Rotate host passcode (when not managed via ADMIN_PASSCODE env secret) and revoke older sessions
  app.post('/api/admin/change-passcode', requireAdmin, (req: AdminRequest, res) => {
    const ip = req.ip || 'local';
    const rateKey = `auth:${ip}`;
    const rateCheck = isAuthRateLimited(rateKey);
    if (rateCheck.limited) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: `Too many failed attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} min.`,
      });
      return;
    }

    const envPasscode = getEnvPasscode();
    if (envPasscode.length > 0) {
      res.status(409).json({
        error: 'Host passcode is managed by the server ADMIN_PASSCODE secret in Settings -> Secrets.',
      });
      return;
    }

    const currentPasscode =
      typeof req.body?.currentPasscode === 'string'
        ? req.body.currentPasscode.trim()
        : '';
    const newPasscode =
      typeof req.body?.newPasscode === 'string'
        ? req.body.newPasscode.trim()
        : '';

    const store = readStore();
    if (!store.adminPasscodeHash) {
      res.status(400).json({ error: 'Host passcode is not initialized.' });
      return;
    }
    if (!currentPasscode || !verifyScryptHash(currentPasscode, store.adminPasscodeHash)) {
      recordFailedAuthAttempt(rateKey);
      res.status(401).json({ error: 'Current host passcode is incorrect.' });
      return;
    }

    const strengthErr = validateNewPasscodeStrength(newPasscode);
    if (strengthErr) {
      res.status(400).json({ error: strengthErr });
      return;
    }

    activeSessions.clear();
    store.adminPasscodeHash = hashPasscode(newPasscode);
    store.tokenVersion = store.tokenVersion + 1;
    writeStore(store);
    clearAuthRateLimit(rateKey);

    const { token, expiresAt, session } = createServerAdminSession(
      store.tokenVersion,
      'scrypt-hash',
      req.adminSession!.googleEmail
    );
    setAdminSessionCookie(req, res, token);
    res.json({
      ok: true,
      token,
      expiresAt,
      session: {
        sid: session.sid.slice(0, 8),
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        lastSeenAt: session.lastSeenAt,
        authMethod: session.authMethod,
        googleEmail: session.googleEmail,
        authScheme: 'Host Gmail + Passcode JWT',
      },
    });
  });

  // Admin overview (customized days, stickers, desk texture, vintage mailbox, guestbook, virtual inkwell, nebula color, birthdayDate, day12Showcase, and finalVault)
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      customizedDays: Object.keys(store.checkpointOverrides).map(Number),
      customStickers: store.customStickers,
      resetVersion: store.resetVersion,
      deskBackground: store.deskBackground ?? null,
      mailboxMessages: store.mailboxMessages,
      guestbookNotes: store.guestbookNotes,
      customInkColor: store.customInkColor,
      nebulaColor: store.nebulaColor,
      birthdayDate: store.birthdayDate,
      countdownMode: store.countdownMode,
      day12Showcase: store.day12Showcase,
      finalVault: store.finalVault ?? null,
      midnightWishEnabled: Boolean(store.midnightWishEnabled),
      guestbookLocked: Boolean(store.guestbookLocked),
      journalLocked: Boolean(store.journalLocked),
      mainFilmUnlocked: Boolean(store.mainFilmUnlocked),
      openingPhotoUrl: store.openingPhotoUrl ?? null,
      insideMedia: Object.values(store.insideMedia ?? {}),
      mediaLibrary: Object.values(store.mediaLibrary ?? {}).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
      hostDrafts: store.hostDrafts ?? {},
      checkpointActivity: Object.values(store.checkpointActivity ?? {}).sort(
        (a, b) => a.day - b.day
      ),
      guestbookActivity: Object.values(store.guestbookActivity ?? {}).sort(
        (a, b) => b.lastSeenAt - a.lastSeenAt
      ),
    });
  });

  // Upload a short video clip / 9:16 reel for checkpoints or the Day 0 vault (Host Admin only)
  app.post(
    '/api/admin/media',
    requireAdmin,
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '26mb',
    }),
    (req, res) => {
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 16) {
        res.status(400).json({ error: 'Upload a valid MP4, WebM, or MOV video file.' });
        return;
      }
      if (buf.length > 25 * 1024 * 1024) {
        res.status(413).json({ error: 'Video clip must be 25 MB or smaller.' });
        return;
      }

      const isMp4OrMov = buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
      const isWebm =
        buf.length >= 4 &&
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3;

      if (!isMp4OrMov && !isWebm) {
        res.status(400).json({
          error: 'Unsupported video format. Please upload an MP4, MOV, or WebM video clip.',
        });
        return;
      }

      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      const ext = isWebm
        ? '.webm'
        : contentType.includes('quicktime')
        ? '.mov'
        : '.mp4';

      fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const filename = `${crypto.randomUUID()}${ext}`;
      const destPath = path.resolve(MEDIA_DIR, filename);
      if (!destPath.startsWith(MEDIA_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid media destination.' });
        return;
      }

      fs.writeFileSync(destPath, buf);
      res.json({
        ok: true,
        mediaUrl: `/api/media/${filename}`,
        sizeBytes: buf.length,
      });
    }
  );

  // Set or update encrypted checkpoint payload & code for a specific day (1-12)
  app.put('/api/admin/checkpoints/:day', requireAdmin, (req, res) => {
    const day = Number(req.params.day);
    if (!Number.isInteger(day) || day < 1 || day > 12) {
      res.status(400).json({ error: 'Checkpoint hour must be an integer between 1 and 12.' });
      return;
    }

    const enc = req.body?.encrypted;
    if (
      !enc ||
      typeof enc !== 'object' ||
      enc.day !== day ||
      !isValidBase64Chunk(enc.salt, 256) ||
      !isValidBase64Chunk(enc.iv, 256) ||
      !isValidBase64Chunk(enc.ct, 750000)
    ) {
      res.status(400).json({ error: 'Invalid encrypted checkpoint payload.' });
      return;
    }

    const store = readStore();
    store.checkpointOverrides[String(day)] = {
      day,
      salt: enc.salt,
      iv: enc.iv,
      ct: enc.ct,
    };
    if (req.body?.draft && typeof req.body.draft === 'object') {
      store.hostDrafts[String(day)] = {
        ...req.body.draft,
        day,
        updatedAt: Date.now(),
      };
    }
    if (day === 12 && store.day12Showcase && store.day12Showcase.mode === 'public') {
      store.day12Showcase = {
        ...store.day12Showcase,
        mode: 'code',
        updatedAt: Date.now(),
      };
    }
    writeStore(store);

    res.json({
      ok: true,
      day,
      customizedDays: Object.keys(store.checkpointOverrides).map(Number),
      day12Mode: store.day12Showcase?.mode ?? 'code',
    });
  });

  // Reset checkpoints from zero (mode: 'progress' keeps custom codes, 'all' also restores default codes)
  app.post('/api/admin/reset-checkpoints', requireAdmin, (req, res) => {
    const mode = req.body?.mode === 'all' ? 'all' : 'progress';
    const store = readStore();
    store.resetVersion = Date.now();
    store.publicUnlocks = {};
    store.checkpointActivity = {};
    store.cardResetVersions = {};
    if (mode === 'all') {
      store.checkpointOverrides = {};
      store.hostDrafts = {};
      store.day12Showcase = null;
    }
    writeStore(store);

    res.json({
      ok: true,
      mode,
      resetVersion: store.resetVersion,
      customizedDays: Object.keys(store.checkpointOverrides).map(Number),
      publicUnlocks: [],
      checkpointActivity: [],
      cardResetVersions: {},
    });
  });

  // Reset a specific checkpoint card (mode: 'progress' re-locks while keeping code & content; 'all' erases code & content)
  app.post('/api/admin/reset-card/:day', requireAdmin, (req, res) => {
    const day = Number(req.params.day);
    if (!Number.isInteger(day) || day < 1 || day > 12) {
      res.status(400).json({ error: 'Checkpoint hour must be an integer between 1 and 12.' });
      return;
    }
    const mode = req.body?.mode === 'all' ? 'all' : 'progress';
    const store = readStore();
    const key = String(day);
    const resetTs = Date.now();

    delete store.publicUnlocks[key];
    delete store.checkpointActivity[key];
    store.cardResetVersions[key] = resetTs;

    if (mode === 'all') {
      delete store.checkpointOverrides[key];
      delete store.hostDrafts[key];
      if (day === 12) {
        store.day12Showcase = null;
      }
    }
    writeStore(store);

    res.json({
      ok: true,
      day,
      mode,
      cardResetVersion: resetTs,
      cardResetVersions: store.cardResetVersions,
      customizedDays: Object.keys(store.checkpointOverrides).map(Number),
      checkpointOverrides: Object.values(store.checkpointOverrides),
      publicUnlocks: Object.values(store.publicUnlocks),
      checkpointActivity: Object.values(store.checkpointActivity).sort(
        (a, b) => a.day - b.day
      ),
      ...(day === 12 && mode === 'all' ? { day12Public: null } : {}),
    });
  });

  // Upload & publish a crafted PNG sticker (Host Admin only)
  app.post('/api/admin/stickers', requireAdmin, (req, res) => {
    const labelRaw = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const dataUrl =
      typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    const style =
      req.body?.style === 'raw' || req.body?.style === 'circle'
        ? req.body.style
        : 'diecut';

    const label = labelRaw.replace(/[\r\n\t]/g, ' ').slice(0, 28) || 'PNG Sticker';

    // Strict PNG data-URL allowlist (never SVG, script, or arbitrary URLs)
    if (
      !dataUrl.startsWith('data:image/png;base64,') ||
      dataUrl.length > 650_000
    ) {
      res.status(400).json({
        error: 'Sticker must be a valid PNG image under 450 KB.',
      });
      return;
    }

    const b64Part = dataUrl.slice('data:image/png;base64,'.length);
    if (!/^[A-Za-z0-9+/=]+$/.test(b64Part)) {
      res.status(400).json({ error: 'Malformed PNG sticker data.' });
      return;
    }

    const sticker: StoredSticker = {
      id: `stk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      label,
      dataUrl,
      style,
      createdAt: Date.now(),
    };

    const store = readStore();
    store.customStickers = [sticker, ...store.customStickers].slice(0, 40);
    writeStore(store);

    res.status(201).json({ sticker, customStickers: store.customStickers });
  });

  // Delete a crafted PNG sticker (Host Admin only)
  app.delete('/api/admin/stickers/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid sticker ID.' });
      return;
    }

    const store = readStore();
    store.customStickers = store.customStickers.filter((s) => s.id !== id);
    writeStore(store);

    res.json({ ok: true, customStickers: store.customStickers });
  });

  // Update desk background texture/pattern across the app (Host Admin only)
  app.put('/api/admin/desk-background', requireAdmin, (req, res) => {
    const rawPreset = req.body?.presetId;
    const allowedPresets = ['classic', 'wood', 'velvet', 'parchment', 'custom'] as const;
    if (
      typeof rawPreset !== 'string' ||
      !allowedPresets.includes(rawPreset as StoredDeskBackground['presetId'])
    ) {
      res.status(400).json({ error: 'Invalid desk texture preset.' });
      return;
    }

    const presetId = rawPreset as StoredDeskBackground['presetId'];
    const store = readStore();

    if (presetId === 'classic') {
      store.deskBackground = null;
      writeStore(store);
      res.json({ ok: true, deskBackground: null });
      return;
    }

    const labelRaw = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const label = labelRaw.replace(/[\r\n\t]/g, ' ').slice(0, 36) || presetId;

    const baseColorRaw =
      typeof req.body?.baseColor === 'string' ? req.body.baseColor.trim() : '#e4e2dd';
    const baseColor = /^#[0-9a-fA-F]{6}$/.test(baseColorRaw)
      ? baseColorRaw
      : '#e4e2dd';

    let tileDataUrl: string | undefined;
    let cssSize: string | undefined;

    if (presetId === 'custom') {
      const rawUrl =
        typeof req.body?.tileDataUrl === 'string' ? req.body.tileDataUrl.trim() : '';
      if (
        !rawUrl.startsWith('data:image/png;base64,') ||
        rawUrl.length > 720_000
      ) {
        res.status(400).json({
          error: 'Custom desk texture must be a PNG image under 520 KB.',
        });
        return;
      }
      const b64Part = rawUrl.slice('data:image/png;base64,'.length);
      if (!/^[A-Za-z0-9+/=]+$/.test(b64Part)) {
        res.status(400).json({ error: 'Malformed PNG texture payload.' });
        return;
      }
      tileDataUrl = rawUrl;

      const rawSize =
        typeof req.body?.cssSize === 'string' ? req.body.cssSize.trim() : '280px 280px';
      cssSize = /^(\d{2,4}px|cover|auto)(\s+(\d{2,4}px|cover|auto))?$/.test(rawSize)
        ? rawSize
        : '280px 280px';
    }

    const nextDesk: StoredDeskBackground = {
      presetId,
      label,
      baseColor,
      ...(tileDataUrl ? { tileDataUrl } : {}),
      ...(cssSize ? { cssSize } : {}),
      updatedAt: Date.now(),
    };

    store.deskBackground = nextDesk;
    writeStore(store);
    res.json({ ok: true, deskBackground: store.deskBackground });
  });

  // Vintage Mailbox: store a new short secret letter (Host Admin only)
  app.post('/api/admin/mailbox', requireAdmin, (req, res) => {
    const senderRaw = typeof req.body?.sender === 'string' ? req.body.sender.trim() : '';
    const titleRaw = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const bodyRaw = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const revealed = Boolean(req.body?.revealed);

    const sender = senderRaw.replace(/[\r\n\t]/g, ' ').slice(0, 32) || 'Table No. 27 Host';
    const title = titleRaw.replace(/[\r\n\t]/g, ' ').slice(0, 64) || 'Secret Dispatch';
    const body = bodyRaw.replace(/\r/g, '').slice(0, 400);

    if (!body) {
      res.status(400).json({ error: 'Letter body cannot be empty.' });
      return;
    }

    const now = Date.now();
    const message: StoredMailboxMessage = {
      id: `mail-${now}-${crypto.randomBytes(3).toString('hex')}`,
      sender,
      title,
      body,
      revealed,
      createdAt: now,
      updatedAt: now,
    };

    const store = readStore();
    store.mailboxMessages = [message, ...store.mailboxMessages].slice(0, 30);
    writeStore(store);

    res.status(201).json({
      message,
      mailboxMessages: store.mailboxMessages,
      publicMailbox: store.mailboxMessages.filter((m) => m.revealed),
    });
  });

  // Vintage Mailbox: reveal or seal/hide a stored secret letter (Host Admin only)
  app.patch('/api/admin/mailbox/:id/reveal', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid mailbox letter ID.' });
      return;
    }

    const store = readStore();
    const target = store.mailboxMessages.find((m) => m.id === id);
    if (!target) {
      res.status(404).json({ error: 'Mailbox letter not found.' });
      return;
    }

    target.revealed =
      typeof req.body?.revealed === 'boolean' ? req.body.revealed : !target.revealed;
    target.updatedAt = Date.now();
    writeStore(store);

    res.json({
      ok: true,
      mailboxMessages: store.mailboxMessages,
      publicMailbox: store.mailboxMessages.filter((m) => m.revealed),
    });
  });

  // Vintage Mailbox: delete a stored secret letter (Host Admin only)
  app.delete('/api/admin/mailbox/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid mailbox letter ID.' });
      return;
    }

    const store = readStore();
    store.mailboxMessages = store.mailboxMessages.filter((m) => m.id !== id);
    writeStore(store);

    res.json({
      ok: true,
      mailboxMessages: store.mailboxMessages,
      publicMailbox: store.mailboxMessages.filter((m) => m.revealed),
    });
  });

  // Public Guestbook: visitors submit a signed handwritten canvas note stored in the database
  app.post('/api/guestbook', (req, res) => {
    const store = readStore();
    if (store.guestbookLocked) {
      res.status(403).json({
        error: 'The Guestbook Table is currently sealed until the final hour.',
      });
      return;
    }

    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(`gb:${ip}`)) {
      res.status(429).json({ error: 'Too many guestbook notes sent recently. Please wait a bit.' });
      return;
    }

    const authorRaw = typeof req.body?.author === 'string' ? req.body.author.trim() : '';
    const noteRaw = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    const sigRaw =
      typeof req.body?.signatureDataUrl === 'string' ? req.body.signatureDataUrl.trim() : '';
    const inkRaw = typeof req.body?.inkColor === 'string' ? req.body.inkColor.trim() : '';

    const author = authorRaw.replace(/[\r\n\t]/g, ' ').slice(0, 40) || 'A Friend at Table 27';
    const note = noteRaw.replace(/\r/g, '').slice(0, 280);
    const inkColor = /^#[0-9a-fA-F]{6}$/.test(inkRaw) ? inkRaw : '#0a0a0a';

    // Strict PNG data-URL allowlist for canvas signature pad
    if (!sigRaw.startsWith('data:image/png;base64,') || sigRaw.length > 260_000) {
      res.status(400).json({ error: 'Please sign the canvas pad before submitting.' });
      return;
    }
    const b64Part = sigRaw.slice('data:image/png;base64,'.length);
    if (!/^[A-Za-z0-9+/=]+$/.test(b64Part)) {
      res.status(400).json({ error: 'Malformed handwritten signature data.' });
      return;
    }

    const now = Date.now();
    const entry: StoredGuestbookNote = {
      id: `gb-${now}-${crypto.randomBytes(3).toString('hex')}`,
      author,
      note,
      signatureDataUrl: sigRaw,
      inkColor,
      createdAt: now,
      seenByHost: false,
      hostSeenAt: null,
    };

    store.guestbookNotes = [entry, ...store.guestbookNotes].slice(0, 80);
    writeStore(store);

    res.status(201).json({
      entry,
      guestbookNotes: store.guestbookNotes,
    });
  });

  // Public Guestbook: record immediate visitor 'seen' interaction for Host Admin read receipts
  app.post('/api/guestbook/:id/seen', (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(`gb-seen:${ip}`, 120)) {
      res.status(429).json({ error: 'Too many read-receipt updates.' });
      return;
    }

    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid guestbook note ID.' });
      return;
    }

    const store = readStore();
    if (!store.guestbookActivity || typeof store.guestbookActivity !== 'object') {
      store.guestbookActivity = {};
    }

    const cleanAuthor =
      typeof req.body?.author === 'string'
        ? req.body.author.replace(/[\r\n\t]/g, ' ').trim().slice(0, 60)
        : '';
    const matchingNote = store.guestbookNotes.find((g) => g.id === id);
    const prev = store.guestbookActivity[id];

    // Keep map bounded if unknown IDs arrive
    const existingKeys = Object.keys(store.guestbookActivity);
    if (!prev && existingKeys.length >= 160) {
      const oldestKey = existingKeys.sort(
        (a, b) =>
          (store.guestbookActivity[a]?.lastSeenAt ?? 0) -
          (store.guestbookActivity[b]?.lastSeenAt ?? 0)
      )[0];
      if (oldestKey) delete store.guestbookActivity[oldestKey];
    }

    const now = Date.now();
    const record: StoredGuestbookActivity = {
      noteId: id,
      author: cleanAuthor || matchingNote?.author || prev?.author || 'Visitor Note',
      seenByVisitor: true,
      firstSeenAt: prev?.firstSeenAt ?? now,
      lastSeenAt: now,
      viewCount: Math.min(10000, (prev?.viewCount ?? 0) + 1),
      updatedAt: now,
    };

    store.guestbookActivity[id] = record;
    writeStore(store);

    res.json({
      ok: true,
      activity: record,
    });
  });

  // Host Admin: mark a specific guestbook entry as viewed by host in Admin Panel
  app.post('/api/admin/guestbook/:id/host-seen', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid guestbook note ID.' });
      return;
    }

    const store = readStore();
    const target = store.guestbookNotes.find((g) => g.id === id);
    if (!target) {
      res.json({
        ok: true,
        updated: false,
        guestbookNotes: store.guestbookNotes,
      });
      return;
    }

    if (!target.seenByHost || !target.hostSeenAt) {
      target.seenByHost = true;
      target.hostSeenAt = target.hostSeenAt ?? Date.now();
      writeStore(store);
    }

    res.json({
      ok: true,
      updated: true,
      note: target,
      guestbookNotes: store.guestbookNotes,
    });
  });

  // Vintage Mailbox Admin: delete a guestbook signed card
  app.delete('/api/admin/guestbook/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid guestbook note ID.' });
      return;
    }

    const store = readStore();
    store.guestbookNotes = store.guestbookNotes.filter((g) => g.id !== id);
    if (store.guestbookActivity && id in store.guestbookActivity) {
      delete store.guestbookActivity[id];
    }
    writeStore(store);

    res.json({
      ok: true,
      guestbookNotes: store.guestbookNotes,
    });
  });

  // Virtual Inkwell Admin: set global --custom-ink-color
  app.put('/api/admin/ink-color', requireAdmin, (req, res) => {
    const raw = typeof req.body?.inkColor === 'string' ? req.body.inkColor.trim() : '';
    if (!/^#[0-9a-fA-F]{6}$/.test(raw)) {
      res.status(400).json({ error: 'Ink color must be a valid 6-digit hex color.' });
      return;
    }

    const store = readStore();
    store.customInkColor = raw;
    writeStore(store);

    res.json({
      ok: true,
      customInkColor: store.customInkColor,
    });
  });

  // Starry Sky Admin: set global --nebula-color
  app.put('/api/admin/nebula-color', requireAdmin, (req, res) => {
    const raw = typeof req.body?.nebulaColor === 'string' ? req.body.nebulaColor.trim() : '';
    if (!/^#[0-9a-fA-F]{6}$/.test(raw)) {
      res.status(400).json({ error: 'Nebula color must be a valid 6-digit hex color.' });
      return;
    }

    const store = readStore();
    store.nebulaColor = raw;
    writeStore(store);

    res.json({
      ok: true,
      nebulaColor: store.nebulaColor,
    });
  });

  // Birthday Date & Day 12 Opening Reveal configuration (Host Admin only)
  app.put('/api/admin/birthday-settings', requireAdmin, (req, res) => {
    const store = readStore();

    if ('birthdayDate' in (req.body ?? {})) {
      const rawDate = req.body.birthdayDate;
      if (rawDate === null || rawDate === '') {
        store.birthdayDate = null;
      } else if (typeof rawDate === 'string') {
        const trimmed = rawDate.trim();
        let normalized: string | null = null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
          normalized = `${trimmed}T00:00:00`;
        } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
          normalized = `${trimmed}:00`;
        } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
          normalized = trimmed;
        }
        if (!normalized || Number.isNaN(new Date(normalized).getTime())) {
          res.status(400).json({ error: 'Invalid birthday date format. Use YYYY-MM-DD.' });
          return;
        }
        store.birthdayDate = normalized;
      } else {
        res.status(400).json({ error: 'Invalid birthday date value.' });
        return;
      }
    }

    if ('countdownMode' in (req.body ?? {})) {
      store.countdownMode = '12-hour';
    }

    if (req.body?.day12 && typeof req.body.day12 === 'object') {
      const rawD12 = req.body.day12 as {
        mode?: unknown;
        type?: unknown;
        title?: unknown;
        caption?: unknown;
        mediaUrl?: unknown;
        envelopePrompt?: unknown;
        letterSalutation?: unknown;
        letterBody?: unknown;
        letterSignoff?: unknown;
        letterPaperTint?: unknown;
        quizQuestion?: unknown;
        quizOptions?: unknown;
        quizCorrectIndex?: unknown;
        quizHint?: unknown;
        quizSuccessNote?: unknown;
        videoAspect?: unknown;
        reelFilter?: unknown;
        requireMiniGame?: unknown;
        miniGamePromptOverride?: unknown;
        stampLabel?: unknown;
        clueFragment?: unknown;
        encrypted?: unknown;
      };
      const mode: 'public' | 'code' =
        rawD12.mode === 'code' ? 'code' : 'public';
      const allowedTypes = [
        'photo',
        'line',
        'voice',
        'trailer',
        'reel',
        'letter',
        'quiz',
      ] as const;
      const type: StoredDay12Showcase['type'] =
        typeof rawD12.type === 'string' &&
        (allowedTypes as readonly string[]).includes(rawD12.type)
          ? (rawD12.type as StoredDay12Showcase['type'])
          : 'photo';

      const titleRaw = typeof rawD12.title === 'string' ? rawD12.title.trim() : '';
      const captionRaw = typeof rawD12.caption === 'string' ? rawD12.caption.trim() : '';
      const title =
        titleRaw.replace(/[\r\n\t]/g, ' ').slice(0, 80) || 'Hour 12 · The Road Begins';
      const caption =
        captionRaw.replace(/\r/g, '').slice(0, 500) ||
        'Welcome to the first door on the twelve-hour road.';

      let mediaUrl: string | undefined;
      if (typeof rawD12.mediaUrl === 'string' && rawD12.mediaUrl.trim()) {
        const safeUrl = sanitizeSafeMediaUrl(rawD12.mediaUrl);
        if (!safeUrl) {
          res.status(400).json({
            error: 'Hour 12 media must be a safe public http(s) URL, relative /media path, or PNG/JPG/WebP under 330 KB.',
          });
          return;
        }
        mediaUrl = safeUrl;
      }

      if (mode === 'code' && rawD12.encrypted) {
        const enc = rawD12.encrypted as Partial<StoredEncryptedMystery>;
        if (
          enc.day !== 12 ||
          !isValidBase64Chunk(enc.salt, 256) ||
          !isValidBase64Chunk(enc.iv, 256) ||
          !isValidBase64Chunk(enc.ct, 750000)
        ) {
          res.status(400).json({ error: 'Invalid encrypted Hour 12 payload.' });
          return;
        }
        store.checkpointOverrides['12'] = {
          day: 12,
          salt: enc.salt,
          iv: enc.iv,
          ct: enc.ct,
        };
      }

      const cleanText = (v: unknown, max: number) =>
        typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

      const envelopePrompt = cleanText(rawD12.envelopePrompt, 120);
      const letterSalutation = cleanText(rawD12.letterSalutation, 100);
      const letterBody = cleanText(rawD12.letterBody, 6000);
      const letterSignoff = cleanText(rawD12.letterSignoff, 100);
      const letterPaperTint =
        rawD12.letterPaperTint === 'blush' || rawD12.letterPaperTint === 'linen'
          ? rawD12.letterPaperTint
          : 'cream';
      const quizQuestion = cleanText(rawD12.quizQuestion, 240);
      const quizOptions = Array.isArray(rawD12.quizOptions)
        ? rawD12.quizOptions
            .filter((o): o is string => typeof o === 'string')
            .map((o) => o.trim().slice(0, 120))
            .filter(Boolean)
            .slice(0, 4)
        : undefined;
      const quizCorrectIndex =
        typeof rawD12.quizCorrectIndex === 'number' &&
        Number.isInteger(rawD12.quizCorrectIndex) &&
        rawD12.quizCorrectIndex >= 0 &&
        rawD12.quizCorrectIndex < 4
          ? rawD12.quizCorrectIndex
          : undefined;
      const quizHint = cleanText(rawD12.quizHint, 200);
      const quizSuccessNote = cleanText(rawD12.quizSuccessNote, 600);
      const videoAspect =
        rawD12.videoAspect === '9:16' ||
        rawD12.videoAspect === '16:9' ||
        rawD12.videoAspect === 'auto'
          ? rawD12.videoAspect
          : undefined;
      const reelFilter =
        rawD12.reelFilter === 'kodak' ||
        rawD12.reelFilter === 'super8' ||
        rawD12.reelFilter === 'noir' ||
        rawD12.reelFilter === 'sunlit'
          ? rawD12.reelFilter
          : undefined;
      const requireMiniGame = Boolean(rawD12.requireMiniGame);
      const miniGamePromptOverride = cleanText(rawD12.miniGamePromptOverride, 160);
      const stampLabel = cleanText(rawD12.stampLabel, 40);
      const clueFragment = cleanText(rawD12.clueFragment, 160);

      store.day12Showcase = {
        mode,
        type,
        title,
        caption,
        ...(mediaUrl ? { mediaUrl } : {}),
        ...(envelopePrompt ? { envelopePrompt } : {}),
        ...(letterSalutation ? { letterSalutation } : {}),
        ...(letterBody ? { letterBody } : {}),
        ...(letterSignoff ? { letterSignoff } : {}),
        ...(type === 'letter' ? { letterPaperTint } : {}),
        ...(quizQuestion ? { quizQuestion } : {}),
        ...(quizOptions && quizOptions.length >= 2 ? { quizOptions } : {}),
        ...(typeof quizCorrectIndex === 'number' ? { quizCorrectIndex } : {}),
        ...(quizHint ? { quizHint } : {}),
        ...(quizSuccessNote ? { quizSuccessNote } : {}),
        ...(videoAspect ? { videoAspect } : {}),
        ...(reelFilter ? { reelFilter } : {}),
        ...(requireMiniGame ? { requireMiniGame } : {}),
        ...(miniGamePromptOverride ? { miniGamePromptOverride } : {}),
        ...(stampLabel ? { stampLabel } : {}),
        ...(clueFragment ? { clueFragment } : {}),
        updatedAt: Date.now(),
      };
      const existingDraft12 =
        store.hostDrafts['12'] && typeof store.hostDrafts['12'] === 'object'
          ? (store.hostDrafts['12'] as Record<string, unknown>)
          : null;
      const unlockCodeFromReq =
        typeof (rawD12 as { unlockCode?: unknown }).unlockCode === 'string'
          ? cleanText((rawD12 as { unlockCode?: unknown }).unlockCode, 128)
          : '';
      const preservedCode =
        mode === 'code'
          ? unlockCodeFromReq ||
            (typeof existingDraft12?.unlockCode === 'string'
              ? existingDraft12.unlockCode
              : '')
          : '';
      store.hostDrafts['12'] = {
        ...store.day12Showcase,
        day: 12,
        label: 'Hour 12',
        draftKind: 'checkpoint',
        ...(preservedCode ? { unlockCode: preservedCode } : {}),
      };
    }

    if ('openingPhotoUrl' in (req.body ?? {})) {
      const rawPolaroid = req.body.openingPhotoUrl;
      if (rawPolaroid === null || rawPolaroid === '') {
        store.openingPhotoUrl = null;
        if (store.insideMedia && store.insideMedia['opening-polaroid']) {
          store.insideMedia['opening-polaroid'] = {
            ...store.insideMedia['opening-polaroid'],
            mediaUrl: '',
            updatedAt: Date.now(),
          };
        }
      } else if (typeof rawPolaroid === 'string') {
        const safePolaroid = sanitizeSafeMediaUrl(rawPolaroid);
        if (!safePolaroid) {
          res.status(400).json({
            error:
              'Opening Polaroid photo must be a safe public http(s) URL, relative /media path, or PNG/JPG/WebP under 330 KB.',
          });
          return;
        }
        store.openingPhotoUrl = safePolaroid;
        if (!store.insideMedia || typeof store.insideMedia !== 'object') {
          store.insideMedia = {};
        }
        const prevPolaroid = store.insideMedia['opening-polaroid'];
        store.insideMedia['opening-polaroid'] = {
          slotId: 'opening-polaroid',
          category: 'hero_clips',
          kind: 'photo',
          mediaUrl: safePolaroid,
          ...(prevPolaroid?.title ? { title: prevPolaroid.title } : {}),
          ...(prevPolaroid?.caption ? { caption: prevPolaroid.caption } : {}),
          isPublic: true,
          updatedAt: Date.now(),
        };
      } else {
        res.status(400).json({ error: 'Invalid Polaroid photo URL.' });
        return;
      }
    }

    writeStore(store);

    const d12 = store.day12Showcase;
    const day12Public =
      d12?.mode === 'public'
        ? {
            day: 12,
            type: d12.type,
            label: 'Hour 12',
            title: d12.title,
            caption: d12.caption,
            ...(d12.mediaUrl ? { mediaUrl: d12.mediaUrl } : {}),
            ...(d12.envelopePrompt ? { envelopePrompt: d12.envelopePrompt } : {}),
            ...(d12.letterSalutation ? { letterSalutation: d12.letterSalutation } : {}),
            ...(d12.letterBody ? { letterBody: d12.letterBody } : {}),
            ...(d12.letterSignoff ? { letterSignoff: d12.letterSignoff } : {}),
            ...(d12.letterPaperTint ? { letterPaperTint: d12.letterPaperTint } : {}),
            ...(d12.quizQuestion ? { quizQuestion: d12.quizQuestion } : {}),
            ...(Array.isArray(d12.quizOptions) ? { quizOptions: d12.quizOptions } : {}),
            ...(typeof d12.quizCorrectIndex === 'number'
              ? { quizCorrectIndex: d12.quizCorrectIndex }
              : {}),
            ...(d12.quizHint ? { quizHint: d12.quizHint } : {}),
            ...(d12.quizSuccessNote ? { quizSuccessNote: d12.quizSuccessNote } : {}),
            ...(d12.videoAspect ? { videoAspect: d12.videoAspect } : {}),
            ...(d12.reelFilter ? { reelFilter: d12.reelFilter } : {}),
            ...(typeof d12.requireMiniGame === 'boolean'
              ? { requireMiniGame: d12.requireMiniGame }
              : {}),
            ...(d12.miniGamePromptOverride
              ? { miniGamePromptOverride: d12.miniGamePromptOverride }
              : {}),
            ...(d12.stampLabel ? { stampLabel: d12.stampLabel } : {}),
            ...(d12.clueFragment ? { clueFragment: d12.clueFragment } : {}),
          }
        : null;

    res.json({
      ok: true,
      birthdayDate: store.birthdayDate,
      countdownMode: store.countdownMode,
      openingPhotoUrl: store.openingPhotoUrl,
      day12Showcase: store.day12Showcase,
      day12Public,
      day12Mode:
        store.day12Showcase?.mode ??
        (store.checkpointOverrides['12'] ? 'code' : 'unset'),
      checkpointOverrides: Object.values(store.checkpointOverrides),
      customizedDays: Object.keys(store.checkpointOverrides).map(Number),
    });
  });

  // Configure Day 0 Final Birthday Vault (12-Stamp & 12-Clue Finale)
  app.put('/api/admin/final-vault', requireAdmin, (req, res) => {
    const body = req.body as {
      enabled?: unknown;
      unlockMode?: unknown;
      vaultTitle?: unknown;
      vaultRiddlePrompt?: unknown;
      rewardType?: unknown;
      rewardTitle?: unknown;
      rewardBody?: unknown;
      rewardMediaUrl?: unknown;
      rewardSignoff?: unknown;
      encryptedReward?: unknown;
    };

    const enabled = Boolean(body?.enabled);
    const unlockMode: 'all-stamps' | 'riddle-code' =
      body?.unlockMode === 'riddle-code' ? 'riddle-code' : 'all-stamps';
    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

    const vaultTitle = clean(body?.vaultTitle, 90) || 'Hour 0 · The Birthday Vault';
    const vaultRiddlePrompt =
      clean(body?.vaultRiddlePrompt, 400) ||
      'Combine the 12 clue fragments you gathered on the road to open tonight’s final keepsake.';
    const rewardType: 'letter' | 'photo' | 'reel' =
      body?.rewardType === 'photo' || body?.rewardType === 'reel'
        ? body.rewardType
        : 'letter';
    const rewardTitle =
      clean(body?.rewardTitle, 100) || 'Happy Birthday — Table No. 27 Finale';
    const rewardBody =
      clean(body?.rewardBody, 6000) ||
      'You solved all twelve hours on the road. Your final gift awaits tonight.';
    const rewardSignoff = clean(body?.rewardSignoff, 100);

    let rewardMediaUrl: string | undefined;
    if (typeof body?.rewardMediaUrl === 'string' && body.rewardMediaUrl.trim()) {
      const safe = sanitizeSafeMediaUrl(body.rewardMediaUrl);
      if (!safe) {
        res.status(400).json({
          error: 'Final Vault media must be a safe public http(s) URL, relative /media path, or uploaded file.',
        });
        return;
      }
      rewardMediaUrl = safe;
    }

    let encryptedReward: StoredEncryptedMystery | null = null;
    if (unlockMode === 'riddle-code' && enabled) {
      const enc = body?.encryptedReward as Partial<StoredEncryptedMystery> | undefined;
      if (
        !enc ||
        enc.day !== 0 ||
        !isValidBase64Chunk(enc.salt, 256) ||
        !isValidBase64Chunk(enc.iv, 256) ||
        !isValidBase64Chunk(enc.ct, 750000)
      ) {
        const existing = readStore().finalVault?.encryptedReward ?? null;
        if (!existing) {
          res.status(400).json({
            error: 'Enter a Final Secret Riddle Answer to seal the Hour 0 Vault.',
          });
          return;
        }
        encryptedReward = existing;
      } else {
        encryptedReward = {
          day: 0,
          salt: enc.salt,
          iv: enc.iv,
          ct: enc.ct,
        };
      }
    }

    const store = readStore();
    store.finalVault = {
      enabled,
      unlockMode,
      vaultTitle,
      vaultRiddlePrompt,
      rewardType,
      rewardTitle,
      rewardBody,
      ...(rewardMediaUrl ? { rewardMediaUrl } : {}),
      ...(rewardSignoff ? { rewardSignoff } : {}),
      encryptedReward,
      updatedAt: Date.now(),
    };
    writeStore(store);

    const fv = store.finalVault;
    res.json({
      ok: true,
      finalVault: fv,
      finalVaultPublic: fv.enabled
        ? {
            enabled: true,
            unlockMode: fv.unlockMode,
            vaultTitle: fv.vaultTitle,
            vaultRiddlePrompt: fv.vaultRiddlePrompt,
            encryptedReward:
              fv.unlockMode === 'riddle-code' ? fv.encryptedReward ?? null : null,
            directReward:
              fv.unlockMode === 'all-stamps'
                ? {
                    rewardType: fv.rewardType,
                    title: fv.rewardTitle,
                    body: fv.rewardBody,
                    ...(fv.rewardMediaUrl ? { mediaUrl: fv.rewardMediaUrl } : {}),
                    ...(fv.rewardSignoff ? { signoff: fv.rewardSignoff } : {}),
                  }
                : null,
          }
        : null,
    });
  });

  // Midnight Wish Day 0 toggle (Host Admin only)
  app.put('/api/admin/midnight-wish', requireAdmin, (req, res) => {
    const enabled = req.body?.enabled;
    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'enabled must be a boolean.' });
      return;
    }

    const store = readStore();
    store.midnightWishEnabled = enabled;
    writeStore(store);

    res.json({
      ok: true,
      midnightWishEnabled: store.midnightWishEnabled,
    });
  });

  // Guestbook Lock / Unlock toggle (Host Admin only)
  app.put('/api/admin/guestbook-lock', requireAdmin, (req, res) => {
    const locked = req.body?.locked;
    if (typeof locked !== 'boolean') {
      res.status(400).json({ error: 'locked must be a boolean.' });
      return;
    }

    const store = readStore();
    store.guestbookLocked = locked;
    writeStore(store);

    res.json({
      ok: true,
      guestbookLocked: store.guestbookLocked,
    });
  });

  // Constellation Journal Lock / Unlock toggle (Host Admin only)
  app.put('/api/admin/journal-lock', requireAdmin, (req, res) => {
    const locked = req.body?.locked;
    if (typeof locked !== 'boolean') {
      res.status(400).json({ error: 'locked must be a boolean.' });
      return;
    }

    const store = readStore();
    store.journalLocked = locked;
    writeStore(store);

    res.json({
      ok: true,
      journalLocked: store.journalLocked,
    });
  });

  // Main Inside photos, clips, and captions: upsert a slot or uploaded album print (Host Admin only)
  app.put('/api/admin/inside-media/:slotId', requireAdmin, (req, res) => {
    const slotId = String(req.params.slotId || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(slotId)) {
      res.status(400).json({ error: 'Invalid Main Inside media slot ID.' });
      return;
    }

    const allowedCategories = [
      'hero_clips',
      'photo_table',
      'timeline',
      'carousel',
      'magazine',
      'chambers',
      'foodie',
      'cafe_menu',
      'qa_notes',
      'legal_fir',
    ] as const;
    const rawCat = req.body?.category;
    const category: StoredInsideMedia['category'] =
      typeof rawCat === 'string' &&
      (allowedCategories as readonly string[]).includes(rawCat)
        ? (rawCat as StoredInsideMedia['category'])
        : 'hero_clips';

    const rawKind = req.body?.kind;
    const kind: StoredInsideMedia['kind'] =
      rawKind === 'video' || rawKind === 'text' ? rawKind : 'photo';

    const rawUrl =
      typeof req.body?.mediaUrl === 'string' ? req.body.mediaUrl.trim() : '';
    let mediaUrl = '';
    if (rawUrl) {
      const safe = sanitizeSafeMediaUrl(rawUrl);
      if (!safe) {
        res.status(400).json({
          error:
            'Media must be a safe public http(s) URL, uploaded /api/media path, or compressed PNG/JPG/WebP image under 330 KB.',
        });
        return;
      }
      mediaUrl = safe;
    }

    const cleanText = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';
    const tag = cleanText(req.body?.tag, 120);
    const title = cleanText(req.body?.title, 180);
    const caption = cleanText(req.body?.caption, 2000);
    const extra = cleanText(req.body?.extra, 3000);

    const store = readStore();
    if (!store.insideMedia || typeof store.insideMedia !== 'object') {
      store.insideMedia = {};
    }

    const entry: StoredInsideMedia = {
      slotId,
      category,
      kind,
      mediaUrl,
      ...(tag ? { tag } : {}),
      ...(title ? { title } : {}),
      ...(caption ? { caption } : {}),
      ...(extra ? { extra } : {}),
      isPublic: true,
      updatedAt: Date.now(),
    };

    store.insideMedia[slotId] = entry;
    if (slotId === 'opening-polaroid') {
      store.openingPhotoUrl = mediaUrl || null;
    }
    writeStore(store);

    res.json({
      ok: true,
      item: entry,
      insideMedia: Object.values(store.insideMedia),
      ...(slotId === 'opening-polaroid'
        ? { openingPhotoUrl: store.openingPhotoUrl }
        : {}),
    });
  });

  // Main Inside photos, clips, and captions: reset or delete a single slot (Host Admin only)
  app.delete('/api/admin/inside-media/:slotId', requireAdmin, (req, res) => {
    const slotId = String(req.params.slotId || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(slotId)) {
      res.status(400).json({ error: 'Invalid Main Inside media slot ID.' });
      return;
    }

    const store = readStore();
    if (store.insideMedia && slotId in store.insideMedia) {
      delete store.insideMedia[slotId];
    }
    if (slotId === 'opening-polaroid') {
      store.openingPhotoUrl = null;
    }
    writeStore(store);

    res.json({
      ok: true,
      insideMedia: Object.values(store.insideMedia ?? {}),
      ...(slotId === 'opening-polaroid' ? { openingPhotoUrl: null } : {}),
    });
  });

  // Main Section (Birthday Film) Visitor Lock / Unlock toggle (Host Admin only)
  app.put('/api/admin/main-film-lock', requireAdmin, (req, res) => {
    const unlocked = req.body?.unlocked;
    if (typeof unlocked !== 'boolean') {
      res.status(400).json({ error: 'unlocked must be a boolean.' });
      return;
    }

    const store = readStore();
    store.mainFilmUnlocked = unlocked;
    writeStore(store);

    res.json({
      ok: true,
      mainFilmUnlocked: store.mainFilmUnlocked,
    });
  });

  // Global Media Library helpers
  const ALLOWED_MEDIA_TAGS: readonly StoredMediaUsageTag[] = [
    'Road Day',
    'Birthday Film',
    'General Gallery',
  ];
  const normalizeUsageTagsServer = (raw: unknown): StoredMediaUsageTag[] => {
    if (!Array.isArray(raw)) return [];
    const out: StoredMediaUsageTag[] = [];
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const t = item.trim();
      if (
        (ALLOWED_MEDIA_TAGS as readonly string[]).includes(t) &&
        !out.includes(t as StoredMediaUsageTag)
      ) {
        out.push(t as StoredMediaUsageTag);
      }
    }
    return out;
  };

  // List Global Media Library assets
  app.get('/api/admin/media-library', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({
      mediaLibrary: Object.values(store.mediaLibrary ?? {}).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    });
  });

  // Create or upsert a Global Media Library asset
  app.post('/api/admin/media-library', requireAdmin, (req, res) => {
    const rawId = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    const id =
      rawId && /^[a-zA-Z0-9_-]{2,80}$/.test(rawId)
        ? rawId
        : `gml-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    const rawUrl =
      typeof req.body?.mediaUrl === 'string' ? req.body.mediaUrl.trim() : '';
    const safeUrl = sanitizeSafeMediaUrl(rawUrl);
    if (!safeUrl) {
      res.status(400).json({
        error:
          'Media must be a safe public http(s) URL, uploaded /api/media path, or compressed PNG/JPG/WebP image under 450 KB.',
      });
      return;
    }

    const kind: 'photo' | 'video' =
      req.body?.kind === 'video' ? 'video' : 'photo';
    const cleanText = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

    const title = cleanText(req.body?.title, 180) || 'Untitled Asset';
    const usageTags = normalizeUsageTagsServer(req.body?.usageTags);
    const customTag = cleanText(req.body?.customTag, 60);
    const notes = cleanText(req.body?.notes, 500);
    const mimeType = cleanText(req.body?.mimeType, 64);
    const sizeBytes =
      typeof req.body?.sizeBytes === 'number' &&
      Number.isFinite(req.body.sizeBytes) &&
      req.body.sizeBytes >= 0
        ? Math.min(50_000_000, Math.floor(req.body.sizeBytes))
        : undefined;

    const store = readStore();
    if (!store.mediaLibrary || typeof store.mediaLibrary !== 'object') {
      store.mediaLibrary = {};
    }
    const now = Date.now();
    const existing = store.mediaLibrary[id];
    const asset: StoredMediaLibraryAsset = {
      id,
      kind,
      mediaUrl: safeUrl,
      title,
      usageTags,
      ...(customTag ? { customTag } : {}),
      ...(notes ? { notes } : {}),
      ...(mimeType ? { mimeType } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    store.mediaLibrary[id] = asset;
    writeStore(store);

    res.status(existing ? 200 : 201).json({
      ok: true,
      asset,
      mediaLibrary: Object.values(store.mediaLibrary).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    });
  });

  // Update metadata & tags of an existing Global Media Library asset
  app.put('/api/admin/media-library/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid media asset ID.' });
      return;
    }

    const store = readStore();
    const existing = store.mediaLibrary?.[id];
    if (!existing) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }

    const cleanText = (v: unknown, max: number) =>
      typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '';

    const nextTitle =
      typeof req.body?.title === 'string'
        ? cleanText(req.body.title, 180) || existing.title
        : existing.title;
    const nextTags =
      'usageTags' in (req.body ?? {})
        ? normalizeUsageTagsServer(req.body.usageTags)
        : existing.usageTags;
    const nextCustomTag =
      'customTag' in (req.body ?? {})
        ? cleanText(req.body.customTag, 60)
        : existing.customTag;
    const nextNotes =
      'notes' in (req.body ?? {})
        ? cleanText(req.body.notes, 500)
        : existing.notes;

    const updated: StoredMediaLibraryAsset = {
      ...existing,
      title: nextTitle,
      usageTags: nextTags,
      ...(nextCustomTag ? { customTag: nextCustomTag } : {}),
      ...(nextNotes ? { notes: nextNotes } : {}),
      updatedAt: Date.now(),
    };
    if (!nextCustomTag) delete updated.customTag;
    if (!nextNotes) delete updated.notes;

    store.mediaLibrary[id] = updated;
    writeStore(store);

    res.json({
      ok: true,
      asset: updated,
      mediaLibrary: Object.values(store.mediaLibrary).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    });
  });

  // Batch-edit usage tags across multiple selected media assets at once
  app.post('/api/admin/media-library/batch-tags', requireAdmin, (req, res) => {
    const idsRaw = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const ids = idsRaw
      .filter(
        (x: unknown): x is string =>
          typeof x === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(x.trim())
      )
      .map((x: string) => x.trim());

    if (ids.length === 0) {
      res.status(400).json({ error: 'Select at least one media item to batch edit.' });
      return;
    }

    const mode: 'add' | 'replace' | 'remove' =
      req.body?.mode === 'replace' || req.body?.mode === 'remove'
        ? req.body.mode
        : 'add';
    const targetTags = normalizeUsageTagsServer(req.body?.usageTags);
    const hasCustomTag = 'customTag' in (req.body ?? {}) && typeof req.body?.customTag === 'string';
    const cleanCustomTag = hasCustomTag
      ? String(req.body.customTag).replace(/\r/g, '').trim().slice(0, 60)
      : undefined;

    const store = readStore();
    if (!store.mediaLibrary || typeof store.mediaLibrary !== 'object') {
      store.mediaLibrary = {};
    }

    const now = Date.now();
    let updatedCount = 0;

    for (const id of ids) {
      const existing = store.mediaLibrary[id];
      if (!existing) continue;
      let nextTags: StoredMediaUsageTag[];
      if (mode === 'replace') {
        nextTags = targetTags;
      } else if (mode === 'remove') {
        const dropSet = new Set(targetTags);
        nextTags = existing.usageTags.filter((t) => !dropSet.has(t));
      } else {
        const merged = [...existing.usageTags];
        for (const t of targetTags) {
          if (!merged.includes(t)) merged.push(t);
        }
        nextTags = merged;
      }

      const nextAsset: StoredMediaLibraryAsset = {
        ...existing,
        usageTags: nextTags,
        updatedAt: now,
      };
      if (cleanCustomTag !== undefined) {
        if (cleanCustomTag) {
          nextAsset.customTag = cleanCustomTag;
        } else {
          delete nextAsset.customTag;
        }
      }
      store.mediaLibrary[id] = nextAsset;
      updatedCount++;
    }

    writeStore(store);

    res.json({
      ok: true,
      updatedCount,
      mediaLibrary: Object.values(store.mediaLibrary).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    });
  });

  // Delete an asset from Global Media Library (and safely unlink unused uploaded /api/media file)
  app.delete('/api/admin/media-library/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid media asset ID.' });
      return;
    }

    const store = readStore();
    const removed = store.mediaLibrary?.[id];
    if (store.mediaLibrary && id in store.mediaLibrary) {
      delete store.mediaLibrary[id];
      writeStore(store);
    }

    // Only unlink local /api/media/<filename> if nothing else in the store still references it
    if (removed?.mediaUrl && /^\/api\/media\/[a-f0-9-]{36}\.(mp4|webm|mov)$/i.test(removed.mediaUrl)) {
      const url = removed.mediaUrl;
      const referencedElsewhere =
        store.openingPhotoUrl === url ||
        store.day12Showcase?.mediaUrl === url ||
        store.finalVault?.rewardMediaUrl === url ||
        Object.values(store.mediaLibrary ?? {}).some((a) => a.mediaUrl === url) ||
        Object.values(store.insideMedia ?? {}).some((m) => m.mediaUrl === url) ||
        Object.values(store.hostDrafts ?? {}).some((d) => {
          if (!d || typeof d !== 'object') return false;
          return (d as { mediaUrl?: unknown }).mediaUrl === url;
        });

      if (!referencedElsewhere) {
        const filename = url.slice('/api/media/'.length);
        const resolved = path.resolve(MEDIA_DIR, filename);
        if (resolved.startsWith(MEDIA_DIR + path.sep) && fs.existsSync(resolved)) {
          try {
            fs.unlinkSync(resolved);
          } catch {
            // Non-fatal file cleanup failure
          }
        }
      }
    }

    res.json({
      ok: true,
      mediaLibrary: Object.values(store.mediaLibrary ?? {}).sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`) && !filePath.includes(`${path.sep}src${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Table for You listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
