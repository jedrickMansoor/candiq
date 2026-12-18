import express from "express";
import authenticate from "../../../middlewares/auth.middleware.js";
import { isAdminAndHr } from "../../../middlewares/role.middleware.js";
import validate from "../../../middlewares/validate.middleware.js";
import { createActivitySchema, getActivitiesQuerySchema } from "../validations/activity.validation.js";
import {
  createActivity,
  getAllActivities,
  deleteActivityById,
  deleteAllActivities,
} from "../controllers/activity.controller.js";

const router = express.Router();

// Everyone (authenticated) can create activity; only admin/HR can fetch/delete
router.post("/", authenticate, validate(createActivitySchema), createActivity);
router.get("/", authenticate, isAdminAndHr, validate(getActivitiesQuerySchema, "query"), getAllActivities);
router.delete("/", authenticate, isAdminAndHr, deleteAllActivities);
router.delete("/:id", authenticate, isAdminAndHr, deleteActivityById);

export default router;
