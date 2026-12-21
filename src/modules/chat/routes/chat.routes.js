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
} from '../controllers/chat.controller.js';
import {
  createConversationSchema,
  sendMessageSchema,
  sendMessageToUserSchema,
  editMessageSchema,
  deleteMessageSchema,
  conversationSettingsSchema,
  paginationSchema,
  objectIdParamSchema,
  conversationIdParamSchema,
} from '../validations/chat.validation.js';

const router = express.Router();

router.post(
  '/conversation',
  authenticate,
  validate(createConversationSchema),
  createConversation
);
router.get(
  '/getAllConverstions',
  authenticate,
  validate(paginationSchema, 'query'),
  getAllConversations
);
router.get(
  '/getAllConversations',
  authenticate,
  validate(paginationSchema, 'query'),
  getAllConversations
);
router.get(
  '/getConversationById/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  getConversationById
);
router.post(
  '/sendMessage',
  authenticate,
  validate(sendMessageToUserSchema),
  sendMessage
);
router.post(
  '/sendMessage/:conversationId',
  authenticate,
  validate(conversationIdParamSchema, 'params'),
  validate(sendMessageSchema),
  sendMessage
);
router.post(
  '/conversation/:conversationId/messages',
  authenticate,
  validate(conversationIdParamSchema, 'params'),
  validate(sendMessageSchema),
  sendMessage
);
router.delete(
  '/deleteMessage/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(deleteMessageSchema),
  deleteMessage
);
router.patch(
  '/editMessage/:id',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(editMessageSchema),
  editMessage
);
router.patch(
  '/conversation/:id/settings',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  validate(conversationSettingsSchema),
  updateConversationSettings
);
router.delete(
  '/conversation/:id/clear',
  authenticate,
  validate(objectIdParamSchema, 'params'),
  clearConversation
);

export default router;
