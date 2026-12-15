import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  verifyRefreshToken,
} from '../../../utils/jwt/jwt.utils.js';
import {
  generateTokenPair,
  validateCredentials,
} from '../../../utils/auth.utils.js';
import {
  createUserWithProfile,
  findUserByEmailWithPassword,
  findUserById,
  findUserByIdWithPassword,
  findProfileByUserId,
  findEmploymentByUserId,
} from '../repositories/auth.repository.js';

const hrInitialPassword = 'abcd1610';
function getAuthDocumentData(document) {
  return document?.toObject?.() ?? (document || {});
}

async function createAuthenticatedResult(user) {
  const [profile, employment] = await Promise.all([
    findProfileByUserId(user._id),
    findEmploymentByUserId(user._id),
  ]);

  return {
    user,
    profile: {
      fullName: '',
      profilePicture: '',
      cv: {
        url: '',
        publicId: '',
        originalName: '',
      },
      summary: '',
      ...getAuthDocumentData(profile),
    },
    employment: getAuthDocumentData(employment),
    tokens: generateTokenPair(user),
  };
}

async function getMe(userId) {
  if (!mongoose.isValidObjectId(userId)) {
    const error = new Error('Authenticated user ID is invalid');
    error.statusCode = 401;
    throw error;
  }

  const user = await findUserById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const [profile, employment] = await Promise.all([
    findProfileByUserId(user._id),
    findEmploymentByUserId(user._id),
  ]);

  return {
    email: user.email,
    role: user.role,
    profile: profile ? getAuthDocumentData(profile) : null,
    employment: employment ? getAuthDocumentData(employment) : null,
  };
}

function getEmploymentDetails({
  department,
  designation,
  employmentType,
  joiningDate,
  salary,
}) {
  const employmentDetails = {};
  if (department !== undefined) employmentDetails.department = department;
  if (designation !== undefined) employmentDetails.designation = designation;
  if (employmentType !== undefined) employmentDetails.employmentType = employmentType;
  if (joiningDate !== undefined) employmentDetails.joiningDate = joiningDate;
  if (salary !== undefined) employmentDetails.salary = salary;

  return employmentDetails;
}

async function register({
  email,
  password,
  fullName = '',
  department,
  designation,
  employmentType,
  joiningDate,
  salary,
}) {
  validateCredentials(email, password);

  if (password.length < 8) {
    const error = new Error('Password must be at least 8 characters');
    error.statusCode = 400;
    throw error;
  }

  const user = await createUserWithProfile(email.trim().toLowerCase(), password, {
    fullName,
    employmentDetails: getEmploymentDetails({
      department,
      designation,
      employmentType,
      joiningDate,
      salary,
    }),
  });
  return { user, tokens: generateTokenPair(user) };
}

async function createHrUser({
  email,
  fullName,
  department,
  designation,
  employmentType,
  joiningDate,
  salary,
}) {
  if (!email || !fullName) {
    const error = new Error('Email and full name are required');
    error.statusCode = 400;
    throw error;
  }

  return createUserWithProfile(
    email.trim().toLowerCase(),
    hrInitialPassword,
    {
      role: 'hr',
      fullName: fullName.trim(),
      employmentDetails: getEmploymentDetails({
        department,
        designation,
        employmentType,
        joiningDate,
        salary,
      }),
    }
  );
}

async function login(email, password) {
  validateCredentials(email, password);

  const user = await findUserByEmailWithPassword(email.trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password))) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  return createAuthenticatedResult(user);
}

async function refresh(refreshToken) {
  if (!refreshToken) {
    const error = new Error('Refresh token is required');
    error.statusCode = 401;
    throw error;
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    const error = new Error('Invalid or expired refresh token');
    error.statusCode = 401;
    throw error;
  }

  const user = await findUserById(payload.id);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 401;
    throw error;
  }

  return generateTokenPair(user);
}

async function changePassword(userId, oldPassword, newPassword) {
  if (!oldPassword || !newPassword) {
    const error = new Error('Old password and new password are required');
    error.statusCode = 400;
    throw error;
  }

  if (newPassword.length < 8) {
    const error = new Error('New password must be at least 8 characters');
    error.statusCode = 400;
    throw error;
  }

  const user = await findUserByIdWithPassword(userId);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (!(await bcrypt.compare(oldPassword, user.password))) {
    const error = new Error('Old password is incorrect');
    error.statusCode = 401;
    throw error;
  }

  user.password = newPassword;
  await user.save();

  return generateTokenPair(user);
}

export {
  register,
  createHrUser,
  login,
  createAuthenticatedResult,
  getMe,
  refresh,
  changePassword,
};
