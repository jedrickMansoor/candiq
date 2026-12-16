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
  uploadProfilePicture,
  getProfilePicture,
  getProfileCv,
  getProfile,
} from '../controllers/user.controller.js';
import uploadPdf from '../../../middlewares/uploadPdf.middleware.js';
import uploadImage from '../../../middlewares/uploadImage.middleware.js';

const router = express.Router();

router.get('/profile-picture', authenticate, getProfilePicture);
router.get('/cv', authenticate, getProfileCv);
router.get('/profile', authenticate, getProfile);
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
router.patch('/cv', authenticate, uploadPdf('cv'), uploadProfileCv);
router.patch(
  '/profile-picture',
  authenticate,
  uploadImage('profilePicture'),
  uploadProfilePicture
);
export default router;
