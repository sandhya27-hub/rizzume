import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LazyMotion, MotionConfig } from 'motion/react';
import { COPY, t, type VoiceMode } from './copy';
import { playReactionSound, readInitialSoundEnabled, saveSoundEnabled } from './lib/sound';
import { auth, completeGoogleRedirect } from './lib/firebase';
import { fetchMyAccount } from './lib/accountApi';
import { TopBar } from './components/TopBar';
import { Footer } from './components/Footer';
import { LandingDirectionsPage } from './pages/LandingDirectionsPage';
import { Toast, type ToastItem, type ToastTone } from './components/ui/Toast';

const UploadPage = lazy(() =>
  import('./pages/UploadPage').then((mod) => ({ default: mod.UploadPage })),
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((mod) => ({ default: mod.LegalPage })),
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((mod) => ({ default: mod.AccountPage })),
);

type AppRoute = '/' | '/upload' | '/privacy' | '/terms' | '/login' | '/signup' | '/account';

const VOICE_STORAGE_KEY = 'rizzume_voice_mode';

function readInitialRoute(): AppRoute {
  const path = window.location.pathname;
  if (path === '/upload') return '/upload';
  if (path === '/privacy') return '/privacy';
  if (path === '/terms') return '/terms';
  if (path === '/login') return '/login';
  if (path === '/signup') return '/signup';
  if (path === '/account') return '/account';
  return '/';
}

function isPublicRoute(route: AppRoute): boolean {
  return route === '/login' || route === '/signup' || route === '/privacy' || route === '/terms';
}

function readInitialVoiceMode(): VoiceMode {
  try {
    const saved = window.localStorage.getItem(VOICE_STORAGE_KEY);
    return saved === 'plain' ? 'plain' : 'genz';
  } catch {
    return 'genz';
  }
}

const loadMotionFeatures = () => import('./lib/motionFeatures').then((mod) => mod.default);

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readInitialRoute);
  const [mode, setMode] = useState<VoiceMode>(readInitialVoiceMode);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readInitialSoundEnabled);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [redirectAuthErrorCode, setRedirectAuthErrorCode] = useState<string | null>(null);

  const intendedRouteRef = useRef<'/' | '/upload' | '/account'>('/upload');
  const syncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    completeGoogleRedirect().catch((err) => {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : 'auth/redirect-failed';
      setRedirectAuthErrorCode(code);
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (user) {
        setRedirectAuthErrorCode(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(readInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (nextRoute: AppRoute, options?: { replace?: boolean }) => {
      if (window.location.pathname !== nextRoute) {
        if (options?.replace) {
          window.history.replaceState(null, '', nextRoute);
        } else {
          window.history.pushState(null, '', nextRoute);
        }
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [],
  );

  // Enforce mandatory sign-in: redirect protected routes to /login when signed out,
  // and send freshly signed-in users directly to the resume upload page (/upload)
  // unless they explicitly requested /account.
  useEffect(() => {
    if (!authReady) return;

    if (!authUser) {
      syncedUidRef.current = null;
      if (!isPublicRoute(route)) {
        const nextTarget: '/upload' | '/account' = route === '/account' ? '/account' : '/upload';
        intendedRouteRef.current = nextTarget;
        try {
          window.sessionStorage.setItem('rizzume_post_login_route', nextTarget);
        } catch {
          // Ignore storage restrictions
        }
        navigate('/login', { replace: true });
      }
      return;
    }

    if (syncedUidRef.current !== authUser.uid) {
      syncedUidRef.current = authUser.uid;
      // Ensure every signed-in user is recorded in the user database when configured.
      void fetchMyAccount().catch(() => {});
    }

    if (route === '/login' || route === '/signup') {
      let savedTarget: string | null = null;
      try {
        savedTarget = window.sessionStorage.getItem('rizzume_post_login_route');
        window.sessionStorage.removeItem('rizzume_post_login_route');
      } catch {
        // Ignore storage restrictions
      }
      const target: '/upload' | '/account' =
        savedTarget === '/account' || intendedRouteRef.current === '/account'
          ? '/account'
          : '/upload';
      intendedRouteRef.current = '/upload';
      navigate(target, { replace: true });
    }
  }, [authReady, authUser, navigate, route]);

  const setVoiceMode = useCallback((next: VoiceMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(VOICE_STORAGE_KEY, next);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode((prev) => {
      const next: VoiceMode = prev === 'genz' ? 'plain' : 'genz';
      try {
        window.localStorage.setItem(VOICE_STORAGE_KEY, next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  // Sync active visual theme mode on <html> so Plain mode transforms the entire app.
  useEffect(() => {
    document.documentElement.setAttribute('data-voice-mode', mode);
  }, [mode]);

  // Global tactile click audio whenever sound mode is ON.
  useEffect(() => {
    if (!soundEnabled) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const interactive = target.closest(
        'button, a[href], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], summary, select, input[type="checkbox"], input[type="radio"]',
      );
      if (!interactive) return;
      if (interactive.hasAttribute('disabled') || interactive.getAttribute('aria-disabled') === 'true') {
        return;
      }
      if (
        interactive.getAttribute('data-sound') === 'none' ||
        interactive.getAttribute('data-sound-toggle') === 'true'
      ) {
        return;
      }

      if (interactive.getAttribute('role') === 'tab') {
        playReactionSound('tab', true);
      } else if (
        interactive.hasAttribute('aria-pressed') ||
        interactive.getAttribute('role') === 'switch' ||
        interactive.getAttribute('role') === 'checkbox' ||
        (interactive instanceof HTMLInputElement &&
          (interactive.type === 'checkbox' || interactive.type === 'radio'))
      ) {
        playReactionSound('toggle', true);
      } else if (interactive.tagName === 'A') {
        playReactionSound('link', true);
      } else {
        playReactionSound('click', true);
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      if (next) {
        playReactionSound('confirm', true);
      }
      return next;
    });
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone) => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const headerRoute: '/' | '/account' =
    route === '/login' || route === '/signup' || route === '/account' ? '/account' : '/';

  const firstName = authUser?.displayName?.trim().split(/\s+/)[0]?.slice(0, 14) || undefined;
  const requiresAuthRedirect = !authReady || (!authUser && !isPublicRoute(route));

  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures} strict>
        <div className="flex min-h-[100svh] flex-col bg-paper text-ink">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:border-[3px] focus:border-ink focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink focus:shadow-[4px_4px_0px_#141414]"
          >
            {t(COPY.a11y.skipToMain, mode)}
          </a>

          <TopBar
            route={headerRoute}
            mode={mode}
            soundEnabled={soundEnabled}
            isSignedIn={Boolean(authUser)}
            userLabel={firstName}
            onNavigate={(next) => {
              if (!authUser && !isPublicRoute(next)) {
                navigate('/login');
                return;
              }
              navigate(next);
            }}
            onToggleMode={toggleMode}
            onToggleSound={toggleSound}
          />

          <div className="flex-1">
            <Suspense
              fallback={
                <main id="main-content" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Loading...
                  </p>
                </main>
              }
            >
              {requiresAuthRedirect ? (
                <main id="main-content" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                    {t(COPY.account.loadingAccount, mode)}
                  </p>
                </main>
              ) : route === '/privacy' || route === '/terms' ? (
                <LegalPage
                  kind={route === '/privacy' ? 'privacy' : 'terms'}
                  mode={mode}
                  onBack={() => navigate(authUser ? '/' : '/login')}
                  onSwitchKind={(kind) => navigate(kind === 'privacy' ? '/privacy' : '/terms')}
                />
              ) : !authUser || route === '/login' || route === '/signup' || route === '/account' ? (
                <AccountPage
                  initialTab={route === '/signup' ? 'signup' : 'login'}
                  mode={mode}
                  authUser={authUser}
                  authReady={authReady}
                  initialAuthErrorCode={redirectAuthErrorCode}
                  onClearInitialAuthError={() => setRedirectAuthErrorCode(null)}
                  onModeChange={setVoiceMode}
                  onBack={() => navigate(authUser ? '/' : '/login')}
                  onNavigateLegal={(kind) => navigate(kind === 'privacy' ? '/privacy' : '/terms')}
                  onStartReview={() => navigate('/upload')}
                  onToast={showToast}
                />
              ) : route === '/upload' ? (
                <UploadPage
                  mode={mode}
                  soundEnabled={soundEnabled}
                  authUser={authUser}
                  onBack={() => navigate('/')}
                  onNavigateLegal={(kind) => navigate(kind === 'privacy' ? '/privacy' : '/terms')}
                  onToast={showToast}
                />
              ) : (
                <LandingDirectionsPage
                  mode={mode}
                  onStartReview={() => navigate('/upload')}
                  onToast={showToast}
                />
              )}
            </Suspense>
          </div>

          <Footer
            mode={mode}
            onNavigate={(next) => {
              if (!authUser && !isPublicRoute(next)) {
                navigate('/login');
                return;
              }
              navigate(next);
            }}
          />

          <Toast toast={toast} onDismiss={dismissToast} />
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
