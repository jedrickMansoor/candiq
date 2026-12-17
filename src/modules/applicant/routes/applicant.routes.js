import express from 'express';
import validate from '../../../middlewares/validate.middleware.js';
import authenticateApplicant from '../../../middlewares/authenticate-applicant.middleware.js';
import {
  createApplicantSchema,
  importApplicantSchema,
  getApplicantsQuerySchema,
  updateApplicantStatusSchema,
} from '../validations/applicant.validation.js';
import {
  createApplicant,
  importApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicantStatus,
} from '../controllers/applicant.controller.js';
import authenticate from '../../../middlewares/auth.middleware.js';
import { isAdminAndHr } from '../../../middlewares/role.middleware.js';
import uploadPdf from '../../../middlewares/uploadPdf.middleware.js';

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
  '/import',
  authenticate,
  isAdminAndHr,
  uploadPdf('cv'),
  validate(importApplicantSchema),
  importApplicant
);
router.post(
  '/',
  validate(createApplicantSchema),
  authenticateApplicant,
  createApplicant
);

export default router;
