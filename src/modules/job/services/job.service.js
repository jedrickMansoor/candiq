import mongoose from 'mongoose';
import * as jobRepository from '../repositories/job.repository.js';
import * as jobQuestionRepository from '../repositories/job-question.repository.js';
import * as applicantRepository from '../../applicant/repositories/applicant.repository.js';
import { generateJobSummary } from './ai.service.js';
import { createDateRangeFilter } from '../../../utils/date-range.utils.js';
import {
  createGoogleFormForJob,
  getGoogleFormResponses,
  downloadGoogleDriveFile,
} from '../../google/services/googleForms.service.js';
import { uploadPdf as uploadPdfToCloudinary } from '../../../utils/cloudinary/uploadPdf.js';
import {
  syncGoogleFormApplicants,
} from '../../applicant/services/applicant.service.js';
import * as activityService from '../../activity/services/activity.service.js';

function validateJobId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Invalid job id');
    error.statusCode = 400;
    throw error;
  }
}

function invalidRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function createJob(jobData, userId) {
  const summary = await generateJobSummary(jobData);

  const job = await jobRepository.create({
    ...jobData,
    summary,
    createdBy: userId,
  });

  try {
    const actorName = await activityService.getActorName(userId);
    await activityService.logActivity({
      actorUserId: userId,
      source: { type: 'job', action: 'created', id: job._id },
      message: `${actorName} has created job "${job.title}"`,
    });
  } catch (error) {
    console.error('Activity log (job create) failed:', error.message);
  }

  return job;
}

async function createJobGoogleForm(jobId, userId) {
  validateJobId(jobId);

  // 1. Find the job.
  const job = await jobRepository.findById(jobId);

  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  // 2. Ensure the HR employee owns this job.
  if (job.createdBy.toString() !== userId.toString()) {
    const error = new Error(
      'You are not allowed to create a Google Form for this job'
    );
    error.statusCode = 403;
    throw error;
  }

  // 3. Prevent creating duplicate forms.
  if (job.googleForm?.isCreated) {
    const error = new Error(
      'A Google Form has already been created for this job'
    );
    error.statusCode = 409;
    throw error;
  }

  // 4. Get the job's application questions.
  const questions = await jobQuestionRepository.findByJobId(jobId);

  if (!questions.length) {
    const error = new Error(
      'Please add application questions before creating the Google Form'
    );
    error.statusCode = 400;
    throw error;
  }

  // 5. Create Google Form using this HR employee's Google account.
  const form = await createGoogleFormForJob({
    userId,
    job,
    questions,
  });

  // 6. Save Google Form details in the Job document.
  const updatedJob = await jobRepository.updateById(jobId, {
    googleForm: {
      formId: form.formId,
      formUrl: form.formUrl,
      isCreated: true,
      isPublished: false,
      createdAt: new Date(),
      applicantFieldMappings: form.applicantFieldMappings,
      questionMappings: form.questionMappings,
    },
  });

  return updatedJob;
}

async function getJobGoogleFormResponses(jobId, userId) {
  validateJobId(jobId);

  const job = await jobRepository.findById(jobId);

  if (!job) {
    const error = new Error("Job not found");
    error.statusCode = 404;
    throw error;
  }

  if (job.createdBy.toString() !== userId.toString()) {
    const error = new Error("You are not allowed to access these responses");
    error.statusCode = 403;
    throw error;
  }

  if (!job.googleForm?.isCreated || !job.googleForm?.formId) {
    const error = new Error("Google Form has not been created for this job");
    error.statusCode = 400;
    throw error;
  }

  const responses = await getGoogleFormResponses({
    userId,
    formId: job.googleForm.formId,
  });

  console.dir(responses, { depth: null });

  return responses;
}

async function syncJobGoogleFormApplicants(jobId, userId) {
  validateJobId(jobId);

  // 1. Find the job.
  const job = await jobRepository.findById(jobId);

  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  // 2. Ensure the HR employee owns this job.
  if (job.createdBy.toString() !== userId.toString()) {
    const error = new Error(
      'You are not allowed to synchronize applicants for this job'
    );
    error.statusCode = 403;
    throw error;
  }

  // 3. Ensure Google Form exists.
  if (!job.googleForm?.isCreated || !job.googleForm?.formId) {
    throw invalidRequest(
      'Google Form has not been created for this job'
    );
  }

  // 4. Ensure Google Form is published.
  if (!job.googleForm?.isPublished) {
    throw invalidRequest(
      'Google Form has not been published'
    );
  }

  // 5. Synchronize responses and create applicants.
  const result = await syncGoogleFormApplicants({
    job,
    userId,
  });

  await jobRepository.updateGoogleFormSyncHistory(
    job._id,
    result
  );

  try {
    if ((result?.imported || 0) > 0) {
      const actorName = await activityService.getActorName(userId);
      await activityService.logActivity({
        actorUserId: userId,
        source: { type: 'applicant', action: 'sync', id: job._id },
        message: `${actorName} has synced applicants for job "${job.title}" (${result.imported} imported, ${result.skipped} skipped, ${result.failed} failed)`,
      });
    }
  } catch (error) {
    console.error('Activity log (applicant sync) failed:', error.message);
  }

  return result;
}

async function testGoogleFormCVUpload({
  jobId,
  userId,
  fileId,
  fileName,
}) {
  validateJobId(jobId);

  const job = await jobRepository.findById(jobId);

  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  if (job.createdBy.toString() !== userId.toString()) {
    const error = new Error('You are not allowed to access this job');
    error.statusCode = 403;
    throw error;
  }

  const downloadedFile = await downloadGoogleDriveFile({
    userId,
    fileId,
  });

  if (downloadedFile.mimeType !== 'application/pdf') {
    throw invalidRequest('Only PDF CV files are supported');
  }

  const cv = await uploadPdfToCloudinary({
    buffer: downloadedFile.buffer,
    originalName: fileName || 'applicant-cv.pdf',
  });

  return {
    cv,
    size: downloadedFile.size,
  };
}

async function testGoogleDriveDownload(jobId, fileId, userId, fileName) {
  return testGoogleFormCVUpload({ jobId, userId, fileId, fileName });
}

async function validateStatusTransition(id, nextStatus) {
  const currentJob = await jobRepository.findById(id);
  if (!currentJob) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  if (
    nextStatus === 'draft' &&
    (currentJob.status === 'published' || currentJob.status === 'closed')
  ) {
    const error = new Error(
      `A ${currentJob.status} job cannot be changed to draft`
    );
    error.statusCode = 400;
    throw error;
  }
}

async function updateJob(id, changes, actorUserId) {
  validateJobId(id);

  if (changes.status) {
    await validateStatusTransition(id, changes.status);
  }

  const job = await jobRepository.updateById(id, changes);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  if (actorUserId) {
    try {
      const actorName = await activityService.getActorName(actorUserId);
      const action = changes.status ? 'modified' : 'modified';
      await activityService.logActivity({
        actorUserId,
        source: { type: 'job', action, id: job._id },
        message: `${actorName} has modified job "${job.title}"`,
      });
    } catch (error) {
      console.error('Activity log (job update) failed:', error.message);
    }
  }

  return job;
}

async function updateJobStatus(id, status, actorUserId) {
  validateJobId(id);
  await validateStatusTransition(id, status);

  const job = await jobRepository.updateById(id, { status });
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  if (actorUserId) {
    try {
      const actorName = await activityService.getActorName(actorUserId);
      await activityService.logActivity({
        actorUserId,
        source: { type: 'job', action: 'modified', id: job._id },
        message: `${actorName} has changed job "${job.title}" status to ${status}`,
      });
    } catch (error) {
      console.error('Activity log (job status update) failed:', error.message);
    }
  }

  return job;
}

async function getAllJobs(
  { page, limit, min_date, max_date, status, search, sort },
  user
) {
  const skip = (page - 1) * limit;
  const createdAtRange =
    min_date || max_date
      ? createDateRangeFilter({ min_date, max_date })
      : undefined;
  const createdBy = user?.role === 'hr' ? user.id : undefined;
  const [jobs, total] = await Promise.all([
    jobRepository.findAll({
      skip,
      limit,
      createdAtRange,
      createdBy,
      status,
      search,
      sort,
    }),
    jobRepository.countAll({ createdAtRange, createdBy, status, search }),
  ]);
  const questions = jobs.length
    ? await jobQuestionRepository.findByJobIds(jobs.map((job) => job._id))
    : [];
  const questionsByJob = new Map();

  for (const question of questions) {
    const jobId = question.job.toString();
    const jobQuestions = questionsByJob.get(jobId) ?? [];
    jobQuestions.push(question);
    questionsByJob.set(jobId, jobQuestions);
  }

  return {
    jobs: jobs.map((job) => ({
      ...job,
      questions: questionsByJob.get(job._id.toString()) ?? [],
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getJobStats() {
  const [totalJobs, publishedJobs, closedJobs, total_applicants] =
    await Promise.all([
      jobRepository.countAll(),
      jobRepository.countByStatus('published'),
      jobRepository.countByStatus('closed'),
      applicantRepository.countAll({}),
    ]);

  return { totalJobs, publishedJobs, closedJobs, total_applicants };
}

async function getJobStatusCounts(user) {
  const createdBy = user?.role === 'hr' ? user.id : undefined;
  const statusCounts = await jobRepository.countByStatuses(createdBy);
  return Object.fromEntries(
    ['draft', 'published', 'closed'].map((status) => [
      status,
      statusCounts.get(status) ?? 0,
    ])
  );
}

async function getJobById(id) {
  validateJobId(id);

  const job = await jobRepository.findById(id);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  const questions = await jobQuestionRepository.findByJobId(id);
  return { ...job, questions };
}

async function deleteJob(id, actorUserId) {
  validateJobId(id);

  const session = await mongoose.startSession();
  let job;

  try {
    await session.withTransaction(async () => {
      job = await jobRepository.deleteById(id, session);
      if (!job) {
        const error = new Error('Job not found');
        error.statusCode = 404;
        throw error;
      }

      await jobQuestionRepository.deleteByJobId(id, session);
    });
  } finally {
    await session.endSession();
  }

  if (actorUserId && job) {
    try {
      const actorName = await activityService.getActorName(actorUserId);
      await activityService.logActivity({
        actorUserId,
        source: { type: 'job', action: 'deleted', id: job._id },
        message: `${actorName} has deleted job "${job.title}"`,
      });
    } catch (error) {
      console.error('Activity log (job delete) failed:', error.message);
    }
  }

  return job;
}

export {
  createJob,
  createJobGoogleForm,
  getJobGoogleFormResponses,
  syncJobGoogleFormApplicants,
  testGoogleDriveDownload,
  testGoogleFormCVUpload,
  updateJob,
  updateJobStatus,
  getAllJobs,
  getJobStats,
  getJobStatusCounts,
  getJobById,
  deleteJob,
};
