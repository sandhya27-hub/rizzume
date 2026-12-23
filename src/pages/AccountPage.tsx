import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { HandUnderline } from '../components/ui/HandUnderline';
import { handleTablistKeyDown } from '../lib/keyboardNav';
import {
  isEmbeddedInAppBrowser,
  isInIframe,
  logOut,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase';
import {
  deleteMyAccount,
  fetchMyAccount,
  saveMyProfile,
  type ExperienceLevel,
  type ScoreSnapshot,
  type UserProfile,
} from '../lib/accountApi';
import type { ToastTone } from '../components/ui/Toast';

export type AccountTab = 'login' | 'signup';

interface AccountPageProps {
  initialTab: AccountTab;
  mode: VoiceMode;
  authUser: User | null;
  authReady: boolean;
  initialAuthErrorCode?: string | null;
  onClearInitialAuthError?: () => void;
  onModeChange: (nextMode: VoiceMode) => void;
  onBack: () => void;
  onNavigateLegal?: (kind: 'privacy' | 'terms') => void;
  onStartReview: () => void;
  onToast: (message: string, tone: ToastTone) => void;
}

const EXPERIENCE_OPTIONS: Array<{ value: ExperienceLevel; labelKey: keyof typeof COPY.account }> = [
  { value: '', labelKey: 'expUnspecified' },
  { value: 'student', labelKey: 'expStudent' },
  { value: 'junior', labelKey: 'expJunior' },
  { value: 'mid', labelKey: 'expMid' },
  { value: 'senior', labelKey: 'expSenior' },
];

export function AccountPage({
  initialTab,
  mode,
  authUser,
  authReady,
  initialAuthErrorCode,
  onClearInitialAuthError,
  onModeChange,
  onBack,
  onNavigateLegal,
  onStartReview,
  onToast,
}: AccountPageProps) {
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [authBusy, setAuthBusy] = useState(false);
  const [authBusyMode, setAuthBusyMode] = useState<'popup' | 'redirect'>('popup');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [inAppBrowser] = useState(() => isEmbeddedInAppBrowser());
  const [insideIframe] = useState(() => isInIframe());

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [history, setHistory] = useState<ScoreSnapshot[]>([]);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Editable form fields
  const [displayName, setDisplayName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('');
  const [voiceMode, setVoiceMode] = useState<VoiceMode>(mode);
  const [saving, setSaving] = useState(false);

  // Delete confirmation dialog state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cancelDeleteRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!authUser) {
      setProfile(null);
      setHistory([]);
      setProfileError(null);
      return;
    }

    let active = true;
    setLoadingProfile(true);
    setProfileError(null);

    fetchMyAccount()
      .then((data) => {
        if (!active) return;
        setProfile(data.profile);
        setHistory(data.history);
        setDisplayName(data.profile.displayName || authUser.displayName || '');
        setTargetRole(data.profile.targetRole);
        setExperienceLevel(data.profile.experienceLevel);
        setVoiceMode(data.profile.voiceMode);
        if (data.profile.voiceMode !== mode) {
          onModeChange(data.profile.voiceMode);
        }
      })
      .catch((err) => {
        if (!active) return;
        setProfileError(err instanceof Error ? err.message : t(COPY.account.errorGeneric, mode));
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [authUser]);

  useEffect(() => {
    if (!confirmDeleteOpen) return;
    cancelDeleteRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmDeleteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDeleteOpen]);

  const mapAuthError = (code: string): { message: string; offerRedirect: boolean } => {
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return { message: t(COPY.account.errorAuthPopup, mode), offerRedirect: !insideIframe };
    }
    if (code === 'auth/unauthorized-domain') {
      const host = window.location.hostname || 'this domain';
      return { message: `${t(COPY.account.errorAuthDomain, mode)} (${host})`, offerRedirect: false };
    }
    if (code === 'auth/operation-not-allowed') {
      return { message: t(COPY.account.errorAuthProvider, mode), offerRedirect: false };
    }
    if (code === 'auth/network-request-failed') {
      return {
        message: `${t(COPY.account.errorAuthNetwork, mode)} (${code})`,
        offerRedirect: !insideIframe,
      };
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return { message: t(COPY.account.errorAuthDifferentCredential, mode), offerRedirect: false };
    }
    return {
      message: code
        ? `${t(COPY.account.errorGeneric, mode)} (${code})`
        : t(COPY.account.errorGeneric, mode),
      offerRedirect: !insideIframe && (code === 'auth/internal-error' || code === 'auth/redirect-failed'),
    };
  };

  useEffect(() => {
    if (!initialAuthErrorCode) return;
    const mapped = mapAuthError(initialAuthErrorCode);
    setAuthError(mapped.message);
    setShowRedirectFallback(mapped.offerRedirect);
    onClearInitialAuthError?.();
  }, [initialAuthErrorCode]);

  const handleGoogleRedirectAuth = async () => {
    setAuthError(null);
    setShowRedirectFallback(false);
    setAuthBusyMode('redirect');
    setAuthBusy(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const mapped = mapAuthError(code);
      setAuthError(mapped.message);
      setShowRedirectFallback(false);
      setAuthBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError(null);
    setShowRedirectFallback(false);
    setAuthBusyMode('popup');
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-blocked' && !insideIframe) {
        try {
          setAuthBusyMode('redirect');
          await signInWithGoogleRedirect();
          return;
        } catch (redirectErr) {
          const rCode =
            redirectErr && typeof redirectErr === 'object' && 'code' in redirectErr
              ? String((redirectErr as { code?: unknown }).code)
              : '';
          const mapped = mapAuthError(rCode || code);
          setAuthError(mapped.message);
          setShowRedirectFallback(mapped.offerRedirect);
          return;
        }
      }
      const mapped = mapAuthError(code);
      setAuthError(mapped.message);
      setShowRedirectFallback(mapped.offerRedirect);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setSaving(true);
    try {
      const updated = await saveMyProfile({
        displayName,
        targetRole,
        experienceLevel,
        voiceMode,
      });
      setProfile(updated);
      onModeChange(updated.voiceMode);
      onToast(t(COPY.account.savedToast, updated.voiceMode), 'lime');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : t(COPY.account.errorGeneric, mode));
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      onToast(t(COPY.account.signedOutToast, mode), 'cobalt');
    } catch {
      setProfileError(t(COPY.account.errorGeneric, mode));
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setProfileError(null);
    try {
      await deleteMyAccount();
      await logOut();
      setConfirmDeleteOpen(false);
      onToast(t(COPY.account.deletedToast, mode), 'cobalt');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : t(COPY.account.errorGeneric, mode));
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (!authReady) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
          {t(COPY.account.loadingAccount, mode)}
        </p>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`mx-auto max-w-5xl px-4 sm:px-6 ${
        !authUser
          ? 'flex min-h-[calc(100svh-7.5rem)] flex-col justify-center py-5 sm:py-8 lg:py-12'
          : 'pt-6 pb-20 sm:pt-10'
      }`}
    >
      {authUser ? (
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t(COPY.account.backHome, mode)}</span>
        </button>
      ) : null}

      {!authUser ? (
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Editorial heading — always first; desktop also shows benefits directly underneath */}
          <div className="space-y-2.5 sm:space-y-3 lg:col-span-5 lg:space-y-5">
            <h1 className="text-balance font-display text-[1.7rem] leading-[1.06] text-ink sm:text-4xl">
              <HandUnderline accent={tab === 'signup' ? 'lime' : 'cobalt'} thickness={6}>
                {tab === 'signup'
                  ? t(COPY.account.signupTitle, mode)
                  : t(COPY.account.loginTitle, mode)}
              </HandUnderline>
            </h1>

            <p className="text-sm leading-relaxed text-ink sm:text-base">
              {tab === 'signup'
                ? t(COPY.account.signupSubtitle, mode)
                : t(COPY.account.loginSubtitle, mode)}
            </p>

            {/* Desktop benefits card (hidden on mobile so auth card stays immediately under headline) */}
            <div className="hidden border-[3px] border-ink bg-paper-surface p-4 shadow-[4px_4px_0px_#141414] lg:block">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                {t(COPY.account.benefitsTitle, mode)}
              </p>
              <ul className="mt-3 space-y-2.5 text-sm font-medium text-ink">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.account.benefit1, mode)}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.account.benefit2, mode)}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.account.benefit3, mode)}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                  <span className="font-bold">{t(COPY.account.benefit4, mode)}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Auth card */}
          <div className="lg:col-span-7">
            <Card tone="paper" tape="top-left" shadow="lg" className="space-y-4 p-4 sm:space-y-5 sm:p-6">
              <div
                role="tablist"
                aria-label="Account mode"
                onKeyDown={(e) =>
                  handleTablistKeyDown(e, ['login', 'signup'] as const, tab, (next) => {
                    setAuthError(null);
                    setTab(next);
                  })
                }
                className="grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'login'}
                  onClick={() => {
                    setAuthError(null);
                    setTab('login');
                  }}
                  className={`min-h-[44px] cursor-pointer whitespace-nowrap border-[3px] border-ink px-3 text-sm font-bold transition-colors sm:min-h-[48px] ${
                    tab === 'login'
                      ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#1F4BFF]'
                      : 'bg-paper text-ink hover:bg-lime'
                  }`}
                >
                  {t(COPY.account.tabLogin, mode)}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'signup'}
                  onClick={() => {
                    setAuthError(null);
                    setTab('signup');
                  }}
                  className={`min-h-[44px] cursor-pointer whitespace-nowrap border-[3px] border-ink px-3 text-sm font-bold transition-colors sm:min-h-[48px] ${
                    tab === 'signup'
                      ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#C8F135]'
                      : 'bg-paper text-ink hover:bg-lime'
                  }`}
                >
                  {t(COPY.account.tabSignup, mode)}
                </button>
              </div>

              <div className="space-y-3 sm:space-y-3.5">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={authBusy}
                  onClick={() => void handleGoogleAuth()}
                  icon={<UserIcon className="h-5 w-5" />}
                  iconPosition="left"
                >
                  {authBusy
                    ? authBusyMode === 'redirect'
                      ? t(COPY.account.redirectingBtn, mode)
                      : t(COPY.account.signingIn, mode)
                    : tab === 'signup'
                      ? t(COPY.account.googleSignupBtn, mode)
                      : t(COPY.account.googleLoginBtn, mode)}
                </Button>

                {!insideIframe ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleGoogleRedirectAuth()}
                    className="inline-flex min-h-[40px] cursor-pointer items-center text-left text-xs font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                  >
                    {t(COPY.account.redirectSignInLink, mode)}
                  </button>
                ) : null}

                <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
                  {t(COPY.account.noPasswordNote, mode)}
                </p>

                {inAppBrowser ? (
                  <div className="border-2 border-ink bg-lime/35 p-3 text-xs font-medium leading-relaxed text-ink">
                    {t(COPY.account.inAppBrowserTip, mode)}
                  </div>
                ) : null}

                {authError ? (
                  <div
                    role="alert"
                    className="space-y-3 border-[3px] border-ink bg-tomato p-3.5 text-sm font-bold text-paper-surface shadow-[3px_3px_0px_#141414]"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <p>{authError}</p>
                    </div>
                    {showRedirectFallback ? (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleGoogleRedirectAuth()}
                        className="min-h-[44px] w-full cursor-pointer border-2 border-ink bg-lime px-4 py-2 text-sm font-bold text-ink shadow-[2px_2px_0px_#141414] hover:bg-paper-surface disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {authBusy && authBusyMode === 'redirect'
                          ? t(COPY.account.redirectingBtn, mode)
                          : t(COPY.account.redirectSignInBtn, mode)}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t-2 border-dashed border-ink/30 pt-3 text-xs text-ink-muted">
                <span>{t(COPY.consent.readLinksPrefix, mode)}</span>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (onNavigateLegal) {
                      e.preventDefault();
                      onNavigateLegal('privacy');
                    }
                  }}
                  className="font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
                >
                  {t(COPY.footer.privacyLink, mode)}
                </a>
                <a
                  href="/terms"
                  onClick={(e) => {
                    if (onNavigateLegal) {
                      e.preventDefault();
                      onNavigateLegal('terms');
                    }
                  }}
                  className="font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
                >
                  {t(COPY.footer.termsLink, mode)}
                </a>
              </div>
            </Card>
          </div>

          {/* Mobile compact benefits card below the auth card so viewport feels balanced */}
          <div className="border-[3px] border-ink bg-paper-surface p-3.5 shadow-[3px_3px_0px_#141414] lg:hidden">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {t(COPY.account.benefitsTitle, mode)}
            </p>
            <ul className="mt-2.5 grid grid-cols-1 gap-2 text-xs font-medium text-ink sm:grid-cols-2 sm:text-sm">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt" aria-hidden="true" />
                <span>{t(COPY.account.benefit1, mode)}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt" aria-hidden="true" />
                <span>{t(COPY.account.benefit2, mode)}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt" aria-hidden="true" />
                <span>{t(COPY.account.benefit3, mode)}</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" aria-hidden="true" />
                <span className="font-bold">{t(COPY.account.benefit4, mode)}</span>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-[3px] border-ink pb-5">
            <div>
              <h1 className="font-display text-3xl leading-tight text-ink sm:text-4xl">
                <HandUnderline accent="lime" thickness={6}>
                  {t(COPY.account.signedInTitle, mode)}
                </HandUnderline>
              </h1>
              <p className="mt-2 text-sm text-ink-muted sm:text-base">
                {t(COPY.account.signedInSubtitle, mode)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={onStartReview} icon={<ArrowRight className="h-4 w-4" />}>
                {t(COPY.account.goReviewBtn, mode)}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleSignOut()}
                icon={<LogOut className="h-4 w-4" />}
                iconPosition="left"
              >
                {t(COPY.account.signOutBtn, mode)}
              </Button>
            </div>
          </div>

          {profileError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 border-[3px] border-ink bg-tomato p-4 text-sm font-bold text-paper-surface shadow-[4px_4px_0px_#141414]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p>{profileError}</p>
            </div>
          ) : null}

          {loadingProfile ? (
            <Card tone="paper" shadow="md">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                {t(COPY.account.loadingAccount, mode)}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {/* Profile form */}
              <div className="space-y-6 lg:col-span-7">
                <Card tone="paper" tape="top-left" shadow="lg">
                  <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
                    <div>
                      <label htmlFor="account-email" className="block text-sm font-bold text-ink">
                        {t(COPY.account.emailLabel, mode)}
                      </label>
                      <input
                        id="account-email"
                        type="email"
                        value={profile?.email ?? authUser.email ?? ''}
                        readOnly
                        className="mt-1.5 min-h-[44px] w-full border-[3px] border-ink bg-paper-deep px-3.5 py-2 font-mono text-sm text-ink-muted"
                      />
                    </div>

                    <div>
                      <label htmlFor="account-display-name" className="block text-sm font-bold text-ink">
                        {t(COPY.account.displayNameLabel, mode)}
                      </label>
                      <input
                        id="account-display-name"
                        type="text"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={t(COPY.account.displayNamePlaceholder, mode)}
                        className="mt-1.5 min-h-[44px] w-full border-[3px] border-ink bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-cobalt"
                      />
                    </div>

                    <div>
                      <label htmlFor="account-target-role" className="block text-sm font-bold text-ink">
                        {t(COPY.account.targetRoleLabel, mode)}
                      </label>
                      <input
                        id="account-target-role"
                        type="text"
                        maxLength={80}
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        placeholder={t(COPY.account.targetRolePlaceholder, mode)}
                        className="mt-1.5 min-h-[44px] w-full border-[3px] border-ink bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-cobalt"
                      />
                    </div>

                    <div>
                      <label htmlFor="account-experience" className="block text-sm font-bold text-ink">
                        {t(COPY.account.experienceLabel, mode)}
                      </label>
                      <select
                        id="account-experience"
                        value={experienceLevel}
                        onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                        className="mt-1.5 min-h-[44px] w-full border-[3px] border-ink bg-paper px-3 py-2 text-sm font-medium text-ink focus:outline-3 focus:outline-offset-2 focus:outline-cobalt"
                      >
                        {EXPERIENCE_OPTIONS.map((opt) => (
                          <option key={opt.value || 'empty'} value={opt.value}>
                            {t(COPY.account[opt.labelKey], mode)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <fieldset>
                      <legend className="text-sm font-bold text-ink">
                        {t(COPY.account.voicePrefLabel, mode)}
                      </legend>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {(['genz', 'plain'] as const).map((choice) => {
                          const selected = voiceMode === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setVoiceMode(choice)}
                              className={`min-h-[44px] cursor-pointer border-2 border-ink px-3 py-2 text-sm font-bold transition-colors ${
                                selected
                                  ? 'bg-cobalt text-paper-surface shadow-[2px_2px_0px_#141414]'
                                  : 'bg-paper text-ink hover:bg-lime'
                              }`}
                            >
                              {choice === 'genz'
                                ? t(COPY.account.voiceGenz, mode)
                                : t(COPY.account.voicePlain, mode)}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={saving}
                      icon={<Save className="h-4 w-4" />}
                      iconPosition="left"
                    >
                      {saving ? t(COPY.account.savingBtn, mode) : t(COPY.account.saveBtn, mode)}
                    </Button>
                  </form>
                </Card>

                {/* Danger zone */}
                <Card tone="paper" shadow="md" className="space-y-3 border-tomato">
                  <h2 className="font-display text-lg text-ink">
                    {t(COPY.account.dangerTitle, mode)}
                  </h2>
                  <p className="text-sm text-ink-muted">{t(COPY.account.dangerBody, mode)}</p>
                  <Button
                    variant="secondary"
                    onClick={() => setConfirmDeleteOpen(true)}
                    icon={<Trash2 className="h-4 w-4 text-tomato" />}
                    iconPosition="left"
                  >
                    {t(COPY.account.deleteBtn, mode)}
                  </Button>
                </Card>
              </div>

              {/* Stats & Score History */}
              <div className="space-y-6 lg:col-span-5">
                <Card tone="lime" shadow="md">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="font-mono text-xs font-bold uppercase text-ink/80">
                        {t(COPY.account.statsXp, mode)}
                      </p>
                      <p className="mt-1 font-display text-2xl tabular-nums text-ink">
                        {profile?.xp ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-xs font-bold uppercase text-ink/80">
                        {t(COPY.account.statsStreak, mode)}
                      </p>
                      <p className="mt-1 font-display text-2xl tabular-nums text-ink">
                        {profile?.streakCount ?? 0}d
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-xs font-bold uppercase text-ink/80">
                        {t(COPY.account.statsBest, mode)}
                      </p>
                      <p className="mt-1 font-display text-2xl tabular-nums text-ink">
                        {profile?.bestScore !== null && profile?.bestScore !== undefined
                          ? `${profile.bestScore}/100`
                          : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-xs font-bold uppercase text-ink/80">
                        {t(COPY.account.statsLast, mode)}
                      </p>
                      <p className="mt-1 font-display text-2xl tabular-nums text-ink">
                        {profile?.lastScore !== null && profile?.lastScore !== undefined
                          ? `${profile.lastScore}/100`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card tone="paper" shadow="md" className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl text-ink">
                      {t(COPY.account.historyTitle, mode)}
                    </h2>
                    <Badge tone="paper">{history.length}</Badge>
                  </div>

                  {history.length === 0 ? (
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {t(COPY.account.historyEmpty, mode)}
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {history.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 border-2 border-ink bg-paper-surface px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{item.targetRole}</p>
                            <p className="font-mono text-[11px] text-ink-muted">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="shrink-0 font-display text-xl tabular-nums text-ink">
                            {item.score}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Accessible delete confirmation dialog */}
      {confirmDeleteOpen ? (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          aria-describedby="delete-account-desc"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
        >
          <Card tone="paper" shadow="lg" className="w-full max-w-md space-y-4">
            <h2 id="delete-account-title" className="font-display text-2xl text-ink">
              {t(COPY.account.deleteConfirmTitle, mode)}
            </h2>
            <p id="delete-account-desc" className="text-sm leading-relaxed text-ink">
              {t(COPY.account.deleteConfirmBody, mode)}
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                ref={cancelDeleteRef}
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] cursor-pointer border-2 border-ink bg-paper px-4 py-2 text-sm font-bold text-ink hover:bg-paper-deep"
              >
                {t(COPY.account.cancelBtn, mode)}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteAccount()}
                className="min-h-[44px] cursor-pointer border-2 border-ink bg-tomato px-4 py-2 text-sm font-bold text-paper-surface shadow-[2px_2px_0px_#141414] hover:opacity-95"
              >
                {deleting ? t(COPY.account.deletingBtn, mode) : t(COPY.account.confirmDeleteBtn, mode)}
              </button>
            </div>
          </Card>
        </div>
      ) : null}
    </main>
  );
}
