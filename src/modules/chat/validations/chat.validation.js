import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[\da-f]{24}$/i, 'Invalid ID');

const attachmentSchema = z
  .object({
    url: z.string().url(),
    publicId: z.string().nullable().optional(),
    fileName: z.string().nullable().optional(),
    mimeType: z.string().nullable().optional(),
    size: z.number().min(0).nullable().optional(),
  })
  .strict();

const createConversationSchema = z
  .object({
    type: z.enum(['private', 'group']).default('private'),
    participants: z.array(objectIdSchema).min(1),
    groupName: z.string().trim().max(100).nullable().optional(),
    groupAvatar: z.string().nullable().optional(),
  })
  .strict()
  .refine(
    ({ type, participants }) =>
      type === 'group' || participants.length === 1,
    {
      message: 'A private conversation requires one other participant',
      path: ['participants'],
    }
  );

const sendMessageFieldsSchema = z.object({
  recipientId: objectIdSchema.optional(),
  content: z.string().trim().max(5000).default(''),
  type: z.enum(['text', 'image', 'video', 'audio', 'file']).default('text'),
  attachments: z.array(attachmentSchema).default([]),
  repliedTo: objectIdSchema.nullable().optional(),
});

const sendMessageSchema = sendMessageFieldsSchema
  .strict()
  .refine(
    ({ content, attachments }) => Boolean(content) || attachments.length > 0,
    {
      message: 'Message must contain text or an attachment',
      path: ['content'],
    }
  );

const sendMessageToUserSchema = sendMessageFieldsSchema
  .extend({
    recipientId: objectIdSchema,
  })
  .strict()
  .refine(
    ({ content, attachments }) => Boolean(content) || attachments.length > 0,
    {
      message: 'Message must contain text or an attachment',
      path: ['content'],
    }
  );

const editMessageSchema = z
  .object({
    content: z.string().trim().max(5000).optional(),
    type: z.enum(['text', 'image', 'video', 'audio', 'file']).optional(),
    attachments: z.array(attachmentSchema).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.content !== undefined ||
      value.type !== undefined ||
      value.attachments !== undefined,
    { message: 'At least one field is required' }
  );

const deleteMessageSchema = z
  .object({
    scope: z
      .enum(['for_me', 'for_all', 'for me', 'for all', 'me', 'all'])
      .optional(),
    deleteFor: z
      .enum(['for_me', 'for_all', 'for me', 'for all', 'me', 'all'])
      .optional(),
  })
  .strict()
  .refine((value) => !(value.scope && value.deleteFor), {
    message: 'Use either scope or deleteFor',
  });

const conversationSettingsSchema = z
  .object({
    restrictedUsers: z.array(objectIdSchema).optional(),
    blockedUsers: z.array(objectIdSchema).optional(),
    admins: z.array(objectIdSchema).optional(),
    messagingPermission: z.enum(['all', 'only_admins']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one setting is required',
  });

const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .strict();

const conversationMessagesPaginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .strict();

const objectIdParamSchema = z.object({
  id: objectIdSchema,
});

const conversationIdParamSchema = z.object({
  conversationId: objectIdSchema,
});

export {
  createConversationSchema,
  sendMessageSchema,
  sendMessageToUserSchema,
  editMessageSchema,
  deleteMessageSchema,
  conversationSettingsSchema,
  paginationSchema,
  conversationMessagesPaginationSchema,
  objectIdParamSchema,
  conversationIdParamSchema,
};
