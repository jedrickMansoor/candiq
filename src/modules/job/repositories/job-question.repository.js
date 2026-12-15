import JobQuestion from '../models/job-question.model.js';

function create(questionData) {
  return JobQuestion.create(questionData);
}

function findByJobIds(jobIds) {
  return JobQuestion.find({ job: { $in: jobIds } })
    .sort({ order: 1, createdAt: 1 })
    .lean();
}

function findByJobId(jobId) {
  return JobQuestion.find({ job: jobId })
    .sort({ order: 1, createdAt: 1 })
    .lean();
}

function updateByJobAndId(jobId, questionId, changes) {
  return JobQuestion.findOneAndUpdate(
    { _id: questionId, job: jobId },
    { $set: changes },
    { returnDocument: "after", runValidators: true }
  );
}

function deleteByJobAndId(jobId, questionId) {
  return JobQuestion.findOneAndDelete({ _id: questionId, job: jobId });
}

function deleteByJobId(jobId, session) {
  return JobQuestion.deleteMany({ job: jobId }, { session });
}

export {
  create,
  findByJobIds,
  findByJobId,
  updateByJobAndId,
  deleteByJobAndId,
  deleteByJobId,
};
