import { z } from 'zod';
import { MAX_TEXT_CHARS, MIN_RESUME_CHARS } from './resumeSanitizer';

export const interviewStartRequestSchema = z.object({
  resumeText: z.string().trim().min(MIN_RESUME_CHARS).max(MAX_TEXT_CHARS),
  targetRole: z.string().trim().min(2).max(80),
  detectedSkills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
});

export const interviewAnswerRequestSchema = z.object({
  answerToken: z.string().trim().min(10).max(64_000),
  questionId: z.string().trim().min(1).max(64),
  selectedIndex: z.number().int().min(0).max(3).optional(),
  typedAnswer: z.string().trim().max(4000).optional(),
});

export const interviewReportRequestSchema = z.object({
  questionId: z.string().trim().min(1).max(64),
  questionType: z.enum(['mcq', 'project', 'behavioural']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  reason: z.enum([
    'wrong_answer',
    'two_right_options',
    'confusing_wording',
    'off_resume',
    'duplicate',
  ]),
});

export const difficultySchema = z.enum(['easy', 'medium', 'hard']);
export const questionKindSchema = z.enum(['mcq', 'project', 'behavioural']);

export const generatedQuestionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: questionKindSchema,
  difficulty: difficultySchema,
  skill: z.string().trim().min(1).max(60),
  prompt: z.string().trim().min(8).max(400),
  options: z.array(z.string().trim().min(1).max(200)).optional(),
  correctIndex: z.number().int().min(0).max(3).optional(),
  explanation: z.string().trim().max(320).optional(),
  guidanceHint: z.string().trim().max(240).optional(),
});

export const generatorOutputSchema = z.object({
  questions: z.array(generatedQuestionSchema).min(1).max(10),
});

export const reviewerEntrySchema = z.object({
  id: z.string().trim().min(1).max(40),
  solvedIndex: z
    .number()
    .int()
    .min(-1)
    .max(3)
    .nullable()
    .transform((v) => (v === -1 ? null : v)),
  ambiguous: z.boolean(),
  duplicate: z.boolean(),
  offResume: z.boolean(),
  multipleCorrect: z.boolean(),
  reason: z.string().trim().max(240),
});

export const reviewerOutputSchema = z.object({
  reviews: z.array(reviewerEntrySchema).min(1).max(10),
});

export const typedGradeOutputSchema = z.object({
  clarity: z.number().int().min(0).max(5),
  specifics: z.number().int().min(0).max(5),
  structure: z.number().int().min(0).max(5),
  feedbackGenz: z.string().trim().min(4).max(320),
  feedbackPlain: z.string().trim().min(4).max(320),
  sampleAnswer: z.string().trim().min(10).max(900),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type ReviewerEntry = z.infer<typeof reviewerEntrySchema>;
export type TypedGradeOutput = z.infer<typeof typedGradeOutputSchema>;

export const GENERATOR_JSON_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string', enum: ['mcq', 'project', 'behavioural'] },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          skill: { type: 'string' },
          prompt: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
            description: 'Exactly 4 distinct options for mcq questions; omit for project/behavioural.',
          },
          correctIndex: {
            type: 'integer',
            minimum: 0,
            maximum: 3,
            description: 'Index 0-3 of the single unambiguously correct option for mcq only.',
          },
          explanation: {
            type: 'string',
            description: 'One concise sentence explaining why correctIndex is right (mcq only).',
          },
          guidanceHint: {
            type: 'string',
            description: 'Short hint for structuring typed answers (project/behavioural only).',
          },
        },
        required: ['id', 'type', 'difficulty', 'skill', 'prompt'],
      },
    },
  },
  required: ['questions'],
} as const;

export const REVIEWER_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reviews: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          solvedIndex: {
            type: 'integer',
            minimum: -1,
            maximum: 3,
            description: 'For mcq, the single correct option index 0-3 solved independently, or -1 if ambiguous, wrong, or non-mcq.',
          },
          ambiguous: { type: 'boolean' },
          duplicate: { type: 'boolean' },
          offResume: { type: 'boolean' },
          multipleCorrect: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: ['id', 'solvedIndex', 'ambiguous', 'duplicate', 'offResume', 'multipleCorrect', 'reason'],
      },
    },
  },
  required: ['reviews'],
} as const;

export const TYPED_GRADE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    clarity: { type: 'integer', minimum: 0, maximum: 5 },
    specifics: { type: 'integer', minimum: 0, maximum: 5 },
    structure: { type: 'integer', minimum: 0, maximum: 5 },
    feedbackGenz: { type: 'string' },
    feedbackPlain: { type: 'string' },
    sampleAnswer: { type: 'string' },
  },
  required: ['clarity', 'specifics', 'structure', 'feedbackGenz', 'feedbackPlain', 'sampleAnswer'],
} as const;
