import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Flag,
  Lock,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { HandUnderline } from './ui/HandUnderline';
import { ProgressBar } from './ui/ProgressBar';
import { ReactionSticker } from './ui/ReactionSticker';
import { REACTION_MAP } from '../lib/reactions';
import { isAbortError } from '../lib/fetchWithTimeout';
import { authFetchWithTimeout } from '../lib/firebase';
import { handleRadiogroupKeyDown } from '../lib/keyboardNav';
import type { ToastTone } from './ui/Toast';

export type InterviewQuestionType = 'mcq' | 'project' | 'behavioural';
export type InterviewDifficulty = 'easy' | 'medium' | 'hard';
export type ReportReason =
  | 'wrong_answer'
  | 'two_right_options'
  | 'confusing_wording'
  | 'off_resume'
  | 'duplicate';

interface PublicInterviewQuestion {
  id: string;
  type: InterviewQuestionType;
  difficulty: InterviewDifficulty;
  skill: string;
  prompt: string;
  options?: string[];
  guidanceHint?: string;
}

interface QualitySummary {
  initialGenerated: number;
  rejectedFirstPass: number;
  regenerated: number;
  droppedFinal: number;
}

interface McqFeedback {
  type: 'mcq';
  selectedIndex: number;
  correctIndex: number;
  correct: boolean;
  explanation: string;
}

interface TypedFeedback {
  type: 'project' | 'behavioural';
  clarity: number;
  specifics: number;
  structure: number;
  totalScore: number;
  maxScore: number;
  feedbackGenz: string;
  feedbackPlain: string;
  sampleAnswer: string;
}

type QuestionFeedback = McqFeedback | TypedFeedback;

interface InterviewViewProps {
  mode: VoiceMode;
  resumeText: string;
  targetRole: string;
  detectedSkills: string[];
  onBack: () => void;
  onQuizFinished?: (mcqCorrect: number, mcqTotal: number) => void;
  onToast: (message: string, tone: ToastTone) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const REPORT_REASONS: ReportReason[] = [
  'wrong_answer',
  'two_right_options',
  'confusing_wording',
  'off_resume',
  'duplicate',
];

function renderWithPlaceholdersHighlighted(line: string) {
  const parts = line.split(/(\[[^\]]+\])/g);
  return parts.map((part, idx) => {
    if (/^\[[^\]]+\]$/.test(part)) {
      return (
        <mark
          key={`${part}-${idx}`}
          className="bg-lime px-1 py-0.5 font-mono text-xs font-bold text-ink"
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function getDifficultyTone(difficulty: InterviewDifficulty): 'lime' | 'cobalt' | 'tomato' {
  if (difficulty === 'easy') return 'lime';
  if (difficulty === 'medium') return 'cobalt';
  return 'tomato';
}

export function InterviewView({
  mode,
  resumeText,
  targetRole,
  detectedSkills,
  onBack,
  onQuizFinished,
  onToast,
}: InterviewViewProps) {
  const [phase, setPhase] = useState<'loading' | 'error' | 'active' | 'summary'>('loading');
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [questions, setQuestions] = useState<PublicInterviewQuestion[]>([]);
  const [answerToken, setAnswerToken] = useState<string>('');
  const [qualitySummary, setQualitySummary] = useState<QualitySummary>({
    initialGenerated: 0,
    rejectedFirstPass: 0,
    regenerated: 0,
    droppedFinal: 0,
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [feedbackById, setFeedbackById] = useState<Record<string, QuestionFeedback>>({});

  // "This question is sus" report state
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<ReportReason>('wrong_answer');
  const [reporting, setReporting] = useState(false);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});

  const startedRef = useRef(false);
  const completedSentRef = useRef(false);

  const startSession = useCallback(async () => {
    completedSentRef.current = false;
    setPhase('loading');
    setLoadingStage(0);
    setErrorMessage(null);
    setQuestions([]);
    setAnswerToken('');
    setCurrentIndex(0);
    setSelectedOption(null);
    setTypedAnswer('');
    setInputError(null);
    setFeedbackById({});
    setReportOpen(false);
    setReportedIds({});

    try {
      const response = await authFetchWithTimeout(
        '/api/interview/start',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resumeText,
            targetRole,
            detectedSkills,
          }),
        },
        60_000,
      );

      const rawStart = await response.text().catch(() => '');
      let payload: {
        questions?: PublicInterviewQuestion[];
        answerToken?: string;
        qualitySummary?: QualitySummary;
        code?: string;
        message?: string;
      } | null = null;
      if (rawStart) {
        try {
          payload = JSON.parse(rawStart) as {
            questions?: PublicInterviewQuestion[];
            answerToken?: string;
            qualitySummary?: QualitySummary;
            code?: string;
            message?: string;
          };
        } catch {
          payload = null;
        }
      }

      if (!response.ok || !payload?.questions?.length || !payload?.answerToken) {
        const fallback =
          payload?.code === 'DAILY_CAP_REACHED'
            ? t(COPY.clientErrors.dailyCap, mode)
            : response.status === 429
              ? t(COPY.clientErrors.rateLimited, mode)
              : response.status === 404 && !payload?.message
                ? t(COPY.clientErrors.backendMissing, mode)
                : t(COPY.interview.errorGeneric, mode);
        setErrorMessage(payload?.message ?? fallback);
        setPhase('error');
        return;
      }

      setQuestions(payload.questions);
      setAnswerToken(payload.answerToken);
      setQualitySummary(
        payload.qualitySummary ?? {
          initialGenerated: payload.questions.length,
          rejectedFirstPass: 0,
          regenerated: 0,
          droppedFinal: 0,
        },
      );
      setPhase('active');
    } catch (err) {
      setErrorMessage(
        isAbortError(err) ? t(COPY.clientErrors.timeout, mode) : t(COPY.interview.errorGeneric, mode),
      );
      setPhase('error');
    }
  }, [detectedSkills, mode, resumeText, targetRole]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void startSession();
  }, [startSession]);

  useEffect(() => {
    if (phase !== 'loading') return;
    const t1 = window.setTimeout(() => setLoadingStage(1), 1800);
    const t2 = window.setTimeout(() => setLoadingStage(2), 4500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [phase]);

  const currentQuestion = questions[currentIndex];
  const currentFeedback = currentQuestion ? feedbackById[currentQuestion.id] : undefined;
  const isCurrentReported = currentQuestion ? Boolean(reportedIds[currentQuestion.id]) : false;

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || currentFeedback || submitting) return;
    setInputError(null);

    if (currentQuestion.type === 'mcq' && selectedOption === null) {
      setInputError(t(COPY.interview.pickOptionError, mode));
      return;
    }

    if (currentQuestion.type !== 'mcq' && typedAnswer.trim().length < 5) {
      setInputError(t(COPY.interview.typedMinError, mode));
      return;
    }

    setSubmitting(true);
    try {
      const response = await authFetchWithTimeout(
        '/api/interview/answer',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            currentQuestion.type === 'mcq'
              ? {
                  answerToken,
                  questionId: currentQuestion.id,
                  selectedIndex: selectedOption,
                }
              : {
                  answerToken,
                  questionId: currentQuestion.id,
                  typedAnswer: typedAnswer.trim(),
                },
          ),
        },
        35_000,
      );

      const rawAnswer = await response.text().catch(() => '');
      let payload: (Partial<QuestionFeedback> & {
        code?: string;
        message?: string;
      }) | null = null;
      if (rawAnswer) {
        try {
          payload = JSON.parse(rawAnswer) as Partial<QuestionFeedback> & {
            code?: string;
            message?: string;
          };
        } catch {
          payload = null;
        }
      }
      if (!response.ok || !payload?.type) {
        const fallback =
          payload?.code === 'DAILY_CAP_REACHED'
            ? t(COPY.clientErrors.dailyCap, mode)
            : response.status === 429
              ? t(COPY.clientErrors.rateLimited, mode)
              : response.status === 404 && !payload?.message
                ? t(COPY.clientErrors.backendMissing, mode)
                : t(COPY.interview.errorGeneric, mode);
        setInputError(payload?.message ?? fallback);
        return;
      }

      setFeedbackById((prev) => ({
        ...prev,
        [currentQuestion.id]: payload as QuestionFeedback,
      }));
    } catch (err) {
      setInputError(
        isAbortError(err) ? t(COPY.clientErrors.timeout, mode) : t(COPY.interview.errorGeneric, mode),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    setInputError(null);
    setReportOpen(false);
    setSelectedOption(null);
    setTypedAnswer('');
    setSelectedReason('wrong_answer');

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      if (!completedSentRef.current) {
        completedSentRef.current = true;
        const doneMcqTotal = questions.filter((q) => q.type === 'mcq').length;
        const doneMcqCorrect = Object.values(feedbackById).filter(
          (fb): fb is McqFeedback => fb.type === 'mcq' && fb.correct,
        ).length;
        onQuizFinished?.(doneMcqCorrect, doneMcqTotal);
      }
      setPhase('summary');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleReportSubmit = async () => {
    if (!currentQuestion || reporting || isCurrentReported) return;
    setReporting(true);
    try {
      const response = await authFetchWithTimeout(
        '/api/interview/report',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: currentQuestion.id,
            questionType: currentQuestion.type,
            difficulty: currentQuestion.difficulty,
            reason: selectedReason,
          }),
        },
        15_000,
      );
      if (!response.ok) {
        onToast(t(COPY.interview.errorGeneric, mode), 'tomato');
        return;
      }
      setReportedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
      setReportOpen(false);
      onToast(t(COPY.interview.susToast, mode), 'cobalt');
    } catch {
      onToast(t(COPY.interview.errorGeneric, mode), 'tomato');
    } finally {
      setReporting(false);
    }
  };

  const mcqTotal = questions.filter((q) => q.type === 'mcq').length;
  const mcqCorrect = Object.values(feedbackById).filter(
    (fb): fb is McqFeedback => fb.type === 'mcq' && fb.correct,
  ).length;
  const typedResults = Object.values(feedbackById).filter(
    (fb): fb is TypedFeedback => fb.type !== 'mcq',
  );
  const typedAverage =
    typedResults.length > 0
      ? Math.round(
          (typedResults.reduce((acc, item) => acc + item.totalScore, 0) / typedResults.length) *
            10,
        ) / 10
      : null;
  const totalReported = Object.keys(reportedIds).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t(COPY.interview.backToScore, mode)}</span>
        </button>

        <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
          {t(COPY.interview.stepLabel, mode)}
        </span>
      </div>

      {phase === 'loading' ? (
        <div className="mx-auto mt-6 max-w-xl">
          <Card tone="paper" tape="top-center" shadow="lg" className="space-y-6">
            <div>
              <h1 className="font-display text-3xl leading-tight text-ink">
                <HandUnderline accent="cobalt" thickness={6}>
                  {t(COPY.interview.loadingTitle, mode)}
                </HandUnderline>
              </h1>
              <p className="mt-2 font-mono text-xs text-ink-muted">{targetRole}</p>
            </div>

            <ProgressBar
              value={loadingStage === 0 ? 30 : loadingStage === 1 ? 66 : 90}
              max={100}
              tone="cobalt"
              height="md"
            />

            <ul className="space-y-3">
              {[
                t(COPY.interview.loadingStep1, mode),
                t(COPY.interview.loadingStep2, mode),
                t(COPY.interview.loadingStep3, mode),
              ].map((step, idx) => {
                const done = loadingStage > idx;
                const active = loadingStage === idx;
                return (
                  <li
                    key={step}
                    className={`flex min-h-[44px] items-center gap-3 border-2 border-ink px-3.5 py-2 text-sm font-bold ${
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
                    <span>{step}</span>
                  </li>
                );
              })}
            </ul>

            <p className="text-sm leading-snug text-ink-muted">
              {t(COPY.interview.loadingNote, mode)}
            </p>
          </Card>
        </div>
      ) : phase === 'error' ? (
        <div className="mx-auto mt-6 max-w-xl">
          <Card tone="tomato" shadow="lg" className="space-y-5 text-paper-surface">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <div className="space-y-2">
                <h1 className="font-display text-2xl leading-tight">
                  {errorMessage ?? t(COPY.interview.errorGeneric, mode)}
                </h1>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="lime"
                onClick={() => void startSession()}
                icon={<RotateCcw className="h-4 w-4" />}
                iconPosition="left"
              >
                {t(COPY.interview.retryBtn, mode)}
              </Button>
              <Button variant="secondary" onClick={onBack}>
                {t(COPY.interview.backToScore, mode)}
              </Button>
            </div>
          </Card>
        </div>
      ) : phase === 'summary' ? (
        <div className="space-y-6">
          <Card tone="paper" tape="top-left" shadow="lg" className="space-y-5 pt-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-cobalt">
                  {targetRole}
                </p>
                <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
                  <HandUnderline accent="lime" thickness={7}>
                    {t(COPY.interview.summaryTitle, mode)}
                  </HandUnderline>
                </h1>
                <p className="mt-3 text-base text-ink-muted">
                  {t(COPY.interview.summarySubtitle, mode)}
                </p>
              </div>
              <ReactionSticker reaction={REACTION_MAP.quiz_finished} mode={mode} compact />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border-[3px] border-ink bg-lime p-4 shadow-[4px_4px_0px_#141414]">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                  {t(COPY.interview.mcqScoreLabel, mode)}
                </p>
                <p className="mt-2 font-display text-4xl tabular-nums text-ink">
                  {mcqCorrect}/{mcqTotal}
                </p>
              </div>
              <div className="border-[3px] border-ink bg-paper-deep p-4 shadow-[4px_4px_0px_#141414]">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                  {t(COPY.interview.typedAvgLabel, mode)}
                </p>
                <p className="mt-2 font-display text-4xl tabular-nums text-ink">
                  {typedAverage !== null ? `${typedAverage}/15` : '—'}
                </p>
                {typedAverage === null ? (
                  <p className="mt-1 text-xs text-ink-muted">
                    {t(COPY.interview.typedNoneLabel, mode)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="border-t-2 border-dashed border-ink/35 pt-4">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                  {t(COPY.interview.qaStatsTitle, mode)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="border-2 border-ink bg-paper p-2.5">
                  <span className="block font-mono text-[11px] uppercase text-ink-muted">
                    {t(COPY.interview.qaInitial, mode)}
                  </span>
                  <span className="font-display text-xl tabular-nums text-ink">
                    {qualitySummary.initialGenerated}
                  </span>
                </div>
                <div className="border-2 border-ink bg-paper p-2.5">
                  <span className="block font-mono text-[11px] uppercase text-ink-muted">
                    {t(COPY.interview.qaRejected, mode)}
                  </span>
                  <span className="font-display text-xl tabular-nums text-ink">
                    {qualitySummary.rejectedFirstPass}
                  </span>
                </div>
                <div className="border-2 border-ink bg-paper p-2.5">
                  <span className="block font-mono text-[11px] uppercase text-ink-muted">
                    {t(COPY.interview.qaRegenerated, mode)}
                  </span>
                  <span className="font-display text-xl tabular-nums text-ink">
                    {qualitySummary.regenerated}
                  </span>
                </div>
                <div className="border-2 border-ink bg-paper p-2.5">
                  <span className="block font-mono text-[11px] uppercase text-ink-muted">
                    {t(COPY.interview.qaDropped, mode)}
                  </span>
                  <span className="font-display text-xl tabular-nums text-ink">
                    {qualitySummary.droppedFinal}
                  </span>
                </div>
                <div className="border-2 border-ink bg-paper p-2.5">
                  <span className="block font-mono text-[11px] uppercase text-ink-muted">
                    {t(COPY.interview.qaFlaggedByYou, mode)}
                  </span>
                  <span className="font-display text-xl tabular-nums text-ink">
                    {totalReported}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t-2 border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="secondary" onClick={onBack}>
                {t(COPY.interview.backToScore, mode)}
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={() => void startSession()}
                icon={<RotateCcw className="h-5 w-5" />}
                iconPosition="left"
              >
                {t(COPY.interview.practiceAgain, mode)}
              </Button>
            </div>
          </Card>
        </div>
      ) : currentQuestion ? (
        <div className="space-y-5">
          {/* Progress header */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                {t(COPY.interview.questionProgress, mode)} {currentIndex + 1}{' '}
                {t(COPY.interview.ofLabel, mode)} {questions.length}
              </p>
              <Badge
                tone="paper"
                icon={<ShieldCheck className="h-3.5 w-3.5 text-cobalt" />}
              >
                {t(COPY.interview.qualityCheckedBadge, mode)}
              </Badge>
            </div>
            <ProgressBar
              value={currentIndex + (currentFeedback ? 1 : 0.25)}
              max={questions.length}
              tone={currentFeedback ? 'lime' : 'cobalt'}
              height="sm"
            />
          </div>

          <Card tone="paper" tape="top-left" shadow="lg" className="space-y-5 pt-8">
            {/* Meta row */}
            <div className="flex flex-wrap items-center gap-2 border-b-2 border-ink pb-3">
              <Badge tone="ink">
                {t(COPY.interview.typeLabels[currentQuestion.type], mode)}
              </Badge>
              <Badge tone={getDifficultyTone(currentQuestion.difficulty)}>
                {t(COPY.interview.difficultyLabels[currentQuestion.difficulty], mode)}
              </Badge>
              <span className="font-mono text-xs font-bold text-ink-muted">
                {t(COPY.interview.skillLabel, mode)}: {currentQuestion.skill}
              </span>
            </div>

            {/* Question prompt */}
            <h1 className="text-balance font-display text-2xl leading-snug text-ink sm:text-[1.75rem]">
              {currentQuestion.prompt}
            </h1>

            {/* Answer Input */}
            {currentQuestion.type === 'mcq' && currentQuestion.options ? (
              <div
                className="space-y-3"
                role="radiogroup"
                aria-label={currentQuestion.prompt}
                onKeyDown={(e) =>
                  handleRadiogroupKeyDown(
                    e,
                    currentQuestion.options?.length ?? 0,
                    selectedOption,
                    (nextIdx) => {
                      setSelectedOption(nextIdx);
                      setInputError(null);
                    },
                    Boolean(currentFeedback) || submitting,
                  )
                }
              >
                {currentQuestion.options.map((opt, idx) => {
                  const isPicked = currentFeedback
                    ? currentFeedback.type === 'mcq' && currentFeedback.selectedIndex === idx
                    : selectedOption === idx;
                  const isCorrectOpt =
                    currentFeedback?.type === 'mcq' && currentFeedback.correctIndex === idx;
                  const isWrongPick =
                    currentFeedback?.type === 'mcq' && isPicked && !currentFeedback.correct;

                  let classes =
                    'bg-paper text-ink hover:bg-lime/40';
                  if (currentFeedback?.type === 'mcq') {
                    if (isCorrectOpt) {
                      classes = 'bg-lime text-ink shadow-[3px_3px_0px_#141414]';
                    } else if (isWrongPick) {
                      classes = 'bg-tomato text-paper-surface shadow-[3px_3px_0px_#141414]';
                    } else {
                      classes = 'bg-paper text-ink-muted opacity-75';
                    }
                  } else if (isPicked) {
                    classes = 'bg-cobalt text-paper-surface shadow-[3px_3px_0px_#141414]';
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-opt-${idx}`}
                      type="button"
                      role="radio"
                      aria-checked={isPicked}
                      disabled={Boolean(currentFeedback) || submitting}
                      onClick={() => {
                        setSelectedOption(idx);
                        setInputError(null);
                      }}
                      className={`flex min-h-[54px] w-full cursor-pointer items-start gap-3 border-[3px] border-ink px-4 py-3 text-left text-sm font-bold leading-snug transition-colors disabled:cursor-default sm:text-base ${classes}`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink font-mono text-xs font-bold ${
                          isPicked && !currentFeedback
                            ? 'bg-paper text-ink'
                            : isWrongPick
                              ? 'bg-paper text-ink'
                              : 'bg-paper-surface text-ink'
                        }`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
                <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t(COPY.interview.noAnswerKeyNote, mode)}</span>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {currentQuestion.guidanceHint ? (
                  <p className="border-2 border-dashed border-ink/45 bg-paper-deep px-3.5 py-2.5 text-sm text-ink">
                    <span className="font-mono text-xs font-bold uppercase tracking-wide text-cobalt">
                      {t(COPY.interview.guidanceLabel, mode)}:{' '}
                    </span>
                    {currentQuestion.guidanceHint}
                  </p>
                ) : null}

                <textarea
                  value={typedAnswer}
                  onChange={(e) => {
                    setTypedAnswer(e.target.value);
                    setInputError(null);
                  }}
                  disabled={Boolean(currentFeedback) || submitting}
                  rows={5}
                  maxLength={4000}
                  placeholder={t(COPY.interview.typedPlaceholder, mode)}
                  aria-label={currentQuestion.prompt}
                  className="w-full resize-y border-[3px] border-ink bg-paper p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-cobalt disabled:opacity-80 sm:text-base"
                />
                <div className="flex justify-end">
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {typedAnswer.length} {t(COPY.interview.charCountSuffix, mode)}
                  </span>
                </div>
              </div>
            )}

            {inputError ? (
              <div
                role="alert"
                className="flex items-start gap-2 border-2 border-ink bg-tomato px-3.5 py-2.5 text-sm font-bold text-paper-surface"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{inputError}</span>
              </div>
            ) : null}

            {/* Immediate Feedback */}
            {currentFeedback?.type === 'mcq' ? (
              <div
                role="status"
                className={`space-y-2 border-[3px] border-ink p-4 shadow-[4px_4px_0px_#141414] ${
                  currentFeedback.correct ? 'bg-lime text-ink' : 'bg-paper-deep text-ink'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-xl">
                  {currentFeedback.correct ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-tomato" aria-hidden="true" />
                  )}
                  <span>
                    {currentFeedback.correct
                      ? t(COPY.interview.correctBadge, mode)
                      : t(COPY.interview.wrongBadge, mode)}
                  </span>
                </div>
                {!currentFeedback.correct ? (
                  <p className="text-sm font-bold text-ink">
                    {t(COPY.interview.correctAnswerLabel, mode)}:{' '}
                    {OPTION_LETTERS[currentFeedback.correctIndex]}
                  </p>
                ) : null}
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-bold">{t(COPY.interview.explanationLabel, mode)}:</span>{' '}
                  {currentFeedback.explanation}
                </p>
              </div>
            ) : currentFeedback ? (
              <div
                role="status"
                className="space-y-4 border-[3px] border-ink bg-paper-deep p-4 shadow-[4px_4px_0px_#141414]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink pb-2">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                    {t(COPY.interview.scoreBreakdownLabel, mode)}
                  </p>
                  <p className="font-display text-3xl tabular-nums text-ink">
                    {currentFeedback.totalScore}/{currentFeedback.maxScore}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: t(COPY.interview.clarityLabel, mode),
                      value: currentFeedback.clarity,
                    },
                    {
                      label: t(COPY.interview.specificsLabel, mode),
                      value: currentFeedback.specifics,
                    },
                    {
                      label: t(COPY.interview.structureLabel, mode),
                      value: currentFeedback.structure,
                    },
                  ].map((metric) => (
                    <div key={metric.label} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-xs font-bold text-ink">
                        <span>{metric.label}</span>
                        <span className="tabular-nums">{metric.value}/5</span>
                      </div>
                      <ProgressBar
                        value={metric.value}
                        max={5}
                        tone={metric.value >= 4 ? 'lime' : metric.value >= 3 ? 'cobalt' : 'tomato'}
                        height="sm"
                      />
                    </div>
                  ))}
                </div>

                <p className="text-sm font-bold leading-snug text-ink sm:text-base">
                  {mode === 'genz' ? currentFeedback.feedbackGenz : currentFeedback.feedbackPlain}
                </p>

                <div className="border-2 border-ink bg-paper p-3.5">
                  <p className="font-mono text-xs font-bold uppercase tracking-wide text-cobalt">
                    {t(COPY.interview.sampleAnswerLabel, mode)}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink sm:text-base">
                    {renderWithPlaceholdersHighlighted(currentFeedback.sampleAnswer)}
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">
                    {t(COPY.interview.sampleAnswerNote, mode)}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Primary action bar + "this question is sus" report trigger */}
            <div className="flex flex-col gap-3 border-t-2 border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                {isCurrentReported ? (
                  <Badge tone="cobalt" icon={<Flag className="h-3.5 w-3.5" />}>
                    {t(COPY.interview.susDone, mode)}
                  </Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReportOpen((prev) => !prev)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-sm font-bold text-tomato underline decoration-2 underline-offset-4 hover:text-ink"
                  >
                    <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(COPY.interview.susButton, mode)}</span>
                  </button>
                )}
              </div>

              {!currentFeedback ? (
                <Button
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  onClick={() => void handleSubmitAnswer()}
                  icon={<ArrowRight className="h-5 w-5" />}
                >
                  {submitting
                    ? t(COPY.interview.checkingAnswer, mode)
                    : t(COPY.interview.submitAnswer, mode)}
                </Button>
              ) : (
                <Button
                  variant="lime"
                  size="lg"
                  onClick={handleNext}
                  icon={<ArrowRight className="h-5 w-5" />}
                >
                  {currentIndex + 1 < questions.length
                    ? t(COPY.interview.nextQuestion, mode)
                    : t(COPY.interview.seeSummary, mode)}
                </Button>
              )}
            </div>

            {/* Inline "this question is sus" report drawer */}
            {reportOpen && !isCurrentReported ? (
              <div className="space-y-3 border-[3px] border-ink bg-paper-deep p-4 shadow-[4px_4px_0px_#141414]">
                <p className="text-sm font-bold text-ink">
                  {t(COPY.interview.susHeading, mode)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {REPORT_REASONS.map((reason) => {
                    const active = selectedReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedReason(reason)}
                        className={`min-h-[44px] cursor-pointer border-2 border-ink px-3 py-2 text-xs font-bold transition-colors ${
                          active
                            ? 'bg-tomato text-paper-surface shadow-[2px_2px_0px_#141414]'
                            : 'bg-paper text-ink hover:bg-lime'
                        }`}
                      >
                        {t(COPY.interview.susReasons[reason], mode)}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    variant="primary"
                    disabled={reporting}
                    onClick={() => void handleReportSubmit()}
                  >
                    {t(COPY.interview.susSubmit, mode)}
                  </Button>
                  <Button variant="secondary" onClick={() => setReportOpen(false)}>
                    {t(COPY.interview.susCancel, mode)}
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>

          <p className="text-xs text-ink-muted">
            {t(COPY.interview.qualityNote, mode)}
          </p>
        </div>
      ) : null}
    </div>
  );
}
