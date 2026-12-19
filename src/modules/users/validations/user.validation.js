import { z } from 'zod';

const updateProfileSchema = z
  .object({
    profilePicture: z.string().url().optional(),
    cv: z
      .object({
        url: z.string().url(),
        publicId: z.string().trim().min(1),
        originalName: z.string().trim().min(1),
      })
      .strict()
      .optional(),
    fullName: z.string().trim().min(1).optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    birthday: z.coerce.date().optional(),
    address: z.string().trim().min(1).optional(),
    summary: z.string().optional(),
  })
  .strict()
  .refine((profile) => Object.keys(profile).length > 0, {
    message: 'At least one profile field must be provided',
  });

const getUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(8),
    search: z.string().trim().min(1).optional(),
    role: z.enum(['admin', 'manager', 'hr', 'user']).optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'internship', 'remote'])
      .optional(),
  })
  .strict();

const updateUserRoleSchema = z
  .object({
    role: z.enum(['admin', 'manager', 'hr', 'user']),
  })
  .strict();

export { updateProfileSchema, getUsersQuerySchema, updateUserRoleSchema };
