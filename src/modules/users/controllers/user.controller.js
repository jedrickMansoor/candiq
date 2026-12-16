import * as userService from '../services/user.service.js';

async function getUser(req, res, next) {
  try {
    const user = await userService.getUser(req.params.id);
    res.json(user);
  } catch (error) {
    next(error);
  }
}

async function getUsers(req, res, next) {
  try {
    const result = await userService.getUsers(res.locals.validatedQuery);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const user = await userService.updateUserRole(req.params.id, req.body.role);
    res.json({
      message: 'User role updated successfully',
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function updateProfile(req, res, next) {
  try {
    const profile = await userService.updateProfile(req.user.id, req.body);
    res.json({
      message: 'Profile updated successfully',
      profile,
    });
  } catch (error) {
    next(error);
  }
}

async function uploadProfileCv(req, res, next) {
  try {
    if (!req.file) {
      const error = new Error('A PDF file must be provided in the cv field');
      error.statusCode = 400;
      throw error;
    }

    const profile = await userService.uploadProfileCv(req.user.id, req.file);
    res.json({
      message: 'CV uploaded successfully',
      profile,
    });
  } catch (error) {
    next(error);
  }
}

export { getUser, getUsers, updateUserRole, updateProfile, uploadProfileCv };
