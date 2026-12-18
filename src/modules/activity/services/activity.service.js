import mongoose from "mongoose";
import * as activityRepository from "../repositories/activity.repository.js";
import * as userRepository from "../../users/repositories/user.repository.js";
import * as profileRepository from "../../users/repositories/profile.repository.js";
import { EmitToUser, isUserOnline } from "../../../socket/index.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateObjectId(id, label = "id") {
  if (!mongoose.isValidObjectId(id)) {
    throw createError(`Invalid ${label}`);
  }
}

async function getActorName(userId) {
  const [user, profile] = await Promise.all([
    userRepository.findById(userId),
    profileRepository.findByUserId(userId),
  ]);
  if (!user) return "Unknown User";
  return profile?.fullName?.trim() || user.email || "Unknown User";
}

async function assertAdminOrHr(userId) {
  validateObjectId(userId, "user ID");
  const user = await userRepository.findById(userId);
  if (!user) throw createError("User not found", 404);
  if (!["admin", "hr"].includes(user.role)) {
    throw createError("Only admin or HR can perform this action", 403);
  }
  return user;
}

async function getAdminIds() {
  return userRepository.findIdsByRoles(["admin"]);
}

async function emitActivityToOnlineAdmins(activityObj) {
  const adminIds = await getAdminIds();
  for (const adminId of adminIds) {
    if (isUserOnline(adminId)) {
      EmitToUser(activityObj, "new:activity", adminId);
    }
  }
}

// Internal logger (used by system flows). Stores activity always; emits to online admins.
async function logActivity({ actorUserId, source, message }) {
  validateObjectId(actorUserId, "user ID");
  validateObjectId(source?.id, "source id");
  if (!source?.type || !source?.action) {
    throw createError("source.type and source.action are required");
  }
  if (!message || !String(message).trim()) {
    throw createError("message is required");
  }

  const activity = await activityRepository.create({
    userId: actorUserId,
    source: {
      type: source.type,
      action: source.action,
      id: source.id,
    },
    message: String(message).trim(),
  });

  const activityObj = activity.toObject();
  await emitActivityToOnlineAdmins(activityObj);
  return activityObj;
}

// API-facing create: any authenticated user can create an activity.
async function createActivity(actorUserId, payload) {
  validateObjectId(actorUserId, "user ID");
  const actor = await userRepository.findById(actorUserId);
  if (!actor) throw createError("User not found", 404);

  return logActivity({
    actorUserId,
    source: payload.source,
    message: payload.message,
  });
}

async function getAllActivities(requestingUserId, { type, page = 1, limit = 8 } = {}) {
  await assertAdminOrHr(requestingUserId);

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 8));
  const skip = (safePage - 1) * safeLimit;
  const filter = {};
  if (type) filter["source.type"] = type;

  const [activities, total] = await Promise.all([
    activityRepository.findAll({ filter, skip, limit: safeLimit }),
    activityRepository.countAll(filter),
  ]);

  return {
    activities,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

async function deleteActivityById(requestingUserId, activityId) {
  await assertAdminOrHr(requestingUserId);
  validateObjectId(activityId, "activity ID");
  const deleted = await activityRepository.deleteById(activityId);
  if (!deleted) throw createError("Activity not found", 404);
  return deleted;
}

async function deleteAllActivities(requestingUserId) {
  await assertAdminOrHr(requestingUserId);
  const result = await activityRepository.deleteAll();
  return { deletedCount: result.deletedCount || 0 };
}

export {
  createActivity,
  logActivity,
  getActorName,
  getAllActivities,
  deleteActivityById,
  deleteAllActivities,
};
