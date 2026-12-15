import mongoose from 'mongoose';
import User from '../../users/models/user.model.js';
import Profile from '../../users/models/profile.model.js';
import Employment from '../../employement/models/employment.model.js';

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
};
