import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  verifyRefreshToken,
} from '../../../utils/jwt/jwt.utils.js';
import {
  generateTokenPair,
  validateCredentials,
} from '../../../utils/auth.utils.js';
import {
  createUserWithProfile,
  findUserByEmail,
  findUserByEmailForPasswordReset,
  findUserByEmailWithPassword,
  findUserById,
  findUserByIdWithPassword,
  findProfileByUserId,
  findEmploymentByUserId,
  findOtpByVerificationId,
  createOtp,
  markOtpUsed,
  setUserCanChangePasswordByEmail,
} from '../repositories/auth.repository.js';
import { sendEmail } from '../../../services/email.service.js';
import {
  hrAccountCreatedEmailTemplate,
  otpEmailTemplate,
  passwordResetEmailTemplate,
  welcomeEmailTemplate,
} from '../../../templates/emails/index.js';
import * as activityService from '../../activity/services/activity.service.js';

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
  });

  // Activity: only for new user registered with "user" role
  if (user.role === 'user') {
    try {
      const actorName = fullName?.trim() || user.email;
      await activityService.logActivity({
        actorUserId: user._id,
        source: { type: 'user', action: 'new', id: user._id },
        message: `${actorName} has registered as a new user`,
      });
    } catch (error) {
      console.error('Activity log (user register) failed:', error.message);
    }
  }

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

async function forgotPassword({ email, authenticatedAndForgot = false }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (authenticatedAndForgot) {
    const temporaryPassword = randomBytes(4).toString('hex'); // 8 chars

    user.password = temporaryPassword;
    user.canChangePassword = false;
    await user.save();

    await sendEmail({
      to: user.email,
      subject: 'Your New Password',
      html: passwordResetEmailTemplate({ password: temporaryPassword }),
    });

    return {
      message: 'A new password has been sent to your email',
    };
  }

  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const verificationId = randomUUID();
  const durationMinutes = 10;
  const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

  await createOtp({
    email: normalizedEmail,
    verificationId,
    code,
    duration: durationMinutes,
    expiresAt,
  });

  await sendEmail({
    to: normalizedEmail,
    subject: 'Your OTP Code',
    html: otpEmailTemplate({ otp: code }),
  });

  return {
    message: 'OTP sent to your email',
    verificationId,
  };
}

async function verifyForgotPasswordOtp({ verificationId, otp }) {
  const otpRecord = await findOtpByVerificationId(verificationId.trim());

  if (!otpRecord || otpRecord.usedAt) {
    const error = new Error('OTP is invalid or not found');
    error.statusCode = 400;
    throw error;
  }

  if (otpRecord.expiresAt.getTime() < Date.now()) {
    const error = new Error('OTP has expired');
    error.statusCode = 400;
    throw error;
  }

  if (otpRecord.code !== otp.trim()) {
    const error = new Error('OTP code is incorrect');
    error.statusCode = 400;
    throw error;
  }

  const user = await setUserCanChangePasswordByEmail(otpRecord.email, true);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  await markOtpUsed(otpRecord._id);

  return { verified: true };
}

async function changePasswordWithOtp({ email, newPassword }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (newPassword.length < 8) {
    const error = new Error('New password must be at least 8 characters');
    error.statusCode = 400;
    throw error;
  }

  const user = await findUserByEmailForPasswordReset(normalizedEmail);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  if (!user.canChangePassword) {
    const error = new Error('OTP verification is required before changing password');
    error.statusCode = 403;
    throw error;
  }

  user.password = newPassword;
  user.canChangePassword = false;
  await user.save();

  return { message: 'Password updated successfully' };
}

export {
  register,
  createHrUser,
  login,
  createAuthenticatedResult,
  getMe,
  refresh,
  changePassword,
  forgotPassword,
  verifyForgotPasswordOtp,
  changePasswordWithOtp,
};
