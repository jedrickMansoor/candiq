import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import {
  allowRoles,
  isAdminAndHr,
} from '../../../middlewares/role.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  createInterviewSchema,
  getInterviewsQuerySchema,
  updateInterviewSchema,
  updateInterviewStatusSchema,
} from '../validations/interview.validation.js';
import {
  createInterview,
  getAllInterviews,
  getInterviewScheduleCounts,
  getInterviewById,
  updateInterview,
  updateInterviewStatus,
  getInterviewStartUrl,
} from '../controllers/interview.controller.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  isAdminAndHr,
  validate(getInterviewsQuerySchema, 'query'),
  getAllInterviews
);
router.get('/counts', authenticate, isAdminAndHr, getInterviewScheduleCounts);
router.post(
  '/',
  authenticate,
  isAdminAndHr,
  validate(createInterviewSchema),
  createInterview
);
router.get(
  '/:id/start-url',
  authenticate,
  allowRoles('admin', 'manager', 'hr'),
  getInterviewStartUrl
);
router.get('/:id', authenticate, isAdminAndHr, getInterviewById);
router.patch(
  '/:id/status',
  authenticate,
  isAdminAndHr,
  validate(updateInterviewStatusSchema),
  updateInterviewStatus
);
router.patch(
  '/:id',
  authenticate,
  isAdminAndHr,
  validate(updateInterviewSchema),
  updateInterview
);

export default router;
