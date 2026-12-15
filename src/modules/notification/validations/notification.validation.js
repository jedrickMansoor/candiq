import { z } from "zod";

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, "Invalid ID");

const notificationTypeSchema = z.enum([
  "job",
  "application",
  "interview",
  "employee",
  "system",
  "general",
]);

const notificationPrioritySchema = z.enum(["low", "normal", "high", "urgent"]);

const notificationSourceSchema = z
  .object({
    id: objectIdSchema.nullable().optional(),
    type: z
      .enum(["job", "applicant", "employee", "interview"])
      .nullable()
      .optional(),
  })
  .strict();

const createNotificationSchema = z
  .object({
    user: objectIdSchema,
    sender: objectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(150),
    message: z.string().trim().min(1).max(500),
    senderType: z.enum(["system", "user"]).default("user"),
    type: notificationTypeSchema.optional(),
    priority: notificationPrioritySchema.optional(),
    source: notificationSourceSchema.nullable().optional(),
  })
  .strict()
  .refine(
    ({ senderType, sender }) => senderType === "system" || sender != null,
    {
      message: "Sender is required for user notifications",
      path: ["sender"],
    }
  )
  .refine(
    ({ senderType, source }) =>
      senderType === "system" ? source == null : source != null,
    {
      message:
        "Source is required for user notifications and must be null for system notifications",
      path: ["source"],
    }
  );

const getNotificationsQuerySchema = z
  .object({
    seen: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(8),
  })
  .strict();

export { createNotificationSchema, getNotificationsQuerySchema };
