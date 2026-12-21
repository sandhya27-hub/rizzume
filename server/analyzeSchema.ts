import { z } from 'zod';
import { MAX_TEXT_CHARS, MIN_RESUME_CHARS } from './resumeSanitizer';

export const analyzeRequestSchema = z.object({
  resumeText: z
    .string()
    .trim()
    .min(MIN_RESUME_CHARS, 'Resume text is too short to review.')
    .max(MAX_TEXT_CHARS, 'Resume text is too long.'),
  targetRole: z
    .string()
    .trim()
    .min(2, 'Pick or enter a target role.')
    .max(80, 'Target role must be 80 characters or fewer.'),
});

const criterionKeySchema = z.enum([
  'impactAndNumbers',
  'relevanceToRole',
  'skillsEvidence',
  'structureAndAts',
  'languageAndTypos',
]);

const criterionEntrySchema = z.object({
  rating: z.number().int().min(0).max(5),
  evidenceQuote: z.string().trim().min(1).max(400),
  reason: z.string().trim().min(4).max(320),
});

const fixEntrySchema = z.object({
  criterion: criterionKeySchema,
  estimatedGain: z.number().int().min(1).max(30),
  originalLine: z.string().trim().min(1).max(400),
  rewrittenLine: z.string().trim().min(4).max(480),
  roast: z.string().trim().min(4).max(240),
  plainNote: z.string().trim().min(4).max(240),
});

export const modelAnalyzeOutputSchema = z.object({
  detectedSkills: z.array(z.string().trim().min(1).max(50)).max(15),
  experienceLevel: z.enum([
    'Student / Intern',
    'Fresher / Entry',
    'Early career',
    'Mid-level',
    'Senior+',
  ]),
  criteria: z.object({
    impactAndNumbers: criterionEntrySchema,
    relevanceToRole: criterionEntrySchema,
    skillsEvidence: criterionEntrySchema,
    structureAndAts: criterionEntrySchema,
    languageAndTypos: criterionEntrySchema,
  }),
  fixes: z.array(fixEntrySchema).min(5).max(5),
});

export type ModelAnalyzeOutput = z.infer<typeof modelAnalyzeOutputSchema>;

/**
 * JSON Schema passed to Gemini Interactions API response_format.
 * Uses lowercase JSON Schema types per @google/genai guidelines.
 */
export const ANALYZE_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    detectedSkills: {
      type: 'array',
      items: { type: 'string' },
      description: 'Skills explicitly mentioned in the resume text (max 15).',
    },
    experienceLevel: {
      type: 'string',
      enum: [
        'Student / Intern',
        'Fresher / Entry',
        'Early career',
        'Mid-level',
        'Senior+',
      ],
    },
    criteria: {
      type: 'object',
      properties: {
        impactAndNumbers: {
          type: 'object',
          properties: {
            rating: { type: 'integer', minimum: 0, maximum: 5 },
            evidenceQuote: {
              type: 'string',
              description: 'Exact short line quoted from the resume as evidence.',
            },
            reason: {
              type: 'string',
              description: 'One concise sentence explaining this rating.',
            },
          },
          required: ['rating', 'evidenceQuote', 'reason'],
        },
        relevanceToRole: {
          type: 'object',
          properties: {
            rating: { type: 'integer', minimum: 0, maximum: 5 },
            evidenceQuote: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['rating', 'evidenceQuote', 'reason'],
        },
        skillsEvidence: {
          type: 'object',
          properties: {
            rating: { type: 'integer', minimum: 0, maximum: 5 },
            evidenceQuote: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['rating', 'evidenceQuote', 'reason'],
        },
        structureAndAts: {
          type: 'object',
          properties: {
            rating: { type: 'integer', minimum: 0, maximum: 5 },
            evidenceQuote: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['rating', 'evidenceQuote', 'reason'],
        },
        languageAndTypos: {
          type: 'object',
          properties: {
            rating: { type: 'integer', minimum: 0, maximum: 5 },
            evidenceQuote: { type: 'string' },
            reason: { type: 'string' },
          },
          required: ['rating', 'evidenceQuote', 'reason'],
        },
      },
      required: [
        'impactAndNumbers',
        'relevanceToRole',
        'skillsEvidence',
        'structureAndAts',
        'languageAndTypos',
      ],
    },
    fixes: {
      type: 'array',
      description: 'Top 5 concrete fixes ordered by estimatedGain descending.',
      items: {
        type: 'object',
        properties: {
          criterion: {
            type: 'string',
            enum: [
              'impactAndNumbers',
              'relevanceToRole',
              'skillsEvidence',
              'structureAndAts',
              'languageAndTypos',
            ],
          },
          estimatedGain: { type: 'integer', minimum: 1, maximum: 30 },
          originalLine: { type: 'string' },
          rewrittenLine: {
            type: 'string',
            description:
              'Improved rewrite using [add number] placeholders instead of inventing numbers, employers, or skills.',
          },
          roast: {
            type: 'string',
            description:
              'One warm playful line roasting the resume bullet (never the person), max one slang term.',
          },
          plainNote: {
            type: 'string',
            description:
              'One direct sentence describing the issue with zero slang or memes.',
          },
        },
        required: [
          'criterion',
          'estimatedGain',
          'originalLine',
          'rewrittenLine',
          'roast',
          'plainNote',
        ],
      },
    },
  },
  required: ['detectedSkills', 'experienceLevel', 'criteria', 'fixes'],
} as const;
