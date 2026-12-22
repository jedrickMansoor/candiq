import mongoose from 'mongoose';
import * as userRepository from '../repositories/user.repository.js';
import * as profileRepository from '../repositories/profile.repository.js';
import { uploadPdf as uploadPdfToCloudinary } from '../../../utils/cloudinary/uploadPdf.js';
import { uploadImage as uploadImageToCloudinary, deleteCloudinaryAsset } from '../../../utils/cloudinary/uploadImage.js';
import { sendEmail } from '../../../services/email.service.js';
import { hrRoleAssignedEmailTemplate } from '../../../templates/emails/index.js';
import * as chatService from '../../chat/services/chat.service.js';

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

async function getUsers(query, adminId) {
  const { users, total } = await userRepository.findAll(query);
  const usersWithMessageStatus = await Promise.all(
    users.map(async (user) => {
      if (user.role === 'user') {
        return { ...user, hasMessagedAdmin: false };
      }

      const hasMessagedAdmin =
        await chatService.hasUserMessagedAdmin(user._id, adminId);
      return { ...user, hasMessagedAdmin };
    }),
  );

  return {
    users: usersWithMessageStatus,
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
    await chatService.createTeamChatsForUser(userId);

    const profile = await profileRepository.findNameAndPictureByUserId(userId);
    const hrName = profile?.fullName || user.email;

    await sendEmail({
      to: user.email,
      subject: 'Your CandiQ account is now an HR account',
      html: hrRoleAssignedEmailTemplate({ hrName }),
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

  if (
    existingProfile.cv?.publicId &&
    existingProfile.cv.publicId !== cv.publicId
  ) {
    await deleteCloudinaryAsset(existingProfile.cv.publicId);
  }

  return profile.toObject();
}

async function uploadProfilePicture(userId, file) {
  const existingProfile = await profileRepository.findByUserId(userId);
  if (!existingProfile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }

  const image = await uploadImageToCloudinary(file);
  const profile = await profileRepository.updateByUserId(userId, {
    profilePicture: image.url,
    profilePicturePublicId: image.publicId,
  });
  if (!profile) {
    await deleteCloudinaryAsset(image.publicId);
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }

  let oldPublicId = existingProfile.profilePicturePublicId;
  if (!oldPublicId && existingProfile.profilePicture) {
    try {
      const url = new URL(existingProfile.profilePicture);
      if (url.hostname === 'res.cloudinary.com') {
        const match = url.pathname.match(
          /\/upload\/(?:v\d+\/)?(.+)\.[^/.]+$/
        );
        oldPublicId = match?.[1];
      }
    } catch {}
  }
  if (oldPublicId && oldPublicId !== image.publicId) {
    await deleteCloudinaryAsset(oldPublicId);
  }

  return profile.toObject();
}

async function getProfilePicture(userId) {
  const profile = await profileRepository.findByUserId(userId);
  if (!profile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }
  return profile.profilePicture || null;
}

async function getProfile(userId) {
  const profile = await profileRepository.findByUserId(userId);
  if (!profile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }
  return profile;
}

async function getProfileCv(userId) {
  const profile = await profileRepository.findByUserId(userId);
  if (!profile) {
    const error = new Error('Profile not found');
    error.statusCode = 404;
    throw error;
  }
  return profile.cv?.url ? profile.cv : null;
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
  uploadProfilePicture,
  getProfilePicture,
  getProfile,
  getProfileCv,
};
