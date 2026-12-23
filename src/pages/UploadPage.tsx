import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { HandUnderline } from '../components/ui/HandUnderline';
import { Sticker } from '../components/ui/Sticker';
import { ProgressBar } from '../components/ui/ProgressBar';
import {
  AnalysisView,
  type AnalysisResponse,
  type PreviousScoreSnapshot,
} from '../components/AnalysisView';
import { InterviewView } from '../components/InterviewView';
import { RewardsPanel } from '../components/RewardsPanel';
import { SkillsToLevelUp } from '../components/SkillsToLevelUp';
import type { User } from 'firebase/auth';
import {
  clearRewardsState,
  computeCurrentStreak,
  loadRewardsState,
  recordFixChecked,
  recordQuizFinished,
  recordResumeScored,
  saveRewardsState,
  type RewardsState,
} from '../lib/rewards';
import { saveMyProfile, saveScoreSnapshot } from '../lib/accountApi';
import { REACTION_MAP, reactionForScoreBand, type ReactionSpec } from '../lib/reactions';
import { playReactionSound } from '../lib/sound';
import { isAbortError } from '../lib/fetchWithTimeout';
import { authFetchWithTimeout } from '../lib/firebase';
import { handleTablistKeyDown } from '../lib/keyboardNav';
import type { ToastTone } from '../components/ui/Toast';

const MAX_FILE_BYTES = 4 * 1024 * 1024;

const ROLE_CHIPS = [
  'Product Analyst',
  'Software Engineer',
  'Data Analyst',
  'Designer',
  'Marketing',
  'Operations',
  'Sales',
  'Finance',
];

type InputTab = 'file' | 'paste';
type UploadErrorCode = keyof typeof COPY.upload.errors;

export interface ParsedResumeData {
  source: 'pdf' | 'docx' | 'paste';
  sanitizedText: string;
  wordCount: number;
  charCount: number;
  redactions: {
    emails: number;
    phones: number;
    addresses: number;
    links: number;
  };
  containsInstructionLikeText: boolean;
}

const SAMPLE_RESUME = `Jordan Lee
jordan.lee@example.com | +1 (555) 234-5678
123 Market Street, Apt 4B, Austin, TX 78701
https://linkedin.com/in/jordan-lee-demo | https://github.com/jordan-demo

Summary
Product Analyst with 2 years of experience working on reporting and dashboards.

Experience
Junior Data Analyst, Northstar Goods (2023-2025)
- Worked on dashboards and helped the team make better decisions.
- Pulled weekly sales reports in SQL and Google Sheets.
- Helped stakeholders understand churn trends.

Skills
SQL, Excel, Tableau, Python, A/B Testing`;

interface UploadPageProps {
  mode: VoiceMode;
  soundEnabled: boolean;
  authUser?: User | null;
  onBack: () => void;
  onNavigateLegal?: (kind: 'privacy' | 'terms') => void;
  onToast: (message: string, tone: ToastTone) => void;
}

function isKnownErrorCode(code: unknown): code is UploadErrorCode {
  return typeof code === 'string' && code in COPY.upload.errors;
}

async function readJsonSafely<T>(response: Response): Promise<T | null> {
  try {
    const raw = await response.text();
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function formatRedactionCount(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : singular === 'address' ? 'es' : 's'}`;
}

export function UploadPage({
  mode,
  soundEnabled,
  authUser,
  onBack,
  onNavigateLegal,
  onToast,
}: UploadPageProps) {
  const [tab, setTab] = useState<InputTab>('file');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<UploadErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedResumeData | null>(null);
  const [fileLabel, setFileLabel] = useState<string>('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState(false);

  // Role picker + analyze state (in-memory only)
  const [selectedChip, setSelectedChip] = useState<string>('Product Analyst');
  const [customRole, setCustomRole] = useState<string>('');
  const [roleError, setRoleError] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [previousScore, setPreviousScore] = useState<PreviousScoreSnapshot | null>(null);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [rewards, setRewards] = useState<RewardsState>(() => loadRewardsState());
  const [activeReaction, setActiveReaction] = useState<ReactionSpec | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);
  const consentBoxRef = useRef<HTMLDivElement | null>(null);

  const clearUploadError = () => {
    setErrorCode(null);
    setErrorMessage(null);
  };

  const requireConsent = (): boolean => {
    if (consentAccepted) {
      setConsentError(false);
      return true;
    }
    setConsentError(true);
    consentBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    consentRef.current?.focus({ preventScroll: true });
    onToast(t(COPY.consent.errorMissing, mode), 'tomato');
    return false;
  };

  useEffect(() => {
    if (!analyzing) {
      setLoadingStage(0);
      return;
    }
    const t1 = window.setTimeout(() => setLoadingStage(1), 1600);
    const t2 = window.setTimeout(() => setLoadingStage(2), 3800);
    const t3 = window.setTimeout(() => setLoadingStage(3), 10000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [analyzing]);

  const effectiveRole = (customRole.trim() || selectedChip).trim();

  const triggerReaction = (spec: ReactionSpec) => {
    setActiveReaction(spec);
    playReactionSound(spec.sound, soundEnabled);
  };

  const handleCheckFix = (fixId: string) => {
    const result = recordFixChecked(rewards, fixId);
    saveRewardsState(result.nextState);
    setRewards(result.nextState);
    if (result.unlockedBadges.includes('three_day_streak')) {
      triggerReaction(REACTION_MAP.three_day_streak);
      const badgeTitle = t(COPY.rewards.badges.three_day_streak.title, mode);
      onToast(`${t(COPY.rewards.toasts.badgeUnlocked, mode)} ${badgeTitle} (+${result.xpGained} XP)`, 'lime');
    } else if (result.unlockedBadges.includes('fixed_three')) {
      triggerReaction(REACTION_MAP.fixed_three);
      const badgeTitle = t(COPY.rewards.badges.fixed_three.title, mode);
      onToast(`${t(COPY.rewards.toasts.badgeUnlocked, mode)} ${badgeTitle} (+${result.xpGained} XP)`, 'lime');
    } else if (result.reason === 'fix_checked') {
      triggerReaction(REACTION_MAP.fix_done);
    }
  };

  const handleQuizFinished = (mcqCorrect: number, mcqTotal: number) => {
    const result = recordQuizFinished(rewards, mcqCorrect, mcqTotal);
    saveRewardsState(result.nextState);
    setRewards(result.nextState);
    if (result.unlockedBadges.includes('three_day_streak')) {
      triggerReaction(REACTION_MAP.three_day_streak);
      const badgeTitle = t(COPY.rewards.badges.three_day_streak.title, mode);
      onToast(`${t(COPY.rewards.toasts.badgeUnlocked, mode)} ${badgeTitle} (+${result.xpGained} XP)`, 'lime');
    } else if (result.unlockedBadges.length > 0) {
      triggerReaction(REACTION_MAP.quiz_finished);
      const badgeTitle = t(COPY.rewards.badges[result.unlockedBadges[0]].title, mode);
      onToast(`${t(COPY.rewards.toasts.badgeUnlocked, mode)} ${badgeTitle} (+${result.xpGained} XP)`, 'lime');
    } else {
      triggerReaction(REACTION_MAP.quiz_finished);
      if (result.xpGained > 0) {
        onToast(`+${result.xpGained} XP`, 'lime');
      }
    }
  };

  const handleResetRewards = () => {
    const fresh = clearRewardsState();
    setRewards(fresh);
    setActiveReaction(null);
    setPreviousScore(null);
    setAnalysis(null);
    setInterviewOpen(false);
    setParsed(null);
    setFileLabel('');
    setPastedText('');
    clearUploadError();
    setPendingFile(null);
    setAnalyzeError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onToast(t(COPY.rewards.toasts.resetDone, mode), 'cobalt');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const resetForReplace = () => {
    setParsed(null);
    clearUploadError();
    setPendingFile(null);
    setFileLabel('');
    setAnalyzeError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleReuploadAndCompare = () => {
    if (analysis) {
      setPreviousScore({
        score: analysis.score,
        bandId: analysis.band.id,
        targetRole: analysis.targetRole,
      });
      setSelectedChip(
        ROLE_CHIPS.includes(analysis.targetRole) ? analysis.targetRole : '',
      );
      setCustomRole(
        ROLE_CHIPS.includes(analysis.targetRole) ? '' : analysis.targetRole,
      );
    }
    setAnalysis(null);
    setInterviewOpen(false);
    setParsed(null);
    clearUploadError();
    setPendingFile(null);
    setAnalyzeError(null);
    setFileLabel('');
    setPastedText('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const uploadFile = async (file: File, options?: { skipConsentCheck?: boolean }) => {
    if (!options?.skipConsentCheck && !requireConsent()) {
      setPendingFile(file);
      return;
    }
    setPendingFile(null);
    clearUploadError();

    if (file.size === 0) {
      setErrorCode('EMPTY_FILE');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrorCode('FILE_TOO_LARGE');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await authFetchWithTimeout(
        '/api/resume/parse',
        {
          method: 'POST',
          body: formData,
        },
        30_000,
      );

      const payload = await readJsonSafely<
        Partial<ParsedResumeData> & {
          code?: string;
          message?: string;
        }
      >(response);

      if (!response.ok) {
        if (response.status === 429) {
          const msg = payload?.message ?? t(COPY.clientErrors.rateLimited, mode);
          onToast(msg, 'tomato');
          setErrorCode('RATE_LIMITED');
          setErrorMessage(msg);
          return;
        }
        if (response.status === 413) {
          setErrorCode('FILE_TOO_LARGE');
          setErrorMessage(payload?.message ?? null);
          return;
        }
        if (
          response.status === 404 ||
          response.status >= 502 ||
          (response.status >= 500 && !payload?.code)
        ) {
          try {
            const { ClientResumeParseError, parseResumeFileClient } = await import(
              '../lib/clientResumeParser'
            );
            try {
              const localParsed = await parseResumeFileClient(file);
              setFileLabel(file.name);
              setParsed(localParsed);
              setAnalyzeError(null);
              onToast(t(COPY.upload.successTitle, mode), 'lime');
              return;
            } catch (localErr) {
              if (localErr instanceof ClientResumeParseError) {
                setErrorCode(localErr.code);
                setErrorMessage(localErr.message);
                return;
              }
            }
          } catch {
            // Fall through to standard unavailable error if lazy chunk fails to load.
          }
          setErrorCode('SERVICE_UNAVAILABLE');
          setErrorMessage(
            payload?.message ??
              `${t(COPY.upload.errors.SERVICE_UNAVAILABLE, mode)} (HTTP ${response.status})`,
          );
          return;
        }
        setErrorCode(isKnownErrorCode(payload?.code) ? payload.code : 'PARSE_FAILED');
        setErrorMessage(payload?.message ?? null);
        return;
      }

      if (!payload || typeof payload.sanitizedText !== 'string') {
        setErrorCode('SERVICE_UNAVAILABLE');
        return;
      }

      setFileLabel(file.name);
      setParsed(payload as ParsedResumeData);
      setAnalyzeError(null);
      onToast(t(COPY.upload.successTitle, mode), 'lime');
    } catch (err) {
      if (isAbortError(err)) {
        onToast(t(COPY.clientErrors.timeout, mode), 'tomato');
        setErrorMessage(t(COPY.clientErrors.timeout, mode));
      }
      setErrorCode('NETWORK_ERROR');
    } finally {
      setLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const submitPaste = async (textOverride?: string) => {
    if (!requireConsent()) return;
    const content = (textOverride ?? pastedText).trim();
    clearUploadError();

    if (content.length < 30) {
      setErrorCode('TEXT_TOO_SHORT');
      return;
    }

    setLoading(true);
    try {
      const response = await authFetchWithTimeout(
        '/api/resume/parse',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: content }),
        },
        30_000,
      );

      const payload = await readJsonSafely<
        Partial<ParsedResumeData> & {
          code?: string;
          message?: string;
        }
      >(response);

      if (!response.ok) {
        if (response.status === 429) {
          const msg = payload?.message ?? t(COPY.clientErrors.rateLimited, mode);
          onToast(msg, 'tomato');
          setErrorCode('RATE_LIMITED');
          setErrorMessage(msg);
          return;
        }
        if (response.status === 413) {
          setErrorCode('TEXT_TOO_LONG');
          setErrorMessage(payload?.message ?? null);
          return;
        }
        if (
          response.status === 404 ||
          response.status >= 502 ||
          (response.status >= 500 && !payload?.code)
        ) {
          try {
            const { ClientResumeParseError, parsePastedResumeClient } = await import(
              '../lib/clientResumeParser'
            );
            try {
              const localParsed = parsePastedResumeClient(content);
              setFileLabel(t(COPY.upload.sourcePaste, mode));
              setParsed(localParsed);
              setAnalyzeError(null);
              onToast(t(COPY.upload.successTitle, mode), 'lime');
              return;
            } catch (localErr) {
              if (localErr instanceof ClientResumeParseError) {
                setErrorCode(localErr.code);
                setErrorMessage(localErr.message);
                return;
              }
            }
          } catch {
            // Fall through to standard unavailable error if lazy chunk fails to load.
          }
          setErrorCode('SERVICE_UNAVAILABLE');
          setErrorMessage(
            payload?.message ??
              `${t(COPY.upload.errors.SERVICE_UNAVAILABLE, mode)} (HTTP ${response.status})`,
          );
          return;
        }
        setErrorCode(isKnownErrorCode(payload?.code) ? payload.code : 'PARSE_FAILED');
        setErrorMessage(payload?.message ?? null);
        return;
      }

      if (!payload || typeof payload.sanitizedText !== 'string') {
        setErrorCode('SERVICE_UNAVAILABLE');
        return;
      }

      setFileLabel(t(COPY.upload.sourcePaste, mode));
      setParsed(payload as ParsedResumeData);
      setAnalyzeError(null);
      onToast(t(COPY.upload.successTitle, mode), 'lime');
    } catch (err) {
      if (isAbortError(err)) {
        onToast(t(COPY.clientErrors.timeout, mode), 'tomato');
        setErrorMessage(t(COPY.clientErrors.timeout, mode));
      }
      setErrorCode('NETWORK_ERROR');
    } finally {
      setLoading(false);
    }
  };

  const runAnalysis = async () => {
    if (!parsed) return;
    if (!requireConsent()) return;
    if (!effectiveRole || effectiveRole.length < 2) {
      setRoleError(true);
      return;
    }

    setRoleError(false);
    setAnalyzeError(null);
    setAnalyzing(true);

    try {
      const response = await authFetchWithTimeout(
        '/api/analyze',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resumeText: parsed.sanitizedText,
            targetRole: effectiveRole,
          }),
        },
        45_000,
      );

      const payload = await readJsonSafely<
        Partial<AnalysisResponse> & {
          code?: string;
          message?: string;
        }
      >(response);

      if (!response.ok) {
        const fallback =
          payload?.code === 'DAILY_CAP_REACHED'
            ? t(COPY.clientErrors.dailyCap, mode)
            : response.status === 429
              ? t(COPY.clientErrors.rateLimited, mode)
              : response.status === 404 && !payload?.message
                ? t(COPY.clientErrors.backendMissing, mode)
                : t(COPY.analyze.errorGeneric, mode);
        setAnalyzeError(payload?.message ?? fallback);
        return;
      }

      if (!payload || typeof payload.score !== 'number') {
        setAnalyzeError(t(COPY.analyze.errorGeneric, mode));
        return;
      }

      const payloadData = payload as AnalysisResponse;
      setAnalysis(payloadData);
      const rewardRes = recordResumeScored(rewards, payloadData.score);
      saveRewardsState(rewardRes.nextState);
      setRewards(rewardRes.nextState);
      if (authUser) {
        // Save strictly non-PII score summary & XP/streak only — never resume text.
        void saveScoreSnapshot({
          targetRole: payloadData.targetRole,
          score: payloadData.score,
          bandId: payloadData.band.id,
        }).catch(() => {});
        void saveMyProfile({
          xp: rewardRes.nextState.xp,
          streakCount: computeCurrentStreak(rewardRes.nextState.activeDates),
        }).catch(() => {});
      }
      if (rewardRes.unlockedBadges.includes('three_day_streak')) {
        triggerReaction(REACTION_MAP.three_day_streak);
      } else if (rewardRes.unlockedBadges.includes('score_up_10')) {
        triggerReaction(REACTION_MAP.score_up_10);
      } else if (rewardRes.reason === 'first_upload') {
        triggerReaction(REACTION_MAP.first_upload);
      } else {
        triggerReaction(reactionForScoreBand(payloadData.band.id));
      }
      if (rewardRes.reason === 'first_upload') {
        onToast(t(COPY.rewards.toasts.firstUpload, mode), 'lime');
      } else if (rewardRes.reason === 'score_improved') {
        onToast(
          `${t(COPY.rewards.toasts.scoreImproved, mode)} (+${rewardRes.xpGained} XP)`,
          'lime',
        );
      } else if (rewardRes.reason === 'repeated_no_xp') {
        onToast(t(COPY.rewards.toasts.noXpRepeat, mode), 'cobalt');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      setAnalyzeError(
        isAbortError(err) ? t(COPY.clientErrors.timeout, mode) : t(COPY.analyze.errorGeneric, mode),
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handleSwitchToPaste = () => {
    clearUploadError();
    setTab('paste');
  };

  const handleTrySample = () => {
    if (!requireConsent()) return;
    setTab('paste');
    setPastedText(SAMPLE_RESUME);
    void submitPaste(SAMPLE_RESUME);
  };

  const redactionItems = parsed
    ? [
        parsed.redactions.emails > 0
          ? formatRedactionCount(parsed.redactions.emails, t(COPY.upload.labelEmails, mode))
          : null,
        parsed.redactions.phones > 0
          ? formatRedactionCount(parsed.redactions.phones, t(COPY.upload.labelPhones, mode))
          : null,
        parsed.redactions.addresses > 0
          ? formatRedactionCount(parsed.redactions.addresses, t(COPY.upload.labelAddresses, mode))
          : null,
        parsed.redactions.links > 0
          ? formatRedactionCount(parsed.redactions.links, t(COPY.upload.labelLinks, mode))
          : null,
      ].filter((item): item is string => item !== null)
    : [];

  const progressValue = analysis ? 100 : parsed ? 66 : 33;
  const stepText = analysis
    ? t(COPY.analyze.resultsStepLabel, mode)
    : parsed
      ? t(COPY.analyze.stepRoleLabel, mode)
      : t(COPY.upload.stepLabel, mode);

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10">
      {!interviewOpen ? (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t(COPY.upload.backHome, mode)}</span>
            </button>

            <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
              {stepText}
            </span>
          </div>

          <ProgressBar
            value={progressValue}
            max={100}
            tone={analysis ? 'lime' : parsed ? 'cobalt' : 'cobalt'}
            height="sm"
          />
        </>
      ) : null}

      {/* Previous score banner when re-uploading for comparison */}
      {!analysis && previousScore ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-[3px] border-ink bg-lime px-4 py-3 shadow-[4px_4px_0px_#141414]">
          <p className="text-sm font-bold text-ink">
            {t(COPY.analyze.previousBannerTitle, mode)} · {previousScore.targetRole}
          </p>
          <span className="font-display text-xl tabular-nums text-ink">
            {previousScore.score}/100
          </span>
        </div>
      ) : null}

      {/* Full Results View or Interview Practice Mode */}
      {analysis && interviewOpen && parsed ? (
        <div className="mt-8">
          <InterviewView
            mode={mode}
            resumeText={parsed.sanitizedText}
            targetRole={analysis.targetRole}
            detectedSkills={analysis.detectedSkills}
            onBack={() => {
              setInterviewOpen(false);
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onQuizFinished={handleQuizFinished}
            onToast={onToast}
          />
        </div>
      ) : analysis ? (
        <div className="mt-8">
          <AnalysisView
            mode={mode}
            result={analysis}
            previous={previousScore}
            rewards={rewards}
            activeReaction={activeReaction}
            onCheckFix={handleCheckFix}
            onResetRewards={handleResetRewards}
            onReupload={handleReuploadAndCompare}
            onStartInterview={() => {
              setInterviewOpen(true);
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onToast={onToast}
          />
        </div>
      ) : analyzing ? (
        /* Honest Stage-by-Stage Loading Card */
        <div className="mx-auto mt-10 max-w-xl">
          <Card tone="paper" tape="top-center" shadow="lg" className="space-y-6">
            <div>
              <h1 className="font-display text-3xl leading-tight text-ink">
                <HandUnderline accent="cobalt" thickness={6}>
                  {t(COPY.analyze.loadingTitle, mode)}
                </HandUnderline>
              </h1>
              <p className="mt-2 font-mono text-xs text-ink-muted">
                {effectiveRole}
              </p>
            </div>

            <ProgressBar
              value={loadingStage === 0 ? 28 : loadingStage === 1 ? 62 : 86}
              max={100}
              tone="cobalt"
              height="md"
            />

            <ul className="space-y-3">
              {[
                t(COPY.analyze.loadingStage1, mode),
                t(COPY.analyze.loadingStage2, mode),
                t(COPY.analyze.loadingStage3, mode),
              ].map((stage, idx) => {
                const done = loadingStage > idx;
                const active = loadingStage === idx;
                return (
                  <li
                    key={stage}
                    className={`flex min-h-[40px] items-center gap-3 border-2 border-ink px-3.5 py-2 text-sm font-bold ${
                      done
                        ? 'bg-lime text-ink'
                        : active
                          ? 'bg-paper-surface text-ink shadow-[2px_2px_0px_#141414]'
                          : 'bg-paper text-ink-muted opacity-70'
                    }`}
                  >
                    <Check
                      className={`h-4 w-4 shrink-0 ${done ? 'opacity-100' : 'opacity-30'}`}
                      aria-hidden="true"
                    />
                    <span>{stage}</span>
                  </li>
                );
              })}
            </ul>

            {loadingStage >= 3 ? (
              <p className="text-sm font-medium text-ink-muted">
                {t(COPY.analyze.loadingReassure, mode)}
              </p>
            ) : null}
          </Card>
        </div>
      ) : (
        /* Upload / Paste + Role Picker Grid */
        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left editorial header */}
          <div className="lg:col-span-5">
            <h1 className="text-balance font-display text-3xl leading-[1.0] text-ink sm:text-4xl lg:text-[2.65rem]">
              {mode === 'genz' ? (
                <>
                  Bring your resume.{' '}
                  <HandUnderline accent="tomato" thickness={6}>
                    No contact info.
                  </HandUnderline>
                </>
              ) : (
                <HandUnderline accent="cobalt" thickness={6}>
                  {t(COPY.upload.title, mode)}
                </HandUnderline>
              )}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-ink">
              {t(COPY.upload.subtitle, mode)}
            </p>

            <div className="mt-6 flex items-start gap-2.5 border-2 border-ink bg-paper-surface p-3.5 text-sm text-ink-muted shadow-[3px_3px_0px_#141414]">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cobalt" aria-hidden="true" />
              <p className="leading-snug">{t(COPY.upload.privacyStrip, mode)}</p>
            </div>

            <div className="mt-6 hidden lg:block">
              <Sticker id="zeroStored" tilt={-4} scale={0.92} />
            </div>
          </div>

          {/* Right card */}
          <div className="lg:col-span-7">
            {parsed ? (
              <Card tone="paper" tape="top-center" shadow="lg" className="space-y-5">
                <div className="flex items-start justify-between gap-3 border-b-2 border-ink pb-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-ink" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-2xl leading-tight text-ink">
                        {t(COPY.upload.successTitle, mode)}
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        {t(COPY.upload.successSubtitle, mode)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-ink">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="max-w-[200px] truncate">{fileLabel}</span>
                  </span>
                  {parsed.source !== 'paste' ? (
                    <>
                      <span aria-hidden="true" className="text-ink-muted">·</span>
                      <span className="font-mono text-xs uppercase text-ink-muted">
                        {parsed.source === 'pdf'
                          ? t(COPY.upload.sourcePdf, mode)
                          : t(COPY.upload.sourceDocx, mode)}
                      </span>
                    </>
                  ) : null}
                  <span aria-hidden="true" className="text-ink-muted">·</span>
                  <span className="font-mono text-xs tabular-nums text-ink">
                    {parsed.wordCount} {t(COPY.upload.wordsLabel, mode)}
                  </span>
                </div>

                {/* Transparent PII redaction summary */}
                <div className="border-2 border-ink bg-lime p-4 shadow-[3px_3px_0px_#141414]">
                  <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                    {t(COPY.upload.redactionsTitle, mode)}
                  </p>
                  {redactionItems.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {redactionItems.map((item) => (
                        <Badge key={item} tone="paper">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-sm font-medium text-ink">
                      {t(COPY.upload.redactionNone, mode)}
                    </p>
                  )}
                </div>

                {parsed.containsInstructionLikeText ? (
                  <div
                    role="note"
                    className="flex items-start gap-2.5 border-2 border-ink bg-paper-deep p-3.5 text-sm font-medium text-ink"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-tomato" aria-hidden="true" />
                    <p>{t(COPY.upload.instructionFlag, mode)}</p>
                  </div>
                ) : null}

                {/* Target Role Picker */}
                <div className="space-y-3 border-t-2 border-dashed border-ink/35 pt-4">
                  <p className="text-sm font-bold text-ink">
                    {t(COPY.analyze.roleLabel, mode)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ROLE_CHIPS.map((role) => {
                      const active = !customRole.trim() && selectedChip === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedChip(role);
                            setCustomRole('');
                            setRoleError(false);
                          }}
                          className={`min-h-[44px] cursor-pointer whitespace-nowrap border-2 border-ink px-3 py-2 text-xs font-bold transition-colors sm:text-sm ${
                            active
                              ? 'bg-cobalt text-paper-surface shadow-[2px_2px_0px_#141414]'
                              : 'bg-paper text-ink hover:bg-lime'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={customRole}
                    maxLength={80}
                    onChange={(e) => {
                      setCustomRole(e.target.value);
                      if (e.target.value.trim()) setRoleError(false);
                    }}
                    placeholder={t(COPY.analyze.customRolePlaceholder, mode)}
                    aria-label={t(COPY.analyze.customRolePlaceholder, mode)}
                    className="min-h-[44px] w-full border-[3px] border-ink bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-cobalt"
                  />
                  {roleError ? (
                    <p role="alert" className="text-sm font-bold text-tomato">
                      {t(COPY.analyze.roleRequired, mode)}
                    </p>
                  ) : null}
                </div>

                {analyzeError ? (
                  <div
                    role="alert"
                    className="border-[3px] border-ink bg-tomato p-4 text-paper-surface shadow-[4px_4px_0px_#141414]"
                  >
                    <p className="text-sm font-bold leading-snug">{analyzeError}</p>
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border-2 border-ink bg-lime px-4 py-2 text-xs font-bold text-ink shadow-[2px_2px_0px_#141414]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>{t(COPY.analyze.retryBtn, mode)}</span>
                    </button>
                  </div>
                ) : null}

                <details className="border-2 border-ink bg-paper p-3.5">
                  <summary className="min-h-[44px] cursor-pointer py-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt">
                    {t(COPY.upload.previewToggle, mode)}
                  </summary>
                  <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ink">
                    {parsed.sanitizedText}
                  </pre>
                </details>

                <div className="flex flex-col gap-3 border-t-2 border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    variant="secondary"
                    onClick={resetForReplace}
                    icon={<RotateCcw className="h-4 w-4" />}
                    iconPosition="left"
                  >
                    {t(COPY.upload.replaceBtn, mode)}
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => void runAnalysis()}
                    icon={<ArrowRight className="h-5 w-5" />}
                  >
                    {t(COPY.analyze.scoreCta, mode)}
                  </Button>
                </div>
              </Card>
            ) : (
              <Card tone="paper" tape="top-left" shadow="lg" className="space-y-5">
                {/* Required 18+ & Gemini consent check */}
                <div
                  ref={consentBoxRef}
                  className={`border-2 p-3.5 ${
                    consentError
                      ? 'border-tomato bg-tomato/10'
                      : consentAccepted
                        ? 'border-ink bg-lime/55'
                        : 'border-ink bg-paper-deep'
                  }`}
                >
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                    <input
                      ref={consentRef}
                      id="age-consent-checkbox"
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setConsentAccepted(checked);
                        if (checked) {
                          setConsentError(false);
                          if (pendingFile) {
                            const queued = pendingFile;
                            setPendingFile(null);
                            void uploadFile(queued, { skipConsentCheck: true });
                          }
                        }
                      }}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-cobalt"
                    />
                    <span className="text-sm font-bold leading-snug text-ink">
                      {t(COPY.consent.checkboxLabel, mode)}
                    </span>
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-8 text-xs text-ink-muted">
                    <span>{t(COPY.consent.readLinksPrefix, mode)}</span>
                    <a
                      href="/privacy"
                      onClick={(e) => {
                        if (onNavigateLegal) {
                          e.preventDefault();
                          onNavigateLegal('privacy');
                        }
                      }}
                      className="font-bold text-ink underline decoration-2 underline-offset-2 hover:text-cobalt"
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
                      className="font-bold text-ink underline decoration-2 underline-offset-2 hover:text-cobalt"
                    >
                      {t(COPY.footer.termsLink, mode)}
                    </a>
                  </div>
                  {consentError ? (
                    <p role="alert" className="mt-2 pl-8 text-xs font-bold text-tomato">
                      {t(COPY.consent.errorMissing, mode)}
                    </p>
                  ) : null}
                </div>

                {/* Co-equal segmented tabs: Upload file | Paste text */}
                <div
                  role="tablist"
                  aria-label="Resume input method"
                  onKeyDown={(e) =>
                    handleTablistKeyDown(e, ['file', 'paste'] as const, tab, (next) => {
                      clearUploadError();
                      setTab(next);
                    })
                  }
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'file'}
                    onClick={() => {
                      clearUploadError();
                      setTab('file');
                    }}
                    className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap border-[3px] border-ink px-3 text-sm font-bold transition-colors ${
                      tab === 'file'
                        ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#CC2C1E]'
                        : 'bg-paper text-ink hover:bg-lime'
                    }`}
                  >
                    <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(COPY.upload.tabFile, mode)}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'paste'}
                    onClick={() => {
                      clearUploadError();
                      setTab('paste');
                    }}
                    className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap border-[3px] border-ink px-3 text-sm font-bold transition-colors ${
                      tab === 'paste'
                        ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#1F4BFF]'
                        : 'bg-paper text-ink hover:bg-lime'
                    }`}
                  >
                    <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(COPY.upload.tabPaste, mode)}</span>
                  </button>
                </div>

                {tab === 'file' ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`flex min-h-[200px] flex-col items-center justify-center border-[3px] border-dashed border-ink p-6 text-center transition-colors ${
                      isDragging ? 'bg-lime' : 'bg-paper'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      id="resume-file-input"
                      type="file"
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleFileChange}
                      disabled={loading}
                      className="sr-only"
                    />

                    <Upload className="h-8 w-8 text-ink" aria-hidden="true" />
                    <p className="mt-3 font-display text-xl leading-tight text-ink">
                      {loading ? t(COPY.upload.readingFile, mode) : t(COPY.upload.dropHeadline, mode)}
                    </p>
                    <p className="mt-1.5 font-mono text-xs text-ink-muted">
                      {t(COPY.upload.dropHint, mode)}
                    </p>

                    <Button
                      variant="primary"
                      size="lg"
                      disabled={loading}
                      onClick={() => {
                        if (!requireConsent()) return;
                        fileInputRef.current?.click();
                      }}
                      className="mt-5"
                    >
                      {loading ? t(COPY.upload.readingFile, mode) : t(COPY.upload.dropAction, mode)}
                    </Button>
                    {!consentAccepted ? (
                      <p className="mt-3 text-xs font-bold text-ink-muted">
                        {pendingFile
                          ? `${pendingFile.name} — ${t(COPY.upload.pendingFileQueued, mode)}`
                          : t(COPY.upload.consentReminderInline, mode)}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="resume-paste-input" className="text-sm font-bold text-ink">
                        {t(COPY.upload.pasteLabel, mode)}
                      </label>
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        {pastedText.length} {t(COPY.upload.charCountSuffix, mode)}
                      </span>
                    </div>

                    <textarea
                      id="resume-paste-input"
                      value={pastedText}
                      onChange={(e) => {
                        clearUploadError();
                        setPastedText(e.target.value);
                      }}
                      disabled={loading}
                      rows={8}
                      placeholder={t(COPY.upload.pastePlaceholder, mode)}
                      className="w-full resize-y border-[3px] border-ink bg-paper p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-cobalt"
                    />

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        variant="primary"
                        size="lg"
                        disabled={loading}
                        onClick={() => void submitPaste()}
                        className="flex-1 sm:flex-none"
                      >
                        {loading ? t(COPY.upload.readingPaste, mode) : t(COPY.upload.pasteSubmit, mode)}
                      </Button>
                      {pastedText.length > 0 ? (
                        <Button
                          variant="secondary"
                          disabled={loading}
                          onClick={() => {
                            setPastedText('');
                            clearUploadError();
                          }}
                        >
                          {t(COPY.upload.clearText, mode)}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )}

                {errorCode ? (
                  <div
                    role="alert"
                    className="border-[3px] border-ink bg-tomato p-4 text-paper-surface shadow-[4px_4px_0px_#141414]"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <div className="space-y-3">
                        <p className="text-sm font-bold leading-snug">
                          {errorMessage ?? t(COPY.upload.errors[errorCode], mode)}
                        </p>
                        {tab === 'file' ? (
                          <button
                            type="button"
                            onClick={handleSwitchToPaste}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border-2 border-ink bg-lime px-4 py-2 text-xs font-bold text-ink shadow-[2px_2px_0px_#141414]"
                          >
                            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                            <span>{t(COPY.upload.switchToPaste, mode)}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="border-t-2 border-dashed border-ink/30 pt-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleTrySample}
                    className="inline-flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-cobalt underline decoration-2 underline-offset-4 hover:text-ink"
                  >
                    {t(COPY.upload.trySample, mode)}
                  </button>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Returning visitors see saved XP/badges & verified Skills to Level Up below the upload step */}
      {!analysis && !analyzing ? (
        <div className="mt-12 space-y-10">
          {rewards.xp > 0 || rewards.activeDates.length > 0 ? (
            <RewardsPanel
              mode={mode}
              state={rewards}
              onReset={handleResetRewards}
            />
          ) : null}
          <SkillsToLevelUp mode={mode} targetRole={effectiveRole || undefined} />
        </div>
      ) : null}
    </main>
  );
}
