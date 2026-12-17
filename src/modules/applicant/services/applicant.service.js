import mongoose from 'mongoose';
import * as applicantRepository from '../repositories/applicant.repository.js';
import * as jobRepository from '../../job/repositories/job.repository.js';
import * as profileRepository from '../../users/repositories/profile.repository.js';
import { analyzeApplicantCV } from './ai.service.js';
import { uploadPdf as uploadPdfToCloudinary } from '../../../utils/cloudinary/uploadPdf.js';
import { sendEmail } from '../../../services/email.service.js';
import { shortlistedEmailTemplate } from '../../../templates/emails/index.js';
import { createDateRangeFilterWithPrevious } from '../../../utils/date-range.utils.js';

function invalidRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function createApplicant(applicantData, userId) {
  const { type, job: jobId, answers = [] } = applicantData;

  if (!mongoose.isValidObjectId(jobId)) {
    throw invalidRequest('Invalid job id');
  }

  const job = await jobRepository.findById(jobId);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  const questionIds = answers.map(({ question }) => question);
  if (new Set(questionIds).size !== questionIds.length) {
    throw invalidRequest('Each job question can only be answered once');
  }

  if (questionIds.length) {
    const matchingQuestions = await applicantRepository.countQuestionsForJob(
      jobId,
      questionIds
    );
    if (matchingQuestions !== questionIds.length) {
      throw invalidRequest('One or more questions do not belong to this job');
    }
  }

  let applicantId = null;
  let cv = applicantData.cv;

  if (type === 'platform') {
    if (!userId || !mongoose.isValidObjectId(userId)) {
      const error = new Error('Authentication is required for platform applications');
      error.statusCode = 401;
      throw error;
    }

    applicantId = userId;
    const profile = await profileRepository.findByUserId(userId);
    if (!profile) {
      const error = new Error('Applicant profile not found');
      error.statusCode = 404;
      throw error;
    }

    if (!profile.cv?.url) {
      throw invalidRequest('Upload a CV to your profile before applying');
    }

    cv = profile.cv;
  }

  const applicant = await applicantRepository.create({
    ...applicantData,
    type,
    job: jobId,
    applicant: applicantId,
    cv,
    answers,
    processingStatus: 'processing',
    reviewedBy: null,
    reviewedAt: null,
  });

  try {
    const analysis = await analyzeApplicantCV({
      cvUrl: applicant.cv.url,
      job,
    });

    applicant.applicantName = analysis.applicantName;
    applicant.email = analysis.email;
    applicant.phone = analysis.phone;
    applicant.experience = analysis.experience;
    applicant.aiAnalysis = analysis.aiAnalysis;
    applicant.matching = analysis.matching;
    applicant.processingStatus = 'completed';
  } catch (error) {
    applicant.processingStatus = 'failed';
    console.error(
      `Applicant analysis failed for ${applicant._id}:`,
      error.message
    );
  }

  return applicant.save();
}

async function importApplicant(applicantData, file) {
  const { job: jobId } = applicantData;
  if (!mongoose.isValidObjectId(jobId)) {
    throw invalidRequest('Invalid job id');
  }
  if (!file) {
    throw invalidRequest('A PDF file must be provided in the cv field');
  }

  const job = await jobRepository.findById(jobId);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  const cv = await uploadPdfToCloudinary(file);
  let analysis = null;
  let processingStatus = 'completed';
  try {
    analysis = await analyzeApplicantCV({ cvUrl: cv.url, job });
  } catch (error) {
    processingStatus = 'failed';
    console.error('Imported applicant analysis failed:', error.message);
  }

  return applicantRepository.create({
    type: 'hr_imported',
    job: jobId,
    applicant: null,
    cv,
    applicantName: analysis?.applicantName ?? null,
    email: analysis?.email ?? null,
    phone: analysis?.phone ?? null,
    experience: analysis?.experience ?? null,
    aiAnalysis: analysis?.aiAnalysis,
    matching: analysis?.matching,
    answers: [],
    processingStatus,
    status: 'pending',
    reviewedBy: null,
    reviewedAt: null,
  });
}

async function getAllApplicants({
  jobId,
  status,
  search,
  sort,
  min_date,
  max_date,
  previous,
  page,
  limit,
}, user) {
  const skip = (page - 1) * limit;
  const jobIds = user?.role === 'hr'
    ? await jobRepository.findIdsByCreator(user.id)
    : undefined;
  const createdAtRange = createDateRangeFilterWithPrevious({
    min_date,
    max_date,
    previous,
  });
  const [applicants, total] = await Promise.all([
    applicantRepository.findAll({
      jobId,
      jobIds,
      status,
      search,
      createdAtRange,
      sort,
      skip,
      limit,
    }),
    applicantRepository.countAll({
      jobId,
      jobIds,
      status,
      search,
      createdAtRange,
    }),
  ]);

  return {
    applicants,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getApplicantById(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid applicant id');
  }

  const applicant = await applicantRepository.findById(id);
  if (!applicant) {
    const error = new Error('Applicant not found');
    error.statusCode = 404;
    throw error;
  }

  return applicant;
}

async function updateApplicantStatus(id, status, reviewerId) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid applicant id');
  }
  if (!mongoose.isValidObjectId(reviewerId)) {
    const error = new Error('Authenticated reviewer id is invalid');
    error.statusCode = 401;
    throw error;
  }

  const applicant = await applicantRepository.findStatusById(id);
  if (!applicant) {
    const error = new Error('Applicant not found');
    error.statusCode = 404;
    throw error;
  }

  const currentStatus = applicant.status ?? 'pending';
  const terminalStatuses = new Set(['selected', 'rejected', 'withdrawn']);
  const invalidNextStatuses = {
    interview_scheduled: new Set(['pending', 'under_review']),
    interviewed: new Set(['pending', 'under_review', 'shortlisted']),
  };

  if (
    (terminalStatuses.has(currentStatus) && status !== currentStatus) ||
    (status === 'pending' && currentStatus !== 'pending') ||
    invalidNextStatuses[currentStatus]?.has(status)
  ) {
    throw invalidRequest(
      `Applicant status cannot change from ${currentStatus} to ${status}`
    );
  }

  if (
    status === 'shortlisted' &&
    currentStatus !== 'shortlisted' &&
    !applicant.email
  ) {
    const error = new Error('Applicant email is unavailable');
    error.statusCode = 422;
    throw error;
  }

  const updatedApplicant = await applicantRepository.updateStatusById(
    id,
    currentStatus,
    status,
    reviewerId,
    new Date()
  );

  if (!updatedApplicant) {
    const latestApplicant = await applicantRepository.findStatusById(id);
    if (!latestApplicant) {
      const error = new Error('Applicant not found');
      error.statusCode = 404;
      throw error;
    }

    const error = new Error('Applicant status changed concurrently; retry the request');
    error.statusCode = 409;
    throw error;
  }

  if (status === 'shortlisted' && currentStatus !== 'shortlisted') {
    const applicantName =
      updatedApplicant.applicantName?.trim() || 'Applicant';

    await sendEmail({
      to: updatedApplicant.email,
      subject: 'Your application has been shortlisted',
      html: shortlistedEmailTemplate({ applicantName }),
    });
  }

  return updatedApplicant;
}

export {
  createApplicant,
  importApplicant,
  getAllApplicants,
  getApplicantById,
  updateApplicantStatus,
};
