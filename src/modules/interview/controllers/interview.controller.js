import * as interviewService from '../services/interview.service.js';

async function createInterview(req, res, next) {
  try {
    const interview = await interviewService.createInterview(
      req.user.id,
      req.body
    );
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
      res.locals.validatedQuery,
      req.user
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function getInterviewScheduleCounts(req, res, next) {
  try {
    const counts = await interviewService.getInterviewScheduleCounts(req.user);
    res.json(counts);
  } catch (error) {
    next(error);
  }
}

async function getInterviewById(req, res, next) {
  try {
    const interview = await interviewService.getInterviewById(req.params.id);
    res.json({ interview });
  } catch (error) {
    next(error);
  }
}

async function updateInterview(req, res, next) {
  try {
    const interview = await interviewService.updateInterview(
      req.params.id,
      req.user.id,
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
      req.user.id,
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

async function getInterviewStartUrl(req, res, next) {
  try {
    const result = await interviewService.getInterviewStartUrl(
      req.params.id,
      req.user.id
    );

    res.json({
      message: 'Interview start URL retrieved successfully',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export {
  createInterview,
  getAllInterviews,
  getInterviewScheduleCounts,
  getInterviewById,
  updateInterview,
  updateInterviewStatus,
  getInterviewStartUrl,
};
