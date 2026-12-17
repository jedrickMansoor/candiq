import Job from '../models/job.model.js';

function create(jobData) {
  return Job.create(jobData);
}

function updateById(id, changes) {
  const updates = {};

  for (const [field, value] of Object.entries(changes)) {
    if (field === 'salary' || field === 'experience') {
      for (const [nestedField, nestedValue] of Object.entries(value)) {
        updates[`${field}.${nestedField}`] = nestedValue;
      }
    } else {
      updates[field] = value;
    }
  }

  return Job.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );
}

function findAll({ skip, limit, createdAtRange, createdBy }) {
  const filter = {
    ...(createdAtRange ? { createdAt: createdAtRange } : {}),
    ...(createdBy ? { createdBy } : {}),
  };

  return Job.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

function countAll(createdAtRange, createdBy) {
  return Job.countDocuments({
    ...(createdAtRange ? { createdAt: createdAtRange } : {}),
    ...(createdBy ? { createdBy } : {}),
  });
}

function findIdsByCreator(createdBy) {
  return Job.find({ createdBy }).select('_id').lean()
    .then((jobs) => jobs.map(({ _id }) => _id));
}

function countByStatus(status) {
  return Job.countDocuments({ status });
}

function findById(id) {
  return Job.findById(id).lean();
}

function deleteById(id, session) {
  return Job.findByIdAndDelete(id, { session });
}

export {
  create,
  updateById,
  findAll,
  countAll,
  findIdsByCreator,
  countByStatus,
  findById,
  deleteById,
};
