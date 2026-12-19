import Interview from '../models/interview.model.js';
import Applicant from '../../applicant/models/applicant.model.js';
import Job from '../../job/models/job.model.js';

function findApplicantById(id) {
  return Applicant.findById(id)
    .select('job applicantName email')
    .lean();
}

function findJobById(id) {
  return Job.findById(id).select('_id title').lean();
}

function create(interviewData, session) {
  return new Interview(interviewData).save({ session });
}

function findById(id, session) {
  const query = Interview.findById(id)
    .select('-zoomMeeting.startUrl -zoomMeeting.password')
    .populate('jobId', 'title');
  if (session) {
    query.session(session);
  }
  return query.lean();
}

function findPopulatedById(id) {
  return Interview.findById(id)
    .select('-zoomMeeting.startUrl -zoomMeeting.password')
    .populate('applicantId', 'applicantName email status')
    .populate('jobId', 'title')
    .lean();
}

async function createFilter({
  jobId,
  jobIds,
  status,
  search,
  scheduledAtRange,
}) {
  const filter = {
    ...(jobIds ? { jobId: { $in: jobIds } } : jobId ? { jobId } : {}),
    ...(status ? { status } : {}),
    ...(scheduledAtRange
      ? { 'interview.scheduledAt': scheduledAtRange }
      : {}),
  };

  if (jobId && jobIds) {
    filter.$and = [{ jobId }];
  }

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingApplicants = await Applicant.find({
      $or: [
        { applicantName: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    filter.applicantId = { $in: matchingApplicants.map(({ _id }) => _id) };
  }

  return filter;
}

async function findAll({
  jobId,
  jobIds,
  status,
  search,
  scheduledAtRange,
  skip,
  limit,
}) {
  const filter = await createFilter({
    jobId,
    jobIds,
    status,
    search,
    scheduledAtRange,
  });

  return Interview.find(filter)
    .select('-zoomMeeting.startUrl -zoomMeeting.password')
    .populate('applicantId', 'applicantName email status')
    .populate('jobId', 'title')
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

async function countAll({
  jobId,
  jobIds,
  status,
  search,
  scheduledAtRange,
}) {
  const filter = await createFilter({
    jobId,
    jobIds,
    status,
    search,
    scheduledAtRange,
  });
  return Interview.countDocuments(filter);
}

function countScheduledBetween(startDate, endDate, jobIds) {
  return Interview.countDocuments({
    ...(jobIds ? { jobId: { $in: jobIds } } : {}),
    status: 'scheduled',
    'interview.scheduledAt': {
      $gte: startDate,
      $lt: endDate,
    },
  });
}

function updateById(id, changes, session) {
  return Interview.findByIdAndUpdate(
    id,
    { $set: changes },
    { returnDocument: 'after', runValidators: true, session }
  ).select('-zoomMeeting.startUrl -zoomMeeting.password');
}

function updateApplicantStatus(applicantId, status, session) {
  return Applicant.findByIdAndUpdate(
    applicantId,
    { $set: { status } },
    { returnDocument: 'after', runValidators: true, session }
  );
}

export {
  findApplicantById,
  findJobById,
  create,
  findById,
  findPopulatedById,
  findAll,
  countAll,
  countScheduledBetween,
  updateById,
  updateApplicantStatus,
};
