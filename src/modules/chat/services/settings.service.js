import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import ConversationSettings from '../models/conversation-settings.model.js';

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

function hasUser(ids, userId) {
  return ids.some((id) => id.toString() === userId.toString());
}

async function getConversationSettings(conversationId) {
  validateObjectId(conversationId, 'conversation ID');
  return ConversationSettings.findOne({ conversationId }).lean();
}

async function isUserBlocked(conversationId, userId) {
  validateObjectId(conversationId, 'conversation ID');
  validateObjectId(userId, 'user ID');
  const settings = await getConversationSettings(conversationId);
  return Boolean(settings && hasUser(settings.blockedUsers || [], userId));
}

async function isUserAllowedToMessage(conversationId, userId) {
  validateObjectId(conversationId, 'conversation ID');
  validateObjectId(userId, 'user ID');

  const [conversation, settings] = await Promise.all([
    Conversation.findById(conversationId).lean(),
    getConversationSettings(conversationId),
  ]);
  if (!conversation || !hasUser(conversation.participants || [], userId)) {
    return false;
  }
  if (settings && hasUser(settings.blockedUsers || [], userId)) {
    return false;
  }
  if (settings && hasUser(settings.restrictedUsers || [], userId)) {
    return false;
  }
  if (settings?.messagingPermission === 'only_admins') {
    const adminIds = [
      conversation.createdBy,
      ...(conversation.groupAdmins || []),
      ...(settings.admins || []),
    ];
    return hasUser(adminIds, userId);
  }
  return true;
}

async function assertCanManageSettings(conversationId, userId) {
  validateObjectId(conversationId, 'conversation ID');
  validateObjectId(userId, 'user ID');

  const [conversation, settings] = await Promise.all([
    Conversation.findById(conversationId).lean(),
    getConversationSettings(conversationId),
  ]);
  if (!conversation) {
    throw createError('Conversation not found', 404);
  }

  const adminIds = [
    conversation.createdBy,
    ...(conversation.groupAdmins || []),
    ...(settings?.admins || []),
  ];
  if (!hasUser(adminIds, userId)) {
    throw createError('Only conversation admins can update settings', 403);
  }
}

async function updateConversationSettings(conversationId, userId, updates) {
  await assertCanManageSettings(conversationId, userId);

  const setOnInsert = { conversationId };
  if (updates.admins === undefined) {
    setOnInsert.admins = [userId];
  }

  const settings = await ConversationSettings.findOneAndUpdate(
    { conversationId },
    {
      $set: updates,
      $setOnInsert: setOnInsert,
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).lean();

  return settings;
}

export {
  getConversationSettings,
  isUserBlocked,
  isUserAllowedToMessage,
  assertCanManageSettings,
  updateConversationSettings,
};
