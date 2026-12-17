import mongoose from 'mongoose';
import * as jobRepository from '../repositories/job.repository.js';
import * as jobQuestionRepository from '../repositories/job-question.repository.js';
import * as applicantRepository from '../../applicant/repositories/applicant.repository.js';
import { generateJobSummary } from './ai.service.js';
import { createDateRangeFilter } from '../../../utils/date-range.utils.js';

function validateJobId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Invalid job id');
    error.statusCode = 400;
    throw error;
  }
}

async function createJob(jobData, userId) {
  const summary = await generateJobSummary(jobData);

  return jobRepository.create({
    ...jobData,
    summary,
    createdBy: userId,
  });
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

async function updateJob(id, changes) {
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

  return job;
}

async function updateJobStatus(id, status) {
  validateJobId(id);
  await validateStatusTransition(id, status);

  const job = await jobRepository.updateById(id, { status });
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  return job;
}

async function getAllJobs({ page, limit, min_date, max_date }, user) {
  const skip = (page - 1) * limit;
  const createdAtRange =
    min_date || max_date
      ? createDateRangeFilter({ min_date, max_date })
      : undefined;
  const createdBy = user?.role === 'hr' ? user.id : undefined;
  const [jobs, total] = await Promise.all([
    jobRepository.findAll({ skip, limit, createdAtRange, createdBy }),
    jobRepository.countAll(createdAtRange, createdBy),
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

async function deleteJob(id) {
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

  return job;
}

export {
  createJob,
  updateJob,
  updateJobStatus,
  getAllJobs,
  getJobStats,
  getJobById,
  deleteJob,
};
