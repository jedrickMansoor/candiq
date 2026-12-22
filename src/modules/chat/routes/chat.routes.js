import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  createConversation,
  getAllConversations,
  getConversationById,
  sendMessage,
  deleteMessage,
  editMessage,
  updateConversationSettings,
  clearConversation,
  readAllConversationMessages,
} from '../controllers/chat.controller.js';
import {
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
} from '../validations/chat.validation.js';

const router = express.Router();

router.post(
  '/conversations',
  authenticate,
  validate(createConversationSchema),
  createConversation
);
router.get(
  '/conversations',
  authenticate,
  validate(paginationSchema, 'query'),
  getAllConversations
);
router.get(
  '/conversations/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(conversationMessagesPaginationSchema, 'query'),
  getConversationById
);
router.patch(
  '/conversations/:id/settings',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(conversationSettingsSchema),
  updateConversationSettings
);
router.delete(
  '/conversations/:id/clear',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  clearConversation
);
router.patch(
  '/conversations/:id/read-all',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  readAllConversationMessages
);
router.post(
  '/messages',
  authenticate,
  validate(sendMessageToUserSchema),
  sendMessage
);
router.post(
  '/messages/:conversationId',
  authenticate,
  validate(conversationIdParamSchema, 'params'),
  validate(sendMessageSchema),
  sendMessage
);
router.delete(
  '/messages/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(deleteMessageSchema),
  deleteMessage
);
router.patch(
  '/messages/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(editMessageSchema),
  editMessage
);


export default router;
