import { z } from 'zod';
import {
  dateRangeQueryFields,
  isValidDateRange,
} from '../../../utils/date-range.utils.js';

const salarySchema = z
  .object({
    min: z.number().min(0).optional(),
    max: z.number().min(0).optional(),
    currency: z.string().trim().min(1).default('PKR'),
  })
  .strict()
  .refine(
    ({ min, max }) => min === undefined || max === undefined || min <= max,
    { message: 'Salary minimum cannot exceed salary maximum' }
  );

const experienceSchema = z
  .object({
    min: z.number().min(0).default(0),
    max: z.number().min(0).optional(),
  })
  .strict()
  .refine(
    ({ min, max }) => max === undefined || min <= max,
    { message: 'Minimum experience cannot exceed maximum experience' }
  );

const createJobSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    description: z.string().trim().min(1),
    requirements: z.array(z.string().trim().min(1)).min(1),
    responsibilities: z.array(z.string().trim().min(1)).default([]),
    department: z.string().trim().min(1),
    employmentType: z.enum([
      'full-time',
      'part-time',
      'contract',
      'internship',
      'remote',
    ]),
    location: z.string().trim().min(1),
    salary: salarySchema.optional(),
    experience: experienceSchema.optional(),
    skills: z.array(z.string().trim().min(1)).default([]),
    vacancies: z.number().int().min(1).default(1),
    deadline: z.coerce.date(),
    status: z.enum(['draft', 'published', 'closed']).default('draft'),
  })
  .strict();

const salaryUpdateSchema = z
  .object({
    min: z.number().min(0).optional(),
    max: z.number().min(0).optional(),
    currency: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((salary) => Object.keys(salary).length > 0, {
    message: 'At least one salary field must be provided',
  })
  .refine(
    ({ min, max }) => min === undefined || max === undefined || min <= max,
    { message: 'Salary minimum cannot exceed salary maximum' }
  );

const experienceUpdateSchema = z
  .object({
    min: z.number().min(0).optional(),
    max: z.number().min(0).optional(),
  })
  .strict()
  .refine((experience) => Object.keys(experience).length > 0, {
    message: 'At least one experience field must be provided',
  })
  .refine(
    ({ min, max }) => min === undefined || max === undefined || min <= max,
    { message: 'Minimum experience cannot exceed maximum experience' }
  );

const updateJobSchema = z
  .object({
    title: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().min(1).optional(),
    requirements: z.array(z.string().trim().min(1)).min(1).optional(),
    responsibilities: z.array(z.string().trim().min(1)).optional(),
    department: z.string().trim().min(1).optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'internship', 'remote'])
      .optional(),
    location: z.string().trim().min(1).optional(),
    salary: salaryUpdateSchema.optional(),
    experience: experienceUpdateSchema.optional(),
    skills: z.array(z.string().trim().min(1)).optional(),
    vacancies: z.number().int().min(1).optional(),
    deadline: z.coerce.date().optional(),
    status: z.enum(['draft', 'published', 'closed']).optional(),
  })
  .strict()
  .refine((job) => Object.keys(job).length > 0, {
    message: 'At least one job field must be provided',
  });

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(8),
  status: z.enum(['draft', 'published', 'closed']).optional(),
  search: z.string().trim().min(1).optional(),
  sort: z.enum(['createdAt', 'name']).default('createdAt'),
  ...dateRangeQueryFields,
}).refine(isValidDateRange, {
  path: ['max_date'],
  message: 'max_date must be the same as or later than min_date',
});

const updateJobStatusSchema = z
  .object({
    status: z.enum(['draft', 'published', 'closed']),
  })
  .strict();

export {
  createJobSchema,
  updateJobSchema,
  paginationSchema,
  updateJobStatusSchema,
};
