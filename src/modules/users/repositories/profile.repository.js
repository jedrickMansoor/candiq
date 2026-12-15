import Profile from '../models/profile.model.js';

function findByUserId(userId) {
  return Profile.findOne({ userId }).select('-role').lean();
}

function findNameAndPictureByUserId(userId) {
  return Profile.findOne({ userId }).select('fullName profilePicture').lean();
}

function updateByUserId(userId, changes) {
  return Profile.findOneAndUpdate(
    { userId },
    { $set: changes },
    { returnDocument: 'after', runValidators: true }
  ).select('-role');
}

export { findByUserId, findNameAndPictureByUserId, updateByUserId };
