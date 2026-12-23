import { User, Volume2, VolumeX } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';

interface TopBarProps {
  route: '/' | '/account';
  mode: VoiceMode;
  soundEnabled: boolean;
  isSignedIn: boolean;
  userLabel?: string;
  onNavigate: (path: '/' | '/login' | '/account') => void;
  onToggleMode: () => void;
  onToggleSound: () => void;
}

export function TopBar({
  route,
  mode,
  soundEnabled,
  isSignedIn,
  userLabel,
  onNavigate,
  onToggleMode,
  onToggleSound,
}: TopBarProps) {
  const isPlain = mode === 'plain';

  return (
    <header className="sticky top-0 z-30 border-b-[3px] border-ink bg-paper">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="whitespace-nowrap shrink-0 font-display text-xl tracking-tight text-ink sm:text-2xl"
        >
          {t(COPY.brand, mode)}
        </a>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-3">

          {isSignedIn || route !== '/account' ? (
            <a
              href={isSignedIn ? '/account' : '/login'}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(isSignedIn ? '/account' : '/login');
              }}
              aria-label={isSignedIn ? t(COPY.nav.account, mode) : t(COPY.nav.signIn, mode)}
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-2 border-ink px-2.5 py-2 text-xs font-bold shadow-[2px_2px_0px_#141414] transition-[transform,background-color] duration-150 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:px-3 sm:text-sm ${
                route === '/account'
                  ? 'bg-ink text-paper-surface'
                  : isSignedIn
                    ? 'bg-lime text-ink hover:bg-paper-surface'
                    : 'bg-paper-surface text-ink hover:bg-lime'
              }`}
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isSignedIn ? userLabel || t(COPY.nav.account, mode) : t(COPY.nav.signIn, mode)}
              </span>
            </a>
          ) : null}

          <button
            type="button"
            data-sound-toggle="true"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? t(COPY.nav.soundOn, mode) : t(COPY.nav.soundOff, mode)}
            title={soundEnabled ? t(COPY.nav.soundOn, mode) : t(COPY.nav.soundOff, mode)}
            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap border-2 border-ink px-2 py-2 text-xs font-bold shadow-[2px_2px_0px_#141414] transition-[transform,background-color] duration-150 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:px-3 ${
              soundEnabled ? 'bg-lime text-ink' : 'bg-paper-surface text-ink hover:bg-paper-deep'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {soundEnabled ? t(COPY.nav.soundOn, mode) : t(COPY.nav.soundOff, mode)}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMode}
            aria-pressed={isPlain}
            aria-label={t(COPY.nav.plainToggleActive, mode)}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-2 border-ink px-2.5 py-2 text-xs font-bold shadow-[2px_2px_0px_#141414] transition-[transform,background-color] duration-150 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:gap-2 sm:px-3 sm:text-sm ${
              isPlain ? 'bg-cobalt text-paper-surface' : 'bg-paper-surface text-ink hover:bg-lime'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-3.5 w-3.5 border-2 border-ink ${
                isPlain ? 'bg-lime' : 'bg-paper'
              }`}
            />
            <span>{t(COPY.nav.plainToggleLabel, mode)}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
