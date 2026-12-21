import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import { COPY, t, type VoiceMode } from './copy';
import { readInitialSoundEnabled, saveSoundEnabled } from './lib/sound';
import { TopBar } from './components/TopBar';
import { Footer } from './components/Footer';
import { LandingDirectionsPage } from './pages/LandingDirectionsPage';
import { Toast, type ToastItem, type ToastTone } from './components/ui/Toast';

const StyleguidePage = lazy(() =>
  import('./pages/StyleguidePage').then((mod) => ({ default: mod.StyleguidePage })),
);
const UploadPage = lazy(() =>
  import('./pages/UploadPage').then((mod) => ({ default: mod.UploadPage })),
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((mod) => ({ default: mod.LegalPage })),
);

type AppRoute = '/' | '/styleguide' | '/upload' | '/privacy' | '/terms';

const VOICE_STORAGE_KEY = 'rizzume_voice_mode';

function readInitialRoute(): AppRoute {
  if (window.location.pathname === '/styleguide') return '/styleguide';
  if (window.location.pathname === '/upload') return '/upload';
  if (window.location.pathname === '/privacy') return '/privacy';
  if (window.location.pathname === '/terms') return '/terms';
  return '/';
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

  useEffect(() => {
    const onPopState = () => setRoute(readInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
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

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      return next;
    });
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone) => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const headerRoute = route === '/styleguide' ? '/styleguide' : '/';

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
            onNavigate={navigate}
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
              {route === '/styleguide' ? (
                <StyleguidePage
                  mode={mode}
                  onBack={() => navigate('/')}
                  onToast={showToast}
                />
              ) : route === '/upload' ? (
                <UploadPage
                  mode={mode}
                  soundEnabled={soundEnabled}
                  onBack={() => navigate('/')}
                  onNavigateLegal={(kind) => navigate(kind === 'privacy' ? '/privacy' : '/terms')}
                  onToast={showToast}
                />
              ) : route === '/privacy' || route === '/terms' ? (
                <LegalPage
                  kind={route === '/privacy' ? 'privacy' : 'terms'}
                  mode={mode}
                  onBack={() => navigate('/')}
                  onSwitchKind={(kind) => navigate(kind === 'privacy' ? '/privacy' : '/terms')}
                />
              ) : (
                <LandingDirectionsPage
                  mode={mode}
                  onNavigateStyleguide={() => navigate('/styleguide')}
                  onStartReview={() => navigate('/upload')}
                  onToast={showToast}
                />
              )}
            </Suspense>
          </div>

          <Footer mode={mode} onNavigate={navigate} />

          <Toast toast={toast} onDismiss={dismissToast} />
        </div>
      </LazyMotion>
    </MotionConfig>
  );
}
