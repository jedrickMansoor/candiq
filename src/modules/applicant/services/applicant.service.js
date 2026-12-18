import mongoose from 'mongoose';
import * as applicantRepository from '../repositories/applicant.repository.js';
import * as jobRepository from '../../job/repositories/job.repository.js';
import * as profileRepository from '../../users/repositories/profile.repository.js';
import { analyzeApplicantCV } from './ai.service.js';
import { uploadPdf as uploadPdfToCloudinary } from '../../../utils/cloudinary/uploadPdf.js';
import { sendEmail } from '../../../services/email.service.js';
import { shortlistedEmailTemplate } from '../../../templates/emails/index.js';
import { createDateRangeFilterWithPrevious } from '../../../utils/date-range.utils.js';
import {
  getGoogleFormResponses,
  downloadGoogleDriveFile,
} from '../../google/services/googleForms.service.js';
import cloudinary from '../../../config/cloudinary.js';
import * as activityService from '../../activity/services/activity.service.js';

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

async function syncGoogleFormApplicants({ job, userId }) {
  const jobId = job._id;

  if (!job.googleForm?.formId) {
    throw invalidRequest('Google Form has not been created for this job');
  }

  if (!job.googleForm?.isPublished) {
    throw invalidRequest('Google Form has not been published');
  }

  const responses = await getGoogleFormResponses({
    userId,
    formId: job.googleForm.formId,
  });

  const applicantMappings =
    job.googleForm.applicantFieldMappings || {};

  const questionMappings =
    job.googleForm.questionMappings || [];

  const results = {
    totalResponses: responses.length,
    imported: 0,
    skipped: 0,
    failed: 0,
    details: [],
  };

  const getTextAnswer = (response, questionId) => {
    if (!questionId) return null;

    return (
      response.answers?.[questionId]?.textAnswers?.answers
        ?.map((answer) => answer.value)
        .join(', ') || null
    );
  };

  for (const response of responses) {
    let uploadedCv = null;

    try {
      // 1. Prevent duplicate imports.
      const existing =
        await applicantRepository.findByGoogleResponseId(
          jobId,
          response.responseId
        );

      if (existing) {
        results.skipped++;

        results.details.push({
          responseId: response.responseId,
          status: 'skipped',
          reason: 'Already imported',
        });

        continue;
      }

      // 2. Extract applicant information.
      const applicantName = getTextAnswer(
        response,
        applicantMappings.name
      );

      const email = getTextAnswer(
        response,
        applicantMappings.email
      );

      const phone = getTextAnswer(
        response,
        applicantMappings.phone
      );

      if (!applicantName || !email || !phone) {
        results.skipped++;

        results.details.push({
          responseId: response.responseId,
          status: 'skipped',
          reason: 'Name, email or phone is missing',
        });

        continue;
      }

      // 3. Extract CV upload.
      const cvAnswer = Object.values(response.answers || {}).find(
        (answer) => answer.fileUploadAnswers?.answers?.length
      );

      const uploadedFile =
        cvAnswer?.fileUploadAnswers?.answers?.[0];

      if (!uploadedFile?.fileId) {
        results.skipped++;

        results.details.push({
          responseId: response.responseId,
          status: 'skipped',
          reason: 'CV is missing',
        });

        continue;
      }

      if (uploadedFile.mimeType !== 'application/pdf') {
        results.skipped++;

        results.details.push({
          responseId: response.responseId,
          status: 'skipped',
          reason: 'Only PDF CV files are supported',
        });

        continue;
      }

      // 4. Extract job-specific answers.
      const answers = questionMappings.map((mapping) => {
        const value = getTextAnswer(
          response,
          mapping.googleQuestionId
        );

        return {
          question: mapping.jobQuestionId,
          answer: value,
        };
      }).filter((item) => item.answer !== null);

      // 5. Download CV from Google Drive.
      const downloadedFile = await downloadGoogleDriveFile({
        userId,
        fileId: uploadedFile.fileId,
      });

      if (downloadedFile.mimeType !== 'application/pdf') {
        throw invalidRequest('Downloaded CV is not a PDF file');
      }

      // 6. Upload CV to Cloudinary.
      uploadedCv = await uploadPdfToCloudinary({
        buffer: downloadedFile.buffer,
        originalName: uploadedFile.fileName || 'applicant-cv.pdf',
      });

      // 7. Create Applicant document.
      const applicant = await applicantRepository.create({
        type: 'google_form',
        googleResponseId: response.responseId,
        job: jobId,
        applicant: null,

        applicantName,
        email,
        phone,

        cv: uploadedCv,
        answers,

        processingStatus: 'processing',
        status: 'pending',

        reviewedBy: null,
        reviewedAt: null,
      });

      // 8. Run existing AI CV analysis.
      try {
        const analysis = await analyzeApplicantCV({
          cvUrl: applicant.cv.url,
          job,
        });

        // Keep Google Form contact details.
        applicant.aiAnalysis = analysis.aiAnalysis;
        applicant.experience = analysis.experience;
        applicant.matching = analysis.matching;
        applicant.processingStatus = 'completed';
      } catch (analysisError) {
        applicant.processingStatus = 'failed';

        console.error(
          `Google Form CV analysis failed for ${applicant._id}:`,
          analysisError.message
        );
      }

      await applicant.save();

      results.imported++;

      results.details.push({
        responseId: response.responseId,
        applicantId: applicant._id,
        status: 'imported',
        processingStatus: applicant.processingStatus,
      });
    } catch (error) {
      // MongoDB duplicate key error.
      const isDuplicateGoogleResponse =
        error.code === 11000 &&
        error.keyPattern?.googleResponseId;

      if (isDuplicateGoogleResponse) {
        // Remove the unnecessary Cloudinary upload.
        if (uploadedCv?.publicId) {
          try {
            await cloudinary.uploader.destroy(uploadedCv.publicId, {
              resource_type: 'image',
            });
          } catch (cleanupError) {
            console.error(
              'Duplicate CV cleanup failed:',
              cleanupError.message
            );
          }
        }

        results.skipped++;

        results.details.push({
          responseId: response.responseId,
          status: 'skipped',
          reason: 'Already imported (duplicate request)',
        });

        continue;
      }

      results.failed++;

      console.error(
        `Google Form response import failed (${response.responseId}):`,
        error.message
      );

      results.details.push({
        responseId: response.responseId,
        status: 'failed',
        reason: error.message,
      });
    }
  }

  return results;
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

  try {
    const actorName = await activityService.getActorName(reviewerId);
    const applicantName = updatedApplicant.applicantName?.trim() || 'Applicant';
    await activityService.logActivity({
      actorUserId: reviewerId,
      source: { type: 'applicant', action: 'modified', id: updatedApplicant._id },
      message: `${actorName} has changed applicant ${applicantName} status to ${status}`,
    });
  } catch (error) {
    console.error('Activity log (applicant status change) failed:', error.message);
  }

  return updatedApplicant;
}

export {
  createApplicant,
  importApplicant,
  syncGoogleFormApplicants,
  getAllApplicants,
  getApplicantById,
  updateApplicantStatus,
};
