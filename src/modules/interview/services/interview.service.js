import mongoose from 'mongoose';
import * as interviewRepository from '../repositories/interview.repository.js';

function invalidRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function createInterview(interviewData) {
  const { applicantId, jobId } = interviewData;

  if (
    !mongoose.isValidObjectId(applicantId) ||
    !mongoose.isValidObjectId(jobId)
  ) {
    throw invalidRequest('Invalid applicant or job id');
  }

  const applicant = await interviewRepository.findApplicantById(applicantId);
  if (!applicant) {
    const error = new Error('Applicant not found');
    error.statusCode = 404;
    throw error;
  }

  const normalizedJobId = new mongoose.Types.ObjectId(jobId).toString();
  if (!applicant.job || applicant.job.toString() !== normalizedJobId) {
    throw invalidRequest('The job does not match the applicant');
  }

  const job = await interviewRepository.findJobById(jobId);
  if (!job) {
    const error = new Error('Job not found');
    error.statusCode = 404;
    throw error;
  }

  const session = await mongoose.startSession();
  let interview;

  try {
    await session.withTransaction(async () => {
      interview = await interviewRepository.create(interviewData, session);

      const updatedApplicant = await interviewRepository.updateApplicantStatus(
        applicantId,
        'interview_scheduled',
        session
      );
      if (!updatedApplicant) {
        const error = new Error('Applicant not found');
        error.statusCode = 404;
        throw error;
      }
    });
  } finally {
    await session.endSession();
  }

  return interview;
}

async function getAllInterviews({ jobId, status, search, page, limit }) {
  const skip = (page - 1) * limit;
  const [interviews, total] = await Promise.all([
    interviewRepository.findAll({ jobId, status, search, skip, limit }),
    interviewRepository.countAll({ jobId, status, search }),
  ]);

  return {
    interviews,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

function sameDate(currentDate, updatedDate) {
  if (currentDate == null || updatedDate == null) {
    return currentDate == null && updatedDate == null;
  }

  return new Date(currentDate).getTime() === updatedDate.getTime();
}

async function updateInterview(id, interviewDetails) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid interview id');
  }

  const session = await mongoose.startSession();
  let updatedInterview;

  try {
    await session.withTransaction(async () => {
      const currentInterview = await interviewRepository.findById(id, session);
      if (!currentInterview) {
        const error = new Error('Interview not found');
        error.statusCode = 404;
        throw error;
      }

      const scheduledAtChanged =
        Object.hasOwn(interviewDetails, 'scheduledAt') &&
        !sameDate(
          currentInterview.interview?.scheduledAt,
          interviewDetails.scheduledAt
        );
      const changes = Object.fromEntries(
        Object.entries(interviewDetails).map(([key, value]) => [
          `interview.${key}`,
          value,
        ])
      );

      if (scheduledAtChanged) {
        changes.status = 'scheduled';
      }

      updatedInterview = await interviewRepository.updateById(
        id,
        changes,
        session
      );
      if (!updatedInterview) {
        const error = new Error('Interview not found');
        error.statusCode = 404;
        throw error;
      }

      if (scheduledAtChanged) {
        const applicant = await interviewRepository.updateApplicantStatus(
          currentInterview.applicantId,
          'interview_scheduled',
          session
        );
        if (!applicant) {
          const error = new Error('Applicant not found');
          error.statusCode = 404;
          throw error;
        }
      }
    });
  } finally {
    await session.endSession();
  }

  return updatedInterview;
}

async function updateInterviewStatus(id, status) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid interview id');
  }

  const applicantStatuses = {
    scheduled: 'interview_scheduled',
    completed: 'interviewed',
    cancelled: 'withdrawn',
    no_show: 'withdrawn',
  };
  const session = await mongoose.startSession();
  let updatedInterview;

  try {
    await session.withTransaction(async () => {
      const currentInterview = await interviewRepository.findById(id, session);
      if (!currentInterview) {
        const error = new Error('Interview not found');
        error.statusCode = 404;
        throw error;
      }

      updatedInterview = await interviewRepository.updateById(
        id,
        { status },
        session
      );
      if (!updatedInterview) {
        const error = new Error('Interview not found');
        error.statusCode = 404;
        throw error;
      }

      const applicant = await interviewRepository.updateApplicantStatus(
        currentInterview.applicantId,
        applicantStatuses[status],
        session
      );
      if (!applicant) {
        const error = new Error('Applicant not found');
        error.statusCode = 404;
        throw error;
      }
    });
  } finally {
    await session.endSession();
  }

  return updatedInterview;
}

export {
  createInterview,
  getAllInterviews,
  updateInterview,
  updateInterviewStatus,
};
