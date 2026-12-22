import mongoose from 'mongoose';
import Message from '../models/message.model.js';
import Conversation from '../models/conversation.model.js';
import {
  assertConversationParticipant,
  getOrCreatePrivateConversation,
} from './chat.service.js';
import * as settingsService from './settings.service.js';
import { EmitToUser } from '../../../socket/index.js';

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateObjectId(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label}`);
  }
}

function normalizeDeleteScope(scope) {
  if (!scope) return 'for_me';
  const normalized = scope.toLowerCase().replace(/[\s-]+/g, '_');
  if (['me', 'for_me'].includes(normalized)) return 'for_me';
  if (['all', 'for_all'].includes(normalized)) return 'for_all';
  throw createError('Delete scope must be "for me" or "for all"');
}

async function sendMessage(userId, conversationId, payload) {
  let resolvedConversationId = conversationId;
  if (!resolvedConversationId) {
    resolvedConversationId = (
      await getOrCreatePrivateConversation(userId, payload.recipientId)
    )._id;
  }

  validateObjectId(resolvedConversationId, 'conversation ID');
  const conversation = await assertConversationParticipant(
    resolvedConversationId,
    userId
  );

  const allowed = await settingsService.isUserAllowedToMessage(
    resolvedConversationId,
    userId
  );
  if (!allowed) {
    throw createError('You are not allowed to send messages in this conversation', 403);
  }

  if (payload.repliedTo) {
    validateObjectId(payload.repliedTo, 'replied-to message ID');
    const repliedToMessage = await Message.findOne({
      _id: payload.repliedTo,
      conversationId: resolvedConversationId,
    }).lean();
    if (!repliedToMessage) {
      throw createError(
        'Replied-to message not found in this conversation',
        404
      );
    }
  }

  const message = await Message.create({
    conversationId: resolvedConversationId,
    senderId: userId,
    content: payload.content,
    type: payload.type,
    attachments: payload.attachments,
    readBy: [userId],
    repliedTo: payload.repliedTo ?? null,
  });

  await Conversation.findByIdAndUpdate(resolvedConversationId, {
    $set: {
      lastMessage: message._id,
      lastActivityAt: message.createdAt,
      clearedFor: [],
    },
  });

  const newMessage = message.toObject();
  for (const recipientId of conversation.participants) {
    if (recipientId.toString() !== userId.toString()) {
      EmitToUser(newMessage, 'new:message', recipientId);
    }
  }

  return message;
}

async function deleteMessage(userId, messageId, scope) {
  validateObjectId(messageId, 'message ID');
  const message = await Message.findById(messageId).lean();
  if (!message) {
    throw createError('Message not found', 404);
  }
  const conversation = await assertConversationParticipant(
    message.conversationId,
    userId
  );

  const normalizedScope = normalizeDeleteScope(scope);
  const isSender = message.senderId.toString() === userId.toString();
  if (normalizedScope === 'for_all' && !isSender) {
    throw createError('Only the sender can delete a message for everyone', 403);
  }

  if (normalizedScope === 'for_all') {
    return Message.findByIdAndUpdate(
      messageId,
      {
        $addToSet: {
          deleteFor: {
            $each: conversation.participants,
          },
        },
      },
      { returnDocument: 'after', runValidators: true }
    );
  }

  return Message.findByIdAndUpdate(
    messageId,
    { $addToSet: { deleteFor: userId } },
    { returnDocument: 'after', runValidators: true }
  );
}

async function editMessage(userId, messageId, updates) {
  validateObjectId(messageId, 'message ID');
  const message = await Message.findById(messageId).lean();
  if (!message) {
    throw createError('Message not found', 404);
  }
  if (message.senderId.toString() !== userId.toString()) {
    throw createError('Only the sender can edit this message', 403);
  }
  const conversation = await Conversation.findById(
    message.conversationId
  ).lean();
  const deletedForEveryone = conversation?.participants.every((participantId) =>
    message.deleteFor.some(
      (deletedForId) =>
        deletedForId.toString() === participantId.toString()
    )
  );
  if (deletedForEveryone) {
    throw createError('Deleted messages cannot be edited', 400);
  }

  const content = updates.content ?? message.content;
  const attachments = updates.attachments ?? message.attachments;
  if (!content && !attachments.length) {
    throw createError('Message must contain text or an attachment');
  }

  const update = {
    $set: {
      isEdited: true,
      editedAt: new Date(),
    },
  };
  if (updates.content !== undefined) update.$set.content = updates.content;
  if (updates.attachments !== undefined) {
    update.$set.attachments = updates.attachments;
  }
  if (updates.type !== undefined) update.$set.type = updates.type;

  return Message.findByIdAndUpdate(messageId, update, {
    returnDocument: 'after',
    runValidators: true,
  });
}

export { sendMessage, deleteMessage, editMessage };
