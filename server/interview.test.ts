import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptAnswerToken,
  encryptAnswerToken,
} from './interviewToken';
import {
  InterviewServiceError,
  buildVerifiedInterview,
  gradeTypedAnswer,
  markMcqAnswer,
  stripAnswersForReviewer,
  type SchemaModelCaller,
} from './interviewService';
import type { GeneratedQuestion } from './interviewSchema';
import { withHedgedTimeout } from './geminiClient';

test('encryptAnswerToken round-trips and rejects tampering or expiry', () => {
  const token = encryptAnswerToken('Product Analyst', {
    q_1: {
      type: 'mcq',
      difficulty: 'medium',
      skill: 'SQL',
      prompt: 'Which clause filters grouped rows?',
      options: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'],
      correctIndex: 1,
      explanation: 'HAVING filters aggregated groups after GROUP BY.',
    },
  });

  const decoded = decryptAnswerToken(token);
  assert.ok(decoded);
  assert.equal(decoded.targetRole, 'Product Analyst');
  assert.equal(decoded.answers.q_1.correctIndex, 1);

  // Tamper with ciphertext
  const parts = token.split('.');
  const flipped = parts[2].slice(0, -1) + (parts[2].endsWith('A') ? 'B' : 'A');
  assert.equal(decryptAnswerToken(`${parts[0]}.${parts[1]}.${flipped}`), null);

  // Expired token
  const expired = encryptAnswerToken(
    'Product Analyst',
    {
      q_1: {
        type: 'mcq',
        difficulty: 'easy',
        skill: 'SQL',
        prompt: 'Sample?',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
        explanation: 'A is right.',
      },
    },
    { ttlMs: -10_000 },
  );
  assert.equal(decryptAnswerToken(expired), null);
});

test('stripAnswersForReviewer removes correctIndex and explanation completely', () => {
  const sample: GeneratedQuestion[] = [
    {
      id: 'q_1',
      type: 'mcq',
      difficulty: 'easy',
      skill: 'SQL',
      prompt: 'Which command returns unique rows?',
      options: ['SELECT ALL', 'SELECT DISTINCT', 'SELECT UNIQUE', 'GROUP DISTINCT'],
      correctIndex: 1,
      explanation: 'SELECT DISTINCT deduplicates returned rows.',
    },
  ];

  const stripped = stripAnswersForReviewer(sample);
  assert.equal(stripped.length, 1);
  assert.equal('correctIndex' in stripped[0], false);
  assert.equal('explanation' in stripped[0], false);
  assert.deepEqual(stripped[0].options, sample[0].options);
});

test('buildVerifiedInterview rejects bad questions, regenerates once, drops still-failing ones, and hides answer keys', async () => {
  const calls: Array<{ prompt: string }> = [];

  const mockCaller: SchemaModelCaller = async (prompt) => {
    calls.push({ prompt });

    // Call 1: Initial generator returns 4 questions (2 good, 1 wrong MCQ key, 1 ambiguous MCQ)
    if (calls.length === 1) {
      return JSON.stringify({
        questions: [
          {
            id: 'q1',
            type: 'mcq',
            difficulty: 'easy',
            skill: 'SQL',
            prompt: 'Which SQL clause filters groups after GROUP BY?',
            options: ['WHERE', 'HAVING', 'LIMIT', 'ORDER BY'],
            correctIndex: 1,
            explanation: 'HAVING filters grouped results.',
          },
          {
            id: 'q2',
            type: 'mcq',
            difficulty: 'medium',
            skill: 'SQL',
            prompt: 'Which join returns only matching rows?',
            options: ['LEFT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN'],
            correctIndex: 0, // Intentionally wrong key; blind reviewer solves 1
            explanation: 'Wrong key should get caught.',
          },
          {
            id: 'q3',
            type: 'mcq',
            difficulty: 'hard',
            skill: 'A/B Testing',
            prompt: 'Which metric is always best for every experiment?',
            options: ['CTR', 'Revenue', 'Retention', 'Latency'],
            correctIndex: 1,
            explanation: 'Ambiguous question should get caught.',
          },
          {
            id: 'q4',
            type: 'project',
            difficulty: 'medium',
            skill: 'Dashboards',
            prompt: 'Walk through how you structured your weekly sales dashboard.',
            guidanceHint: 'Explain audience, metric choice, and outcome.',
          },
        ],
      });
    }

    // Call 2: Blind reviewer MUST NOT see correctIndex or explanation
    if (calls.length === 2) {
      assert.equal(prompt.includes('correctIndex'), false);
      assert.equal(prompt.includes('Wrong key should get caught'), false);
      return JSON.stringify({
        reviews: [
          {
            id: 'q_1',
            solvedIndex: 1,
            ambiguous: false,
            duplicate: false,
            offResume: false,
            multipleCorrect: false,
            reason: 'Clear and correct.',
          },
          {
            id: 'q_2',
            solvedIndex: 1, // Disagrees with generator's 0!
            ambiguous: false,
            duplicate: false,
            offResume: false,
            multipleCorrect: false,
            reason: 'INNER JOIN is right.',
          },
          {
            id: 'q_3',
            solvedIndex: -1,
            ambiguous: true,
            duplicate: false,
            offResume: false,
            multipleCorrect: true,
            reason: 'Metric depends on experiment goal.',
          },
          {
            id: 'q_4',
            solvedIndex: -1,
            ambiguous: false,
            duplicate: false,
            offResume: false,
            multipleCorrect: false,
            reason: 'Directly references resume dashboard work.',
          },
        ],
      });
    }

    // Call 3: Single regeneration for the 2 rejected MCQs
    if (calls.length === 3) {
      return JSON.stringify({
        questions: [
          {
            id: 'r1',
            type: 'mcq',
            difficulty: 'medium',
            skill: 'SQL',
            prompt: 'What does COUNT(*) include that COUNT(col) skips?',
            options: ['Zeroes', 'NULL values', 'Empty strings', 'Duplicates'],
            correctIndex: 1,
            explanation: 'COUNT(col) ignores NULL values while COUNT(*) counts every row.',
          },
          {
            id: 'r2',
            type: 'mcq',
            difficulty: 'hard',
            skill: 'Kubernetes',
            prompt: 'Which Kubernetes object manages pods?',
            options: ['Service', 'Deployment', 'ConfigMap', 'Ingress'],
            correctIndex: 1,
            explanation: 'Still off-resume so reviewer should drop it.',
          },
        ],
      });
    }

    // Call 4: Second blind review accepts r1, drops r2
    assert.equal(prompt.includes('correctIndex'), false);
    return JSON.stringify({
      reviews: [
        {
          id: 'qr_1',
          solvedIndex: 1,
          ambiguous: false,
          duplicate: false,
          offResume: false,
          multipleCorrect: false,
          reason: 'Solid SQL question.',
        },
        {
          id: 'qr_2',
          solvedIndex: 1,
          ambiguous: false,
          duplicate: false,
          offResume: true,
          multipleCorrect: false,
          reason: 'Kubernetes is not on the resume.',
        },
      ],
    });
  };

  const result = await buildVerifiedInterview(
    {
      resumeText: 'Product Analyst experienced in SQL, dashboards, and A/B Testing.',
      targetRole: 'Product Analyst',
      detectedSkills: ['SQL', 'Dashboards', 'A/B Testing'],
    },
    { caller: mockCaller, model: 'test-model' },
  );

  assert.equal(calls.length, 4);
  assert.deepEqual(result.qualitySummary, {
    initialGenerated: 4,
    rejectedFirstPass: 2,
    regenerated: 2,
    droppedFinal: 1,
  });
  assert.equal(result.questions.length, 3);

  // Public payload must never leak correctIndex or explanation
  for (const q of result.questions) {
    assert.equal('correctIndex' in q, false);
    assert.equal('explanation' in q, false);
  }

  // Answer token holds the verified keys
  const payload = decryptAnswerToken(result.answerToken);
  assert.ok(payload);
  const markedCorrect = markMcqAnswer(payload.answers.q_1, 1);
  assert.equal(markedCorrect.correct, true);
  assert.equal(markedCorrect.correctIndex, 1);

  const markedWrong = markMcqAnswer(payload.answers.q_1, 0);
  assert.equal(markedWrong.correct, false);
  assert.equal(markedWrong.correctIndex, 1);
});

test('gradeTypedAnswer computes totalScore in code and retries once on invalid JSON', async () => {
  let attempts = 0;
  const mockCaller: SchemaModelCaller = async () => {
    attempts += 1;
    if (attempts === 1) {
      return 'not valid json';
    }
    return JSON.stringify({
      clarity: 4,
      specifics: 3,
      structure: 5,
      feedbackGenz: 'Structure is clean, just add receipts for the impact.',
      feedbackPlain: 'Clear structure; add specific metrics to strengthen the outcome.',
      sampleAnswer:
        'In my weekly SQL dashboard project, I tracked churn trends for stakeholders, reducing review time by [add number].',
    });
  };

  const graded = await gradeTypedAnswer(
    {
      type: 'project',
      difficulty: 'medium',
      skill: 'SQL',
      prompt: 'Walk through your dashboard project.',
    },
    'I built weekly SQL dashboards for stakeholders to track churn trends.',
    { caller: mockCaller, model: 'test-model' },
  );

  assert.equal(attempts, 2);
  assert.equal(graded.totalScore, 12);
  assert.equal(graded.maxScore, 15);
  assert.equal(graded.clarity, 4);
  assert.equal(graded.specifics, 3);
  assert.equal(graded.structure, 5);
  assert.ok(graded.sampleAnswer.includes('[add number]'));
});

test('buildVerifiedInterview and gradeTypedAnswer map Gemini quota and timeout errors cleanly', async () => {
  await assert.rejects(
    () =>
      buildVerifiedInterview(
        {
          resumeText: 'Product Analyst experienced in SQL, dashboards, and A/B Testing.',
          targetRole: 'Product Analyst',
          detectedSkills: ['SQL'],
        },
        {
          caller: async () => {
            throw new Error('429 RESOURCE_EXHAUSTED quota reached');
          },
        },
      ),
    (err: unknown) =>
      err instanceof InterviewServiceError &&
      err.code === 'RATE_LIMITED' &&
      err.status === 429,
  );

  await assert.rejects(
    () =>
      gradeTypedAnswer(
        {
          type: 'project',
          difficulty: 'medium',
          skill: 'SQL',
          prompt: 'Walk through your dashboard project.',
        },
        'I built weekly SQL dashboards for stakeholders.',
        {
          caller: async () => {
            throw new Error('GEMINI_TIMEOUT');
          },
        },
      ),
    (err: unknown) =>
      err instanceof InterviewServiceError &&
      err.code === 'UPSTREAM_TIMEOUT' &&
      err.status === 504,
  );
});

test('withHedgedTimeout recovers from a stalled first call and does not retry 429 errors', async () => {
  let hedgeCalls = 0;
  const hedged = await withHedgedTimeout(
    () => {
      hedgeCalls += 1;
      if (hedgeCalls === 1) {
        return new Promise<string>(() => {
          // Simulates a stalled upstream request
        });
      }
      return Promise.resolve('fast-second');
    },
    { hedgeAfterMs: 40, timeoutMs: 2_500 },
  );
  assert.equal(hedged, 'fast-second');
  assert.equal(hedgeCalls, 2);

  let quotaCalls = 0;
  await assert.rejects(
    () =>
      withHedgedTimeout(
        () => {
          quotaCalls += 1;
          return Promise.reject(new Error('429 RESOURCE_EXHAUSTED'));
        },
        { hedgeAfterMs: 40, timeoutMs: 2_500 },
      ),
    /429 RESOURCE_EXHAUSTED/,
  );
  assert.equal(quotaCalls, 1);
});
