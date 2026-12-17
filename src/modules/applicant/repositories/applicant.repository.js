import Applicant from '../models/applicant.model.js';
import JobQuestion from '../../job/models/job-question.model.js';

function create(applicantData) {
  return Applicant.create(applicantData);
}

function findByGoogleResponseId(jobId, responseId) {
  return Applicant.findOne({
    job: jobId,
    googleResponseId: responseId,
  }).lean();
}

function countQuestionsForJob(jobId, questionIds) {
  return JobQuestion.countDocuments({
    job: jobId,
    _id: { $in: questionIds },
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createFilter({ jobId, jobIds, status, search, createdAtRange }) {
  const filter = {
    ...(jobIds ? { job: { $in: jobIds } } : jobId ? { job: jobId } : {}),
    ...(status ? { status } : {}),
    ...(createdAtRange ? { createdAt: createdAtRange } : {}),
    ...(search
      ? {
          $or: [
            { applicantName: { $regex: escapeRegex(search), $options: 'i' } },
            { email: { $regex: escapeRegex(search), $options: 'i' } },
          ],
        }
      : {}),
  };

  if (jobId && jobIds) {
    filter.$and = [{ job: jobId }];
  }
  return filter;
}

function findAll({ jobId, jobIds, status, search, createdAtRange, sort, skip, limit }) {
  const filter = createFilter({ jobId, jobIds, status, search, createdAtRange });
  const sortOrder =
    sort === 'score'
      ? { 'matching.score': -1, createdAt: -1 }
      : { createdAt: -1 };

  return Applicant.find(filter)
    .populate('answers.question')
    .populate('job', 'title')
    .sort(sortOrder)
    .skip(skip)
    .limit(limit)
    .lean();
}

function countAll({ jobId, jobIds, status, search, createdAtRange }) {
  return Applicant.countDocuments(
    createFilter({ jobId, jobIds, status, search, createdAtRange })
  );
}

function findById(id) {
  return Applicant.findById(id).populate('answers.question').lean();
}

function findStatusById(id) {
  return Applicant.findById(id).select('status applicantName email').lean();
}

function updateStatusById(id, currentStatus, status, reviewedBy, reviewedAt) {
  const filter = { _id: id };
  if (currentStatus === 'pending') {
    filter.$or = [
      { status: 'pending' },
      { status: { $exists: false } },
      { status: null },
    ];
  } else {
    filter.status = currentStatus;
  }

  return Applicant.findOneAndUpdate(
    filter,
    { $set: { status, reviewedBy, reviewedAt } },
    { returnDocument: 'after', runValidators: true }
  );
}

export {
  create,
  findByGoogleResponseId,
  countQuestionsForJob,
  findAll,
  countAll,
  findById,
  findStatusById,
  updateStatusById,
};
