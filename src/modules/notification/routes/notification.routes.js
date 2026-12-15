import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  createNotificationSchema,
  getNotificationsQuerySchema,
} from '../validations/notification.validation.js';
import {
  createNotification,
  getAllNotifications,
  readSingleNotification,
  readAllNotifications,
  deleteSingleNotification,
  deleteAllNotifications,
} from '../controllers/notification.controller.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  validate(getNotificationsQuerySchema, 'query'),
  getAllNotifications
);
router.post(
  '/',
  authenticate,
  validate(createNotificationSchema),
  createNotification
);
router.patch('/read-all', authenticate, readAllNotifications);
router.patch('/:id/read', authenticate, readSingleNotification);
router.delete('/', authenticate, deleteAllNotifications);
router.delete('/:id', authenticate, deleteSingleNotification);

export default router;
