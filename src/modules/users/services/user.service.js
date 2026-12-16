import mongoose from 'mongoose';
import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import { uploadPdf as uploadPdfToCloudinary } from '../../../utils/cloudinary/uploadPdf.js';
import { sendEmail } from '../../../services/email.service.js';
import { hrRoleAssignedEmailTemplate } from '../../../templates/emails/index.js';

async function getUser(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Invalid user id');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.findById(id);
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const profile = await profileRepository.findByUserId(id);
  const employment = await userRepository.findEmploymentByUserId(id);
  return { ...user, profile, employment };
}

async function getSenderWithProfile(senderId) {
  if (!senderId) {
    return null;
  }

  const [sender, profile] = await Promise.all([
    userRepository.findById(senderId),
    profileRepository.findNameAndPictureByUserId(senderId),
  ]);
  if (!sender) {
    return null;
  }

  return {
    ...sender,
    id: sender._id.toString(),
    profile: profile
      ? {
          fullName: profile.fullName || null,
          profilePicture: profile.profilePicture || null,
        }
      : null,
  };
}

async function getUsers(query) {
  const { users, total } = await userRepository.findAll(query);

  return {
    users,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

async function updateUserRole(userId, role) {
  if (!mongoose.isValidObjectId(userId)) {
    const error = new Error('Invalid user id');
    error.statusCode = 400;
    throw error;
  }

  const user = await userRepository.updateRoleById(userId, role);
  if (!user) {
    const existingUser = await userRepository.findById(userId);
    if (!existingUser) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    return existingUser;
  }

  if (role === 'hr') {
    const profile = await profileRepository.findNameAndPictureByUserId(userId);
    const hrName = profile?.fullName || user.email;

    await sendEmail({
      to: user.email,
      subject: 'Your CandiQ account is now an HR account',
      html: hrRoleAssignedEmailTemplate({ hrName }),
      text: `Hello ${hrName}, your CandiQ account role has been updated to HR.`,
    });
  }

  return user;
}

async function fetchAllHrAndAdminsId() {
  return userRepository.findIdsByRoles(['hr', 'admin']);
}

async function fetchAllAdminsId() {
  return userRepository.findIdsByRoles(['admin']);
}

async function fetchAllHrId() {
  return userRepository.findIdsByRoles(['hr']);
}

async function updateProfile(userId, changes) {
  const profile = await profileRepository.updateByUserId(userId, changes);
  if (!profile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }

  return profile.toObject();
}

async function uploadProfileCv(userId, file) {
  const existingProfile = await profileRepository.findByUserId(userId);
  if (!existingProfile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }

  const cv = await uploadPdfToCloudinary(file);
  const profile = await profileRepository.updateByUserId(userId, { cv });
  if (!profile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }

  return profile.toObject();
}

export {
  getUser,
  getSenderWithProfile,
  getUsers,
  updateUserRole,
  fetchAllHrAndAdminsId,
  fetchAllAdminsId,
  fetchAllHrId,
  updateProfile,
  uploadProfileCv,
};
