import { COPY, t, type VoiceMode } from '../copy';

export type FooterRoute = '/' | '/styleguide' | '/privacy' | '/terms';

interface FooterProps {
  mode: VoiceMode;
  onNavigate: (route: FooterRoute) => void;
}

export function Footer({ mode, onNavigate }: FooterProps) {
  return (
    <footer className="border-t-[3px] border-ink bg-paper-deep">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-mono text-xs font-bold text-ink-muted">
          {t(COPY.footer.tagline, mode)}
        </p>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy');
            }}
            className="inline-flex min-h-[44px] items-center text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
          >
            {t(COPY.footer.privacyLink, mode)}
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/terms');
            }}
            className="inline-flex min-h-[44px] items-center text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
          >
            {t(COPY.footer.termsLink, mode)}
          </a>
          <a
            href="/styleguide"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/styleguide');
            }}
            className="inline-flex min-h-[44px] items-center text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
          >
            {t(COPY.footer.styleguideLink, mode)}
          </a>
        </nav>
      </div>
    </footer>
  );
}
