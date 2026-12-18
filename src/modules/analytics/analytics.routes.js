import express from 'express';
import authenticate from '../../middlewares/auth.middleware.js';
import { isAdmin, isHr } from '../../middlewares/role.middleware.js';
import validate from '../../middlewares/validate.middleware.js';
import { analyticsQuerySchema } from './analytics.validation.js';
import { getAnalytics } from './analytics.controller.js';

const router = express.Router();

router.get(
  '/admin',
  authenticate,
  isAdmin,
  validate(analyticsQuerySchema, 'query'),
  getAnalytics
);

router.get(
  '/hr',
  authenticate,
  isHr,
  validate(analyticsQuerySchema, 'query'),
  getAnalytics
);

export default router;
