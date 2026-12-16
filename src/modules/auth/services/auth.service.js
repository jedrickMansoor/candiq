import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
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
import { sendEmail } from '../../../services/email.service.js';
import {
  hrAccountCreatedEmailTemplate,
  welcomeEmailTemplate,
} from '../../../templates/emails/index.js';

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

  await sendEmail({
    to: user.email,
    subject: 'Welcome to CandiQ',
    html: welcomeEmailTemplate({
      userName: fullName.trim() || user.email,
    }),
    text: `Welcome to CandiQ, ${fullName.trim() || user.email}!`,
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

  const temporaryPassword = randomBytes(24).toString('hex');
  const user = await createUserWithProfile(
    email.trim().toLowerCase(),
    temporaryPassword,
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

  await sendEmail({
    to: user.email,
    subject: 'Your CandiQ HR Account',
    html: hrAccountCreatedEmailTemplate({
      hrName: fullName.trim(),
      email: user.email,
      password: temporaryPassword,
    }),
    text: `Welcome to CandiQ, ${fullName.trim()}. Your temporary password is ${temporaryPassword}. Change it after signing in.`,
  });

  return user;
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
