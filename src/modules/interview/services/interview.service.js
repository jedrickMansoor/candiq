import mongoose from 'mongoose';
import {
  createZoomMeeting,
  updateZoomMeeting,
  deleteZoomMeeting,
  getZoomMeetingStartUrl,
} from '../../zoom/services/zoom.service.js';
import * as interviewRepository from '../repositories/interview.repository.js';

function invalidRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function createInterview(userId, interviewData) {
  const { applicantId, jobId } = interviewData;

  if (
    !mongoose.isValidObjectId(userId) ||
    !mongoose.isValidObjectId(applicantId) ||
    !mongoose.isValidObjectId(jobId)
  ) {
    throw invalidRequest('Invalid user, applicant or job id');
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

  const scheduledAt =
    interviewData.interview?.scheduledAt ?? interviewData.scheduledAt;
  const {
    duration: interviewDuration,
    timezone: interviewTimezone,
    ...interviewDetails
  } = interviewData.interview || {};

  if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
    throw invalidRequest('A valid interview date is required');
  }

  const zoomMeeting = await createZoomMeeting(userId, {
    topic: `${job.title} - Interview`,
    scheduledAt,
    duration: interviewData.duration || interviewDuration || 30,
    timezone:
      interviewData.timezone ||
      interviewTimezone ||
      'Asia/Karachi',
    agenda: interviewData.interview?.notes || '',
  });
  const zoomMeetingToSave = { ...zoomMeeting };
  delete zoomMeetingToSave.startUrl;

  const interviewDataToSave = {
    applicantId,
    jobId,
    createdBy: userId,
    interview: {
      ...interviewDetails,
      scheduledAt,
      location: 'Online',
      meetingLink: zoomMeeting.joinUrl,
    },
    zoomMeeting: zoomMeetingToSave,
  };

  let session;
  let interview;

  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      interview = await interviewRepository.create(
        interviewDataToSave,
        session
      );

      const updatedApplicant =
        await interviewRepository.updateApplicantStatus(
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
  } catch (error) {
    try {
      await deleteZoomMeeting(userId, zoomMeeting.meetingId);
    } catch (cleanupError) {
      console.error(
        'Failed to clean up Zoom meeting:',
        cleanupError.message
      );
    }

    throw error;
  } finally {
    if (session) {
      await session.endSession();
    }
  }

  const result = interview.toObject();

  if (result.zoomMeeting) {
    delete result.zoomMeeting.startUrl;
    delete result.zoomMeeting.password;
  }

  return result;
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

function assertInterviewOwner(interview, userId) {
  if (!interview.createdBy || interview.createdBy.toString() !== userId) {
    const error = new Error('You cannot update this interview');
    error.statusCode = 403;
    throw error;
  }
}

async function updateInterview(id, userId, interviewDetails) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid interview id');
  }

  const currentInterview = await interviewRepository.findById(id);
  if (!currentInterview) {
    const error = new Error('Interview not found');
    error.statusCode = 404;
    throw error;
  }
  assertInterviewOwner(currentInterview, userId);

  const scheduledAtChanged =
    Object.hasOwn(interviewDetails, 'scheduledAt') &&
    !sameDate(
      currentInterview.interview?.scheduledAt,
      interviewDetails.scheduledAt
    );

  if (scheduledAtChanged) {
    if (!currentInterview.zoomMeeting?.meetingId) {
      throw invalidRequest('Zoom meeting does not exist');
    }

    await updateZoomMeeting(
      userId,
      currentInterview.zoomMeeting.meetingId,
      {
        topic: `${currentInterview.jobId.title} - Interview`,
        scheduledAt: interviewDetails.scheduledAt,
        duration: interviewDetails.duration || 30,
        timezone:
          interviewDetails.timezone ||
          currentInterview.zoomMeeting.timezone ||
          'Asia/Karachi',
        agenda: interviewDetails.notes || '',
      }
    );
  }

  const changes = Object.fromEntries(
    Object.entries(interviewDetails)
      .filter(([key]) => !['duration', 'timezone'].includes(key))
      .map(([key, value]) => [`interview.${key}`, value])
  );

  if (scheduledAtChanged) {
    changes.status = 'scheduled';
  }

  const session = await mongoose.startSession();
  let updatedInterview;

  try {
    await session.withTransaction(async () => {
      const transactionInterview = await interviewRepository.findById(
        id,
        session
      );
      if (!transactionInterview) {
        const error = new Error('Interview not found');
        error.statusCode = 404;
        throw error;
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
          transactionInterview.applicantId,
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

async function updateInterviewStatus(id, userId, status) {
  if (!mongoose.isValidObjectId(id)) {
    throw invalidRequest('Invalid interview id');
  }

  const currentInterview = await interviewRepository.findById(id);
  if (!currentInterview) {
    const error = new Error('Interview not found');
    error.statusCode = 404;
    throw error;
  }
  assertInterviewOwner(currentInterview, userId);

  if (status === 'cancelled' && currentInterview.zoomMeeting?.meetingId) {
    await deleteZoomMeeting(
      userId,
      currentInterview.zoomMeeting.meetingId
    );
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
      const transactionInterview = await interviewRepository.findById(
        id,
        session
      );
      if (!transactionInterview) {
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
        transactionInterview.applicantId,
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

async function getInterviewStartUrl(interviewId, userId) {
  if (!mongoose.isValidObjectId(interviewId)) {
    throw invalidRequest('Invalid interview id');
  }

  const interview = await interviewRepository.findById(interviewId);
  if (!interview) {
    const error = new Error('Interview not found');
    error.statusCode = 404;
    throw error;
  }

  if (!interview.createdBy || interview.createdBy.toString() !== userId) {
    const error = new Error('You cannot start this interview');
    error.statusCode = 403;
    throw error;
  }

  if (interview.status !== 'scheduled') {
    throw invalidRequest('This interview is not scheduled');
  }

  if (!interview.zoomMeeting?.meetingId) {
    throw invalidRequest('Zoom meeting not found');
  }

  const startUrl = await getZoomMeetingStartUrl(
    userId,
    interview.zoomMeeting.meetingId
  );

  return { startUrl };
}

export {
  createInterview,
  getAllInterviews,
  updateInterview,
  updateInterviewStatus,
  getInterviewStartUrl,
};
