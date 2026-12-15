import Notification from '../models/notification.model.js';

function create(notificationData) {
  return Notification.create(notificationData);
}

function findAll({ userId, seen, skip, limit }) {
  const filter = { user: userId };
  if (seen !== undefined) {
    filter.seen = seen;
  }

  return Notification.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

function countAll({ userId, seen }) {
  const filter = { user: userId };
  if (seen !== undefined) {
    filter.seen = seen;
  }

  return Notification.countDocuments(filter);
}

function markReadById(userId, notificationId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { seen: true, readAt: new Date() } },
    { returnDocument: 'after', runValidators: true }
  );
}

function markAllRead(userId) {
  return Notification.updateMany(
    { user: userId, seen: { $ne: true } },
    { $set: { seen: true, readAt: new Date() } }
  );
}

function deleteById(userId, notificationId) {
  return Notification.findOneAndDelete({ _id: notificationId, user: userId });
}

function deleteAll(userId) {
  return Notification.deleteMany({ user: userId });
}

export {
  create,
  findAll,
  countAll,
  markReadById,
  markAllRead,
  deleteById,
  deleteAll,
};
