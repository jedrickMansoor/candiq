import { z } from 'zod';

const registerSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
  fullName: z.string().trim().min(1).optional(),
  department: z.string().trim().nullable().optional(),
  designation: z.string().trim().nullable().optional(),
  employmentType: z
    .enum(['full-time', 'part-time', 'contract', 'internship'])
    .nullable()
    .optional(),
  joiningDate: z.coerce.date().nullable().optional(),
  salary: z.number().nullable().optional(),
}).strict();

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const createHrUserSchema = z
  .object({
    email: z.string().trim().email(),
    fullName: z.string().trim().min(1),
    department: z.string().trim().nullable().optional(),
    designation: z.string().trim().nullable().optional(),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'internship'])
      .nullable()
      .optional(),
    joiningDate: z.coerce.date().nullable().optional(),
    salary: z.number().nullable().optional(),
  })
  .strict();

export {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
  createHrUserSchema,
};
