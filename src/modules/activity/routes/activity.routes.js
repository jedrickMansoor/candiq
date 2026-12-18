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

// Both middleware and service check admin/hr role as requested
router.post("/", authenticate, isAdminAndHr, validate(createActivitySchema), createActivity);
router.get("/", authenticate, isAdminAndHr, validate(getActivitiesQuerySchema, "query"), getAllActivities);
router.delete("/", authenticate, isAdminAndHr, deleteAllActivities);
router.delete("/:id", authenticate, isAdminAndHr, deleteActivityById);

export default router;
