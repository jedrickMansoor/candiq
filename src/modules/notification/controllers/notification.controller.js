import * as notificationService from '../services/notification.service.js';

async function createNotification(req, res, next) {
  try {
    const notification = await notificationService.createNotification(
      req.user.id,
      req.body
    );
    res.status(201).json({
      message: 'Notification created successfully',
      notification,
    });
  } catch (error) {
    next(error);
  }
}

async function getAllNotifications(req, res, next) {
  try {
    const result = await notificationService.getAllNotifications(
      req.user.id,
      res.locals.validatedQuery
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function readSingleNotification(req, res, next) {
  try {
    const notification = await notificationService.readSingleNotification(
      req.user.id,
      req.params.id
    );
    res.json({
      message: 'Notification marked as read',
      notification,
    });
  } catch (error) {
    next(error);
  }
}

async function readAllNotifications(req, res, next) {
  try {
    const result = await notificationService.readAllNotifications(req.user.id);
    res.json({
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteSingleNotification(req, res, next) {
  try {
    await notificationService.deleteSingleNotification(
      req.user.id,
      req.params.id
    );
    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    next(error);
  }
}

async function deleteAllNotifications(req, res, next) {
  try {
    const result = await notificationService.deleteAllNotifications(req.user.id);
    res.json({
      message: 'All notifications deleted successfully',
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    next(error);
  }
}

export {
  createNotification,
  getAllNotifications,
  readSingleNotification,
  readAllNotifications,
  deleteSingleNotification,
  deleteAllNotifications,
};
