import { z } from "zod";

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, "Invalid ID");

const sourceTypeSchema = z.enum(["job", "applicant", "interview", "user"]);
const actionSchema = z.enum([
  "created",
  "modified",
  "expired",
  "near-to-expire",
  "deleted",
  "sync",
  "new",
]);

const createActivitySchema = z
  .object({
    source: z
      .object({
        type: sourceTypeSchema,
        action: actionSchema,
        id: objectIdSchema,
      })
      .strict(),
    message: z.string().trim().min(1).max(500),
  })
  .strict();

const getActivitiesQuerySchema = z
  .object({
    type: sourceTypeSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(8),
  })
  .strict();

export { createActivitySchema, getActivitiesQuerySchema };
