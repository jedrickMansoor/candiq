import express from "express";
import authenticate from "../../../middlewares/auth.middleware.js";
import { isAdminAndHr } from "../../../middlewares/role.middleware.js";
import validate from "../../../middlewares/validate.middleware.js";
import {
  createJobSchema,
  updateJobSchema,
  paginationSchema,
  updateJobStatusSchema,
} from "../validations/job.validation.js";
import {
  createJob,
  createJobGoogleForm,
  getJobGoogleFormResponses,
  syncJobGoogleFormApplicants,
  testGoogleDriveDownload,
  updateJob,
  updateJobStatus,
  getAllJobs,
  getJobStats,
  getJobStatusCounts,
  getJobById,
  deleteJob,
} from "../controllers/job.controller.js";
import {
  createQuestion,
  updateQuestion,
  deleteQuestion,
} from "../controllers/job-question.controller.js";
import {
  createJobQuestionSchema,
  updateJobQuestionSchema,
} from "../validations/job-question.validation.js";

const router = express.Router();

router.get(
  "/",
  authenticate,
  isAdminAndHr,
  validate(paginationSchema, "query"),
  getAllJobs,
);
router.get("/stats", authenticate, isAdminAndHr, getJobStats);
router.get(
  "/status-counts",
  authenticate,
  isAdminAndHr,
  getJobStatusCounts,
);
router.get("/:id", getJobById);
router.post(
  "/",
  authenticate,
  isAdminAndHr,
  validate(createJobSchema),
  createJob,
);
router.post(
  "/:id/google-form",
  authenticate,
  isAdminAndHr,
  createJobGoogleForm,
);
router.get(
  "/:id/google-form/responses",
  authenticate,
  isAdminAndHr,
  getJobGoogleFormResponses,
);
router.post(
  "/:id/google-form/sync",
  authenticate,
  isAdminAndHr,
  syncJobGoogleFormApplicants,
);
router.post(
  "/:id/google-form/test-cv-download",
  authenticate,
  isAdminAndHr,
  testGoogleDriveDownload,
); // abc
router.patch(
  "/:id/status",
  authenticate,
  isAdminAndHr,
  validate(updateJobStatusSchema),
  updateJobStatus,
);
router.patch(
  "/:id",
  authenticate,
  isAdminAndHr,
  validate(updateJobSchema),
  updateJob,
);
router.delete("/:id", authenticate, isAdminAndHr, deleteJob);

// JOB QUESTIONS ROUTES
router.post(
  "/:id/question",
  authenticate,
  isAdminAndHr,
  validate(createJobQuestionSchema),
  createQuestion,
);
router.patch(
  "/:id/question/:questionId",
  authenticate,
  isAdminAndHr,
  validate(updateJobQuestionSchema),
  updateQuestion,
);
router.delete(
  "/:id/question/:questionId",
  authenticate,
  isAdminAndHr,
  deleteQuestion,
);

export default router;
