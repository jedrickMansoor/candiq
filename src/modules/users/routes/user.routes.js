import express from 'express';
import authenticate from '../../../middlewares/auth.middleware.js';
import { isAdmin } from '../../../middlewares/role.middleware.js';
import validate from '../../../middlewares/validate.middleware.js';
import {
  getUsersQuerySchema,
  updateUserRoleSchema,
  updateProfileSchema,
} from '../validations/user.validation.js';
import {
  getUser,
  getUsers,
  updateUserRole,
  updateProfile,
  uploadProfileCv,
} from '../controllers/user.controller.js';
import uploadPdf from '../../../middlewares/uploadPdf.middleware.js';

const router = express.Router();

router.get('/:id', authenticate, isAdmin, getUser);
router.get(
  '/',
  authenticate,
  isAdmin,
  validate(getUsersQuerySchema, 'query'),
  getUsers
);
router.patch(
  '/:id/role',
  authenticate,
  isAdmin,
  validate(updateUserRoleSchema),
  updateUserRole
);
router.patch(
  '/profile',
  authenticate,
  validate(updateProfileSchema),
  updateProfile
);
router.patch(
  '/profile/cv',
  authenticate,
  uploadPdf('cv'),
  uploadProfileCv
);

export default router;
