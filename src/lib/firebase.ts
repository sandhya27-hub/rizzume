import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Explicitly keep auth state persisted across full-page redirects on mobile browsers.
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence errors in restricted private/sandboxed browsing modes.
});

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const signInWithGoogleRedirect = () => signInWithRedirect(auth, googleAuthProvider);
export const completeGoogleRedirect = () => getRedirectResult(auth);
export const logOut = () => signOut(auth);

/**
 * Detects embedded in-app browsers (WhatsApp, Instagram, Facebook, LinkedIn, etc.)
 * where Google OAuth popups frequently fail or get blocked.
 */
export function isEmbeddedInAppBrowser(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!ua) return false;
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|WhatsApp|Snapchat|Twitter|LinkedInApp|; wv\)/i.test(
    ua,
  );
}

/**
 * Returns true when running inside an iframe (such as the AI Studio preview pane),
 * where full-page signInWithRedirect triggers Google 403 / X-Frame errors.
 */
export function isInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user: User | null = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to continue.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

export async function authFetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = 35_000,
): Promise<Response> {
  await auth.authStateReady();
  const user: User | null = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to continue.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, headers, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}
