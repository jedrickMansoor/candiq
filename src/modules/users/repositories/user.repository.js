import User from '../models/user.model.js';
import Profile from '../models/profile.model.js';
import Employment from '../../employement/models/employment.model.js';

function findById(id) {
  return User.findById(id).select('-password').lean();
}

function updateRoleById(id, role) {
  const filter = role === 'hr' ? { _id: id, role: { $ne: 'hr' } } : { _id: id };
  return User.findOneAndUpdate(
    filter,
    { $set: { role } },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-password')
    .lean();
}

function findIdsByRoles(roles) {
  return User.find({ role: { $in: roles } })
    .select('_id')
    .lean()
    .then((users) => users.map(({ _id }) => _id.toString()));
}

function findEmploymentByUserId(userId) {
  return Employment.findOne({ user: userId }).lean();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findAll({ page, limit, search, role, employmentType }) {
  const skip = (page - 1) * limit;
  const pipeline = [];

  pipeline.push({ $match: { role: { $ne: 'user' } } });

  if (role) {
    pipeline.push({ $match: { role } });
  }

  pipeline.push(
    {
      $lookup: {
        from: Profile.collection.name,
        localField: '_id',
        foreignField: 'userId',
        as: 'profile',
      },
    },
    {
      $unwind: {
        path: '$profile',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: Employment.collection.name,
        localField: '_id',
        foreignField: 'user',
        as: 'employment',
      },
    },
    {
      $unwind: {
        path: '$employment',
        preserveNullAndEmptyArrays: true,
      },
    }
  );

  if (search) {
    pipeline.push({
      $match: {
        'profile.fullName': {
          $regex: escapeRegex(search),
          $options: 'i',
        },
      },
    });
  }

  if (employmentType) {
    pipeline.push({ $match: { 'employment.employmentType': employmentType } });
  }

  pipeline.push(
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        users: [
          { $skip: skip },
          { $limit: limit },
          { $project: { password: 0 } },
        ],
        metadata: [{ $count: 'total' }],
      },
    }
  );

  return User.aggregate(pipeline).then(([result]) => ({
    users: result?.users ?? [],
    total: result?.metadata[0]?.total ?? 0,
  }));
}

export {
  findById,
  updateRoleById,
  findIdsByRoles,
  findAll,
  findEmploymentByUserId,
};
