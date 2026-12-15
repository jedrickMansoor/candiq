import mongoose from "mongoose";
import * as notificationRepository from "../repositories/notification.repository.js";
import * as userService from "../../users/services/user.service.js";
import { EmitToUser, isUserOnline } from "../../../socket/index.js";

function validateUserId(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    const error = new Error("Authenticated user ID is invalid");
    error.statusCode = 401;
    throw error;
  }
}

function validateNotificationId(notificationId) {
  if (!mongoose.isValidObjectId(notificationId)) {
    const error = new Error("Invalid notification ID");
    error.statusCode = 400;
    throw error;
  }
}

function notFoundError() {
  const error = new Error("Notification not found");
  error.statusCode = 404;
  return error;
}

// CREATE NOTIFICATION
async function createNotification(userId, notificationData) {
  validateUserId(userId);

  const { senderType, sender, ...notificationDetails } = notificationData;
  const notification = await notificationRepository.create({
    ...notificationDetails,
    sender: sender ?? null,
    senderType,
    source: senderType === "system" ? null : notificationDetails.source,
  });

  const notificationDataWithSender = notification.toObject();
  notificationDataWithSender.sender = await userService.getSenderWithProfile(
    notificationDataWithSender.sender
  );

  return notificationDataWithSender;
}

async function notifyAdminsAndHr(notificationData) {
  const [adminIds, hrIds] = await Promise.all([
    userService.fetchAllAdminsId(),
    userService.fetchAllHrId(),
  ]);
  const notifications = [];

  for (const adminId of adminIds) {
    const notification = await createNotification(notificationData.sender, {
      ...notificationData,
      user: adminId,
      senderType: "user",
    });
    notifications.push(notification);
    EmitToUser(notification, "new:notification", adminId);
  }

  for (const hrId of hrIds) {
    if (isUserOnline(hrId)) {
      const notification = {
        ...notificationData,
        user: hrId,
        sender: await userService.getSenderWithProfile(notificationData.sender),
        senderType: "user",
        seen: false,
        readAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      EmitToUser(notification, "new:notification", hrId);
      continue;
    }

    notifications.push(
      await createNotification(notificationData.sender, {
        ...notificationData,
        user: hrId,
        senderType: "user",
      })
    );
  }

  return notifications;
}

// GET ALL NOTIFICATIONS
async function getAllNotifications(userId, { seen, page, limit }) {
  validateUserId(userId);

  const skip = (page - 1) * limit;
  const filter = { userId, seen };
  const [notifications, total] = await Promise.all([
    notificationRepository.findAll({ ...filter, skip, limit }),
    notificationRepository.countAll(filter),
  ]);
  const notificationsWithSender = await Promise.all(
    notifications.map(async (notification) => ({
      ...notification,
      sender: await userService.getSenderWithProfile(notification.sender),
    }))
  );

  return {
    notifications: notificationsWithSender,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function readSingleNotification(userId, notificationId) {
  validateUserId(userId);
  validateNotificationId(notificationId);

  const notification = await notificationRepository.markReadById(
    userId,
    notificationId,
  );
  if (!notification) {
    throw notFoundError();
  }

  return notification;
}

async function readAllNotifications(userId) {
  validateUserId(userId);
  return notificationRepository.markAllRead(userId);
}

async function deleteSingleNotification(userId, notificationId) {
  validateUserId(userId);
  validateNotificationId(notificationId);

  const notification = await notificationRepository.deleteById(
    userId,
    notificationId,
  );
  if (!notification) {
    throw notFoundError();
  }
}

async function deleteAllNotifications(userId) {
  validateUserId(userId);
  return notificationRepository.deleteAll(userId);
}

export {
  createNotification,
  notifyAdminsAndHr,
  getAllNotifications,
  readSingleNotification,
  readAllNotifications,
  deleteSingleNotification,
  deleteAllNotifications,
};
