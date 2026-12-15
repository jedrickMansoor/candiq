import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, 'Invalid user ID');

const createEmploymentSchema = z
  .object({
    user: objectIdSchema,
    department: z.string().trim().nullable().optional(),
    designation: z.string().trim().nullable().optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'internship', 'remote'])
      .nullable()
      .optional(),
    joiningDate: z.coerce.date().nullable().optional(),
    salary: z.number().nullable().optional(),
    employmentStatus: z.enum(['active', 'on-leave', 'terminated']).optional(),
  })
  .strict();

const updateEmploymentSchema = z
  .object({
    userId: objectIdSchema,
    department: z.string().trim().nullable().optional(),
    designation: z.string().trim().nullable().optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'internship', 'remote'])
      .nullable()
      .optional(),
    joiningDate: z.coerce.date().nullable().optional(),
    salary: z.number().nullable().optional(),
    employmentStatus: z.enum(['active', 'on-leave', 'terminated']).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).some((field) => field !== 'userId'), {
    message: 'At least one employment field is required',
  });

export { createEmploymentSchema, updateEmploymentSchema };
