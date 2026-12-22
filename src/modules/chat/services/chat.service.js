import mongoose from "mongoose";
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import ConversationSettings from "../models/conversation-settings.model.js";
import * as userRepository from "../../users/repositories/user.repository.js";
import * as profileRepository from "../../users/repositories/profile.repository.js";
import * as settingsService from "./settings.service.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateObjectId(id, label = "ID") {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label}`);
  }
}

function hasUser(ids, userId) {
  return ids.some((id) => id.toString() === userId.toString());
}

async function populateConversationParticipants(conversation, userId) {
  const participantIds = (conversation.participants || []).filter(
    (participantId) => participantId.toString() !== userId.toString(),
  );

  const participants = await Promise.all(
    participantIds.map(async (participantId) => {
      const profile = await profileRepository.findNameAndPictureByUserId(
        participantId,
      );
      return {
        id: participantId.toString(),
        profile: profile
          ? {
              fullName: profile.fullName || null,
              profilePicture: profile.profilePicture || null,
            }
          : null,
      };
    }),
  );

  return { ...conversation, participants };
}

async function populateLastMessage(conversation, userId) {
  if (!conversation.lastMessage) {
    return conversation;
  }

  const lastMessage = await Message.findById(conversation.lastMessage)
    .select("content senderId")
    .lean();

  return {
    ...conversation,
    lastMessage: lastMessage
      ? {
          id: lastMessage._id.toString(),
          content: lastMessage.content,
          mine: lastMessage.senderId.toString() === userId.toString(),
        }
      : null,
  };
}

async function assertConversationParticipant(conversationId, userId) {
  validateObjectId(conversationId, "conversation ID");
  validateObjectId(userId, "user ID");
  const conversation = await Conversation.findById(conversationId).lean();
  if (!conversation) {
    throw createError("Conversation not found", 404);
  }
  if (!hasUser(conversation.participants || [], userId)) {
    throw createError("You are not a participant in this conversation", 403);
  }
  return conversation;
}

async function createConversation(userId, payload) {

  validateObjectId(userId, "user ID");
  const participants = [...new Set([userId, ...(payload.participants || [])])];
  // Check if the conversation type is valid
  if (payload.type === "private" && participants.length !== 2) {
    throw createError("A private conversation requires one other participant");
  }
  // Check if the conversation type is valid
  if (payload.type === "group" && participants.length < 2) {
    throw createError(
      "A group conversation requires at least two participants",
    );
  }

  participants.forEach((id) => validateObjectId(id, "participant ID"));

  const conversation = await Conversation.create({
    type: payload.type,
    participants,
    groupName: payload.type === "group" ? payload.groupName : null,
    groupAvatar: payload.type === "group" ? payload.groupAvatar : null,
    groupAdmins: payload.type === "group" ? [userId] : [],
    createdBy: userId,
  });

  await ConversationSettings.create({
    conversationId: conversation._id,
    admins: [userId],
  });

  return conversation;
}


async function getOrCreatePrivateConversation(userId, recipientId) {
  validateObjectId(userId, "user ID");
  validateObjectId(recipientId, "recipient ID");
  if (userId.toString() === recipientId.toString()) {
    throw createError("You cannot create a conversation with yourself");
  }

  const existingConversation = await Conversation.findOne({
    type: "private",
    participants: {
      $all: [userId, recipientId],
      $size: 2,
    },
  }).lean();

  if (existingConversation) {
    await ConversationSettings.findOneAndUpdate(
      { conversationId: existingConversation._id },
      {
        $setOnInsert: {
          conversationId: existingConversation._id,
          admins: [existingConversation.createdBy],
        },
      },
      {
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );
    return existingConversation;
  }

  const conversation = await Conversation.create({
    type: "private",
    participants: [userId, recipientId],
    createdBy: userId,
  });

  await ConversationSettings.create({
    conversationId: conversation._id,
    admins: [userId],
  });

  return conversation;
}

async function getAllConversations(userId, { page = 1, limit = 30 } = {}) {
  validateObjectId(userId, "user ID");
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (safePage - 1) * safeLimit;

  const [conversations, total] = await Promise.all([
    Conversation.find({ participants: userId })
      .sort({ lastActivityAt: -1, createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Conversation.countDocuments({ participants: userId }),
  ]);

  const conversationsWithUnread = await Promise.all(
    conversations.map(async (conversation) => {
      const unreadMessageCount = await Message.countDocuments({
        conversationId: conversation._id,
        senderId: { $ne: userId },
        deleteFor: { $ne: userId },
        readBy: { $ne: userId },
      });
      const conversationWithParticipants =
        await populateConversationParticipants(conversation, userId);
      const conversationWithLastMessage = await populateLastMessage(
        conversationWithParticipants,
        userId,
      );
      return {
        ...conversationWithLastMessage,
        unreadMessageCount,
      };
    }),
  );

  return {
    conversations: conversationsWithUnread,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

async function createTeamChatsForUser(userId) {
  validateObjectId(userId, "user ID");

  const [teamUserIds, existingConversations] = await Promise.all([
    userRepository.findIdsByRoles(["admin", "manager", "hr"]),
    Conversation.find({
      type: "private",
      participants: userId,
    })
      .select("participants")
      .lean(),
  ]);

  const existingParticipantIds = new Set(
    existingConversations.flatMap((conversation) =>
      conversation.participants
        .filter((participantId) => participantId.toString() !== userId.toString())
        .map((participantId) => participantId.toString()),
    ),
  );

  const missingTeamUserIds = teamUserIds.filter(
    (teamUserId) =>
      teamUserId !== userId.toString() &&
      !existingParticipantIds.has(teamUserId),
  );

  await Promise.all(
    missingTeamUserIds.map((teamUserId) =>
      getOrCreatePrivateConversation(userId, teamUserId),
    ),
  );
}

async function hasExchangedMessage(userId, otherUserId) {
  validateObjectId(userId, "user ID");
  validateObjectId(otherUserId, "other user ID");

  const conversations = await Conversation.find({
    type: "private",
    participants: {
      $all: [userId, otherUserId],
      $size: 2,
    },
  })
    .select("_id")
    .lean();

  if (conversations.length === 0) {
    return false;
  }

  const message = await Message.findOne({
    conversationId: {
      $in: conversations.map((conversation) => conversation._id),
    },
  })
    .select("_id")
    .lean();

  return Boolean(message);
}

async function getConversationById(
  userId,
  conversationId,
  { page = 1, limit = 30 } = {},
) {
  const conversation = await assertConversationParticipant(
    conversationId,
    userId,
  );
  const conversationWithParticipants = await populateConversationParticipants(
    conversation,
    userId,
  );
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (safePage - 1) * safeLimit;
  const [messages, settings, totalMessages] = await Promise.all([
    Message.find({
      conversationId,
      deleteFor: { $ne: userId },
    })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    settingsService.getConversationSettings(conversationId),
    Message.countDocuments({
      conversationId,
      deleteFor: { $ne: userId },
    }),
  ]);

  return {
    conversation: conversationWithParticipants,
    settings,
    messages,
    messagePagination: {
      page: safePage,
      limit: safeLimit,
      total: totalMessages,
      totalPages: Math.ceil(totalMessages / safeLimit),
    },
  };
}

async function clearConversation(userId, conversationId) {
  await assertConversationParticipant(conversationId, userId);

  await Promise.all([
    Message.updateMany(
      { conversationId },
      { $addToSet: { deleteFor: userId } },
    ),
    Conversation.findByIdAndUpdate(conversationId, {
      $addToSet: { clearedFor: userId },
    }),
  ]);

  return { message: "Conversation cleared successfully" };
}

async function readAllConversationMessages(userId, conversationId) {
  await assertConversationParticipant(conversationId, userId);

  return Message.updateMany(
    {
      conversationId,
      readBy: { $ne: userId },
    },
    {
      $addToSet: { readBy: userId },
    },
  );
}

async function updateConversationSettings(userId, conversationId, updates) {
  return settingsService.updateConversationSettings(
    conversationId,
    userId,
    updates,
  );
}

export {
  assertConversationParticipant,
  createConversation,
  getOrCreatePrivateConversation,
  createTeamChatsForUser,
  hasExchangedMessage,
  getAllConversations,
  getConversationById,
  clearConversation,
  readAllConversationMessages,
  updateConversationSettings,
};
