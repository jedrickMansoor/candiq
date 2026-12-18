import * as activityService from "../services/activity.service.js";

async function createActivity(req, res, next) {
  try {
    const activity = await activityService.createActivity(req.user.id, req.body);
    res.status(201).json({ message: "Activity created successfully", activity });
  } catch (error) {
    next(error);
  }
}

async function getAllActivities(req, res, next) {
  try {
    const result = await activityService.getAllActivities(
      req.user.id,
      res.locals.validatedQuery || req.query
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function deleteActivityById(req, res, next) {
  try {
    const activity = await activityService.deleteActivityById(req.user.id, req.params.id);
    res.json({ message: "Activity deleted successfully", activity });
  } catch (error) {
    next(error);
  }
}

async function deleteAllActivities(req, res, next) {
  try {
    const result = await activityService.deleteAllActivities(req.user.id);
    res.json({ message: "All activities deleted successfully", ...result });
  } catch (error) {
    next(error);
  }
}

export { createActivity, getAllActivities, deleteActivityById, deleteAllActivities };
