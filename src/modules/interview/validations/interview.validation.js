import { z } from 'zod';
import {
  dateRangeQueryFields,
  isValidDateRange,
  previousQueryField,
} from '../../../utils/date-range.utils.js';

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, 'Invalid ID');

const interviewStatusSchema = z.enum([
  'scheduled',
  'completed',
  'cancelled',
  'no_show',
]);

const interviewDetailsSchema = z
  .object({
    scheduledAt: z.coerce.date().nullable().optional(),
    location: z.string().trim().optional(),
    meetingLink: z.string().trim().optional(),
    notes: z.string().trim().optional(),
    duration: z.coerce.number().int().min(1).max(1440).optional(),
    timezone: z.string().trim().min(1).optional(),
  })
  .strict();

const createInterviewSchema = z
  .object({
    applicantId: objectIdSchema,
    jobId: objectIdSchema,
    scheduledAt: z.coerce.date().optional(),
    duration: z.coerce.number().int().min(1).max(1440).optional(),
    timezone: z.string().trim().min(1).optional(),
    interview: interviewDetailsSchema.optional(),
  })
  .strict();

const getInterviewsQuerySchema = z
  .object({
    jobId: objectIdSchema.optional(),
    status: interviewStatusSchema.optional(),
    search: z.string().trim().min(1).optional(),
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

const updateInterviewSchema = z
  .object({
    interview: interviewDetailsSchema,
  })
  .strict()
  .refine(({ interview }) => Object.keys(interview).length > 0, {
    message: 'At least one interview detail is required',
  });

const updateInterviewStatusSchema = z
  .object({
    status: interviewStatusSchema,
  })
  .strict();

export {
  createInterviewSchema,
  getInterviewsQuerySchema,
  updateInterviewSchema,
  updateInterviewStatusSchema,
};
