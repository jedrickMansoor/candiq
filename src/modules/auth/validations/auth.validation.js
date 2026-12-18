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

const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email(),
    authenticatedAndForgot: z.boolean().optional().default(false),
  })
  .strict();

const verifyOtpSchema = z
  .object({
    verificationId: z.string().trim().min(1),
    otp: z.string().trim().length(6),
  })
  .strict();

const otpPasswordChangeSchema = z
  .object({
    email: z.string().trim().email(),
    newPassword: z.string().min(8),
  })
  .strict();

export {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
  createHrUserSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  otpPasswordChangeSchema,
};
