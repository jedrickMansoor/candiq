import { z } from 'zod';

const questionTypes = ['text', 'textarea', 'number', 'select', 'boolean'];

const createJobQuestionSchema = z
  .object({
    question: z.string().trim().min(1).max(500),
    type: z.enum(questionTypes),
    options: z.array(z.string().trim().min(1)).default([]),
    required: z.boolean().default(true),
    order: z.number().default(0),
  })
  .strict();

const updateJobQuestionSchema = z
  .object({
    question: z.string().trim().min(1).max(500).optional(),
    type: z.enum(questionTypes).optional(),
    options: z.array(z.string().trim().min(1)).optional(),
    required: z.boolean().optional(),
  })
  .strict()
  .refine((question) => Object.keys(question).length > 0, {
    message: 'At least one question field must be provided',
  });

export { createJobQuestionSchema, updateJobQuestionSchema };
