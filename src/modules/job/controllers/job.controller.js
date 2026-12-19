import * as jobService from '../services/job.service.js';
import { generateJobGoogleForm } from '../services/job-google-form.service.js';

async function createJob(req, res, next) {
  try {
    const job = await jobService.createJob(req.body, req.user.id);
    res.status(201).json({
      message: 'Job created successfully',
      job,
    });
  } catch (error) {
    next(error);
  }
}

async function createJobGoogleForm(req, res, next) {
  try {
    const googleForm = await generateJobGoogleForm(
      req.params.id,
      req.user.id
    );

    res.status(200).json({
      message: 'Google Form created and published successfully',
      googleForm,
    });
  } catch (error) {
    next(error);
  }
}

async function getJobGoogleFormResponses(req, res, next) {
  try {
    const responses = await jobService.getJobGoogleFormResponses(
      req.params.id,
      req.user.id
    );

    res.status(200).json({
      message: 'Google Form responses retrieved successfully',
      totalResponses: responses.length,
      responses,
    });
  } catch (error) {
    next(error);
  }
}

async function syncJobGoogleFormApplicants(req, res, next) {
  try {
    const result = await jobService.syncJobGoogleFormApplicants(
      req.params.id,
      req.user.id
    );

    res.status(200).json({
      message: 'Google Form applicants synchronized successfully',
      result,
    });
  } catch (error) {
    next(error);
  }
}

async function testGoogleDriveDownload(req, res, next) {
  try {
    const { fileId, fileName } = req.body || {};

    if (!fileId) {
      return res.status(400).json({
        message: 'Google Drive fileId is required',
      });
    }

    const result = await jobService.testGoogleDriveDownload(
      req.params.id,
      fileId,
      req.user.id,
      fileName
    );

    res.status(200).json({
      message: 'Google Drive CV uploaded to Cloudinary successfully',
      cv: result.cv,
      size: result.size,
    });
  } catch (error) {
    next(error);
  }
}

async function updateJob(req, res, next) {
  try {
    const job = await jobService.updateJob(req.params.id, req.body, req.user.id);
    res.json({
      message: 'Job updated successfully',
      job,
    });
  } catch (error) {
    next(error);
  }
}

async function updateJobStatus(req, res, next) {
  try {
    const { status } = req.body;
    const job = await jobService.updateJobStatus(req.params.id, status, req.user.id);
    res.json({
      message: 'Job status updated successfully',
      job,
    });
  } catch (error) {
    next(error);
  }
}

async function getAllJobs(req, res, next) {
  try {
    const result = await jobService.getAllJobs(res.locals.validatedQuery, req.user);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function getJobStats(req, res, next) {
  try {
    const stats = await jobService.getJobStats();
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

async function getJobStatusCounts(req, res, next) {
  try {
    const statusCounts = await jobService.getJobStatusCounts(req.user);
    res.json(statusCounts);
  } catch (error) {
    next(error);
  }
}

async function getJobById(req, res, next) {
  try {
    const job = await jobService.getJobById(req.params.id);
    res.json({ job });
  } catch (error) {
    next(error);
  }
}

async function deleteJob(req, res, next) {
  try {
    const job = await jobService.deleteJob(req.params.id, req.user.id);
    res.json({
      message: 'Job deleted successfully',
      job,
    });
  } catch (error) {
    next(error);
  }
}

export {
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
};

