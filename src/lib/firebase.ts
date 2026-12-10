import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  HOST_ADMIN_EMAIL,
  HOST_ADMIN_EMAILS,
  isVerifiedHostFirebaseUser,
} from './hostAllowlist';

const app = initializeApp(firebaseConfig);
const isBrowser =
  typeof window !== 'undefined' && typeof document !== 'undefined';

export const db = isBrowser
  ? initializeFirestore(
      app,
      {
        localCache: memoryLocalCache(),
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 15,
        },
      },
      firebaseConfig.firestoreDatabaseId
    )
  : getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.useDeviceLanguage();

export { HOST_ADMIN_EMAIL, HOST_ADMIN_EMAILS, isVerifiedHostFirebaseUser };

export function isVerifiedGoogleUser(user: User | null | undefined): boolean {
  if (!user) return false;
  const normalized = (user.email || '').trim().toLowerCase();
  return Boolean(user.emailVerified) && normalized.includes('@');
}

export interface GoogleSignInOptions {
  loginHint?: string;
  forceSelectAccount?: boolean;
  signOutFirst?: boolean;
}

function mapFirebaseAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked') {
    return new Error(
      'Sign-in popup was blocked by your browser or preview frame. Allow popups for this site, open the app in a new browser tab, or use Gmail ID & Password / Host Code below.'
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error(
      'Google sign-in popup was closed before finishing. Try again, or use Gmail ID & Password below.'
    );
  }
  if (code === 'auth/unauthorized-domain') {
    return new Error(
      'This domain is not authorized for Google Sign-In yet. Open the app via the main URL or unlock with your Host Code below.'
    );
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return new Error(
      'Email & Password sign-in is not enabled in Firebase Authentication yet. Enable "Email/Password" in Firebase Console (Authentication → Sign-in method), or use the Google Popup tab ("Use another account").'
    );
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error(
      'Incorrect email or password. If this Gmail has not set a password here yet, switch to "Create Account" or sign in via the Google Popup tab ("Use another account").'
    );
  }
  if (code === 'auth/email-already-in-use') {
    return new Error(
      'An account with this Gmail already exists here. Switch to "Sign In" or use "Forgot password" / the Google Popup tab.'
    );
  }
  if (code === 'auth/invalid-email') {
    return new Error('Please enter a valid Gmail or email address.');
  }
  if (code === 'auth/weak-password') {
    return new Error('Password must be at least 6 characters long.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error(
      'Too many attempts right now. Please wait a minute before trying again, or reset your password.'
    );
  }
  if (code === 'auth/network-request-failed') {
    return new Error(
      'Network issue contacting authentication servers. Check your connection or use your Host Code below.'
    );
  }
  return err instanceof Error ? err : new Error('Authentication failed.');
}

export async function signInHostWithGoogle(
  options?: GoogleSignInOptions
): Promise<User> {
  const hint = (options?.loginHint || '').trim();
  if ((options?.signOutFirst || hint) && auth.currentUser) {
    await signOut(auth).catch(() => {});
  }
  const provider = new GoogleAuthProvider();
  const customParams: Record<string, string> = {};
  if (hint) {
    customParams.login_hint = hint;
    if (options?.forceSelectAccount) {
      customParams.prompt = 'select_account';
    }
  } else {
    customParams.prompt = 'select_account';
  }
  provider.setCustomParameters(customParams);
  try {
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function signInHostWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  const normalized = email.trim();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Please enter a valid Gmail or email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, normalized, password);
    return cred.user;
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function signUpHostWithEmailPassword(
  email: string,
  password: string
): Promise<{ user: User; verificationSent: boolean }> {
  const normalized = email.trim();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Please enter a valid Gmail or email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, normalized, password);
    let verificationSent = false;
    if (!cred.user.emailVerified) {
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
    }
    return { user: cred.user, verificationSent };
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function resendHostVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('No signed-in account found. Sign in first.');
  }
  try {
    await sendEmailVerification(user);
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function refreshCurrentFirebaseUser(): Promise<User | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    await user.reload();
    await user.getIdToken(true);
    return auth.currentUser;
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function sendHostPasswordResetEmail(email: string): Promise<void> {
  const normalized = email.trim();
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Enter your Gmail / email address first to send a reset link.');
  }
  try {
    await sendPasswordResetEmail(auth, normalized);
  } catch (err: unknown) {
    throw mapFirebaseAuthError(err);
  }
}

export async function signOutFirebaseHost(): Promise<void> {
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  const ref = doc(db, 'test', 'connection');
  try {
    await getDocFromServer(ref);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await getDocFromServer(ref);
        return;
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

if (isBrowser) {
  window.setTimeout(() => {
    void testConnection();
  }, 1800);
} else {
  void testConnection();
}
