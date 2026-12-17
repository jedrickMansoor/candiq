import { z } from 'zod';
import {
  dateRangeQueryFields,
  isValidDateRange,
  previousQueryField,
} from '../../../utils/date-range.utils.js';

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, 'Invalid ID');

const cvSchema = z
  .object({
    url: z.string().url(),
    publicId: z.string().trim().min(1),
    originalName: z.string().trim().min(1),
  })
  .strict();

const answerSchema = z
  .object({
    question: objectIdSchema,
    answer: z.unknown(),
  })
  .strict();

const aiAnalysisSchema = z
  .object({
    summary: z.string().optional(),
    skills: z.array(z.string()).optional(),
    experience: z.string().optional(),
  })
  .strict();

const matchingSchema = z
  .object({
    score: z.number().optional(),
    matchingSkills: z.array(z.string()).optional(),
    missingSkills: z.array(z.string()).optional(),
    explanation: z.string().optional(),
  })
  .strict();

const processingStatusSchema = z.enum([
  'pending',
  'processing',
  'completed',
  'failed',
]);

const applicantStatusSchema = z.enum([
  'pending',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'interviewed',
  'selected',
  'rejected',
  'withdrawn',
]);

const applicationFields = {
  answers: z.array(answerSchema).default([]),
  aiAnalysis: aiAnalysisSchema.optional(),
  matching: matchingSchema.optional(),
  processingStatus: processingStatusSchema.optional(),
  status: applicantStatusSchema.default('pending'),
};

const platformApplicantSchema = z
  .object({
    type: z.literal('platform'),
    job: objectIdSchema,
    ...applicationFields,
  })
  .strict();

const googleFormApplicantSchema = z
  .object({
    type: z.literal('google_form'),
    job: objectIdSchema,
    cv: cvSchema,
    ...applicationFields,
  })
  .strict();

const createApplicantSchema = z.discriminatedUnion('type', [
  platformApplicantSchema,
  googleFormApplicantSchema,
]);

const importApplicantSchema = z
  .object({
    type: z.literal('hr_imported'),
    job: objectIdSchema,
  })
  .strict();

const updateApplicantStatusSchema = z
  .object({
    status: applicantStatusSchema,
  })
  .strict();

const analysisResultSchema = z
  .object({
    applicantName: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    experience: z.string().nullable(),
    aiAnalysis: z
      .object({
        summary: z.string(),
        skills: z.array(z.string()),
        experience: z.string(),
      })
      .strict(),
    matching: z
      .object({
        score: z.number().min(0).max(100),
        matchingSkills: z.array(z.string()),
        missingSkills: z.array(z.string()),
        explanation: z.string(),
      })
      .strict(),
  })
  .strict();

const getApplicantsQuerySchema = z
  .object({
    jobId: objectIdSchema.optional(),
    status: applicantStatusSchema.optional(),
    search: z.string().trim().min(1).optional(),
    sort: z.enum(['createdAt', 'score']).default('createdAt'),
    ...dateRangeQueryFields,
    previous: previousQueryField,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(8),
  })
  .strict()
  .refine(isValidDateRange, {
    path: ['max_date'],
    message: 'max_date must be the same as or later than min_date',
  });

export {
  createApplicantSchema,
  importApplicantSchema,
  updateApplicantStatusSchema,
  analysisResultSchema,
  getApplicantsQuerySchema,
};
