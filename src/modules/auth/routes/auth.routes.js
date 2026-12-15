import express from 'express';
import {
  register,
  createHrUser,
  login,
  refresh,
  changePassword,
} from '../controllers/auth.controller.js';
import authenticate from '../../../middlewares/auth.middleware.js';
import { isAdmin, isManager } from '../../../middlewares/role.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
  createHrUserSchema,
} from '../validations/auth.validation.js';

const router = express.Router();

router.post('/register', validate(registerSchema), register);
router.post(
  '/create-hr',
  authenticate,
  isAdmin,
  validate(createHrUserSchema),
  createHrUser
);
router.post('/login', validate(loginSchema), login);
router.post('/refresh', validate(refreshSchema), refresh);
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  changePassword
);

export default router;
