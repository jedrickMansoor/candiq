import mongoose from 'mongoose';
import User from '../../users/models/user.model.js';
import Profile from '../../users/models/profile.model.js';
import Employment from '../../employement/models/employment.model.js';
import Otp from '../models/otp.model.js';

async function findUserByEmail(email, session) {
  const query = User.findOne({ email });
  if (session) {
    query.session(session);
  }
  return query;
}

async function findUserByEmailWithPassword(email) {
  return User.findOne({ email }).select('+password');
}

async function findUserByIdWithPassword(id) {
  return User.findById(id).select('+password');
}

async function findUserById(id) {
  return User.findById(id);
}

async function findProfileByUserId(userId) {
  return Profile.findOne({ userId }).select('-role');
}

async function findEmploymentByUserId(userId) {
  return Employment.findOne({ user: userId });
}

async function findLatestOtpByEmail(email) {
  return Otp.findOne({ email, usedAt: null }).sort({ createdAt: -1 });
}

async function findOtpByVerificationId(verificationId) {
  return Otp.findOne({ verificationId, usedAt: null });
}

async function createOtp({ email, verificationId, code, duration, expiresAt }) {
  return Otp.create({ email, verificationId, code, duration, expiresAt });
}

async function markOtpUsed(otpId) {
  return Otp.findByIdAndUpdate(
    otpId,
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' }
  );
}

async function setUserCanChangePasswordByEmail(email, canChangePassword) {
  return User.findOneAndUpdate(
    { email },
    { $set: { canChangePassword } },
    { returnDocument: 'after' }
  );
}

async function findUserByEmailForPasswordReset(email) {
  return User.findOne({ email });
}

async function createUserWithProfile(
  email,
  password,
  {
    role = 'user',
    createdWith = 'platform',
    fullName = '',
    profilePicture = '',
    employmentDetails,
  } = {}
) {
  const session = await mongoose.startSession();

  try {
    let user;

    await session.withTransaction(async () => {
      const existingUser = await findUserByEmail(email, session);
      if (existingUser) {
        const error = new Error('Email already registered');
        error.statusCode = 409;
        throw error;
      }

      [user] = await User.create([{ email, password, role, createdWith }], {
        session,
      });
      await Profile.create(
        [{ userId: user._id, fullName, profilePicture }],
        { session }
      );
      await Employment.create(
        [{ user: user._id, ...employmentDetails }],
        { session }
      );
    });

    return user;
  } finally {
    await session.endSession();
  }
}

export {
  createUserWithProfile,
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserById,
  findUserByIdWithPassword,
  findProfileByUserId,
  findEmploymentByUserId,
  findLatestOtpByEmail,
  findOtpByVerificationId,
  createOtp,
  markOtpUsed,
  setUserCanChangePasswordByEmail,
  findUserByEmailForPasswordReset,
};
