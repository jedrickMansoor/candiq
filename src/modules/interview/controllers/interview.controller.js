import * as interviewService from '../services/interview.service.js';

async function createInterview(req, res, next) {
  try {
    const interview = await interviewService.createInterview(req.body);
    res.status(201).json({
      message: 'Interview created successfully',
      interview,
    });
  } catch (error) {
    next(error);
  }
}

async function getAllInterviews(req, res, next) {
  try {
    const result = await interviewService.getAllInterviews(
      res.locals.validatedQuery
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function updateInterview(req, res, next) {
  try {
    const interview = await interviewService.updateInterview(
      req.params.id,
      req.body.interview
    );
    res.json({
      message: 'Interview updated successfully',
      interview,
    });
  } catch (error) {
    next(error);
  }
}

async function updateInterviewStatus(req, res, next) {
  try {
    const interview = await interviewService.updateInterviewStatus(
      req.params.id,
      req.body.status
    );
    res.json({
      message: 'Interview status updated successfully',
      interview,
    });
  } catch (error) {
    next(error);
  }
}

export {
  createInterview,
  getAllInterviews,
  updateInterview,
  updateInterviewStatus,
};
