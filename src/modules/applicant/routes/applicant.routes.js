import express from 'express';
import validate from '../../../middlewares/validate.middleware.js';
import authenticateApplicant from '../../../middlewares/authenticate-applicant.middleware.js';
import {
  createApplicantSchema,
  getApplicantsQuerySchema,
  updateApplicantStatusSchema,
} from '../validations/applicant.validation.js';
import {
  createApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicantStatus,
} from '../controllers/applicant.controller.js';
import authenticate from '../../../middlewares/auth.middleware.js';
import { isAdminAndHr } from '../../../middlewares/role.middleware.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  isAdminAndHr,
  validate(getApplicantsQuerySchema, 'query'),
  getAllApplicants
);
router.get('/:id', authenticate, isAdminAndHr, getApplicantById);
router.patch(
  '/:id/status',
  authenticate,
  isAdminAndHr,
  validate(updateApplicantStatusSchema),
  updateApplicantStatus
);
router.post(
  '/',
  validate(createApplicantSchema),
  authenticateApplicant,
  createApplicant
);

export default router;
