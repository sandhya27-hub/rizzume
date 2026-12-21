import { ArrowLeft, FileText, Lock, Scale, ShieldCheck } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { Card } from '../components/ui/Card';
import { HandUnderline } from '../components/ui/HandUnderline';

interface LegalPageProps {
  kind: 'privacy' | 'terms';
  mode: VoiceMode;
  onBack: () => void;
  onSwitchKind: (kind: 'privacy' | 'terms') => void;
}

const LAST_UPDATED = '2026-12-21';

export function LegalPage({ kind, mode, onBack, onSwitchKind }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';
  const title = isPrivacy ? t(COPY.legal.privacyTitle, mode) : t(COPY.legal.termsTitle, mode);
  const intro = isPrivacy ? t(COPY.legal.privacyIntro, mode) : t(COPY.legal.termsIntro, mode);

  const sections = isPrivacy
    ? [
        {
          id: 'sent',
          icon: <ShieldCheck className="h-5 w-5 shrink-0 text-cobalt" aria-hidden="true" />,
          heading: t(COPY.legal.privacySections.sentTitle, mode),
          body: t(COPY.legal.privacySections.sentBody, mode),
        },
        {
          id: 'stored',
          icon: <Lock className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />,
          heading: t(COPY.legal.privacySections.storedTitle, mode),
          body: t(COPY.legal.privacySections.storedBody, mode),
        },
        {
          id: 'keys',
          icon: <ShieldCheck className="h-5 w-5 shrink-0 text-tomato" aria-hidden="true" />,
          heading: t(COPY.legal.privacySections.keysTitle, mode),
          body: t(COPY.legal.privacySections.keysBody, mode),
        },
        {
          id: 'rights',
          icon: <FileText className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />,
          heading: t(COPY.legal.privacySections.rightsTitle, mode),
          body: t(COPY.legal.privacySections.rightsBody, mode),
        },
      ]
    : [
        {
          id: 'age',
          icon: <Scale className="h-5 w-5 shrink-0 text-tomato" aria-hidden="true" />,
          heading: t(COPY.legal.termsSections.ageTitle, mode),
          body: t(COPY.legal.termsSections.ageBody, mode),
        },
        {
          id: 'practice',
          icon: <FileText className="h-5 w-5 shrink-0 text-cobalt" aria-hidden="true" />,
          heading: t(COPY.legal.termsSections.practiceTitle, mode),
          body: t(COPY.legal.termsSections.practiceBody, mode),
        },
        {
          id: 'limits',
          icon: <Lock className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />,
          heading: t(COPY.legal.termsSections.limitsTitle, mode),
          body: t(COPY.legal.termsSections.limitsBody, mode),
        },
        {
          id: 'content',
          icon: <ShieldCheck className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />,
          heading: t(COPY.legal.termsSections.contentTitle, mode),
          body: t(COPY.legal.termsSections.contentBody, mode),
        },
      ];

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t(COPY.legal.backHome, mode)}</span>
        </button>

        <div className="flex items-center gap-2">
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onSwitchKind('privacy');
            }}
            aria-current={isPrivacy ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center border-2 border-ink px-3 py-1.5 text-xs font-bold ${
              isPrivacy
                ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#C8F135]'
                : 'bg-paper-surface text-ink hover:bg-lime'
            }`}
          >
            {t(COPY.footer.privacyLink, mode)}
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onSwitchKind('terms');
            }}
            aria-current={!isPrivacy ? 'page' : undefined}
            className={`inline-flex min-h-[44px] items-center border-2 border-ink px-3 py-1.5 text-xs font-bold ${
              !isPrivacy
                ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#1F4BFF]'
                : 'bg-paper-surface text-ink hover:bg-lime'
            }`}
          >
            {t(COPY.footer.termsLink, mode)}
          </a>
        </div>
      </div>

      <header className="mb-8 space-y-3 border-b-[3px] border-ink pb-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
          {t(COPY.legal.lastUpdatedLabel, mode)}: {LAST_UPDATED}
        </p>
        <h1 className="font-display text-3xl leading-tight text-ink sm:text-5xl">
          <HandUnderline accent={isPrivacy ? 'cobalt' : 'tomato'} thickness={7}>
            {title}
          </HandUnderline>
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink">{intro}</p>
      </header>

      <div className="space-y-5">
        {sections.map((section) => (
          <Card key={section.id} tone="paper" shadow="md" className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              {section.icon}
              <h2 className="font-display text-xl leading-tight text-ink">{section.heading}</h2>
            </div>
            <p className="text-sm leading-relaxed text-ink sm:text-base">{section.body}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
