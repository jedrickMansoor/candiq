import * as chatService from '../services/chat.service.js';
import * as messageService from '../services/message.service.js';

async function createConversation(req, res, next) {
  try {
    const conversation = await chatService.createConversation(
      req.user.id,
      req.body
    );
    res.status(201).json({ conversation });
  } catch (error) {
    next(error);
  }
}

async function getAllConversations(req, res, next) {
  try {
    const result = await chatService.getAllConversations(
      req.user.id,
      res.locals.validatedQuery
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function getConversationById(req, res, next) {
  try {
    const result = await chatService.getConversationById(
      req.user.id,
      req.params.id,
      res.locals.validatedQuery
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function sendMessage(req, res, next) {
  try {
    const { recipientId, content, type, attachments, repliedTo } = req.body;
    const message = await messageService.sendMessage(
      req.user.id,
      req.params.conversationId,
      { recipientId, content, type, attachments, repliedTo }
    );
    res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
}

async function deleteMessage(req, res, next) {
  try {
    const scope = req.body.scope ?? req.body.deleteFor;
    const message = await messageService.deleteMessage(
      req.user.id,
      req.params.id,
      scope
    );
    res.json({ message });
  } catch (error) {
    next(error);
  }
}

async function editMessage(req, res, next) {
  try {
    const message = await messageService.editMessage(
      req.user.id,
      req.params.id,
      req.body
    );
    res.json({ message });
  } catch (error) {
    next(error);
  }
}

async function updateConversationSettings(req, res, next) {
  try {
    const settings = await chatService.updateConversationSettings(
      req.user.id,
      req.params.id,
      req.body
    );
    res.json({ settings });
  } catch (error) {
    next(error);
  }
}

async function clearConversation(req, res, next) {
  try {
    const result = await chatService.clearConversation(
      req.user.id,
      req.params.id
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function readAllConversationMessages(req, res, next) {
  try {
    const result = await chatService.readAllConversationMessages(
      req.user.id,
      req.params.id
    );
    res.json({
      message: 'All conversation messages marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
}

export {
  createConversation,
  getAllConversations,
  getConversationById,
  sendMessage,
  deleteMessage,
  editMessage,
  updateConversationSettings,
  clearConversation,
  readAllConversationMessages,
};
