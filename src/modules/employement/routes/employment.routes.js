import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import { isAdmin } from '../../../middlewares/role.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  createEmploymentSchema,
  updateEmploymentSchema,
} from '../validations/employment.validation.js';
import {
  createEmployment,
  updateEmployment,
} from '../controllers/employment.controller.js';

const router = express.Router();

router.post(
  '/',
  authenticate,
  isAdmin,
  validate(createEmploymentSchema),
  createEmployment
);
router.patch(
  '/',
  authenticate,
  isAdmin,
  validate(updateEmploymentSchema),
  updateEmployment
);

export default router;
