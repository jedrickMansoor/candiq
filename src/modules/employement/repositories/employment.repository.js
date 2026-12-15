import Employment from '../models/employment.model.js';
import User from '../../users/models/user.model.js';

function findUserById(userId) {
  return User.findById(userId).select('_id').lean();
}

function findByUserId(userId) {
  return Employment.findOne({ user: userId }).lean();
}

function create(employmentData) {
  return Employment.create(employmentData);
}

function updateByUserId(userId, changes) {
  return Employment.findOneAndUpdate(
    { user: userId },
    { $set: changes },
    { returnDocument: 'after', runValidators: true }
  );
}

export { findUserById, findByUserId, create, updateByUserId };
