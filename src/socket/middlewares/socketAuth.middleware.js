import { parseCookie } from 'cookie';
import mongoose from 'mongoose';
import User from '../../modules/users/models/user.model.js';
import { verifyAccessToken } from '../../utils/jwt/jwt.utils.js';

const socketAuthMiddleware = async (socket, next) => {
  const cookieHeader = socket.handshake.headers.cookie;
  if (!cookieHeader) {
    return next(new Error('Authentication required. No cookies found.'));
  }

  let cookies;
  try {
    cookies = parseCookie(cookieHeader);
  } catch {
    return next(new Error('Invalid cookie header.'));
  }

  const token = cookies.accessToken;
  if (!token) {
    return next(new Error('Access token not found.'));
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    return next(new Error('Invalid or expired authentication token.'));
  }

  const userId =
    decoded && typeof decoded === 'object'
      ? decoded.userId || decoded.id || decoded._id
      : null;
  if (!mongoose.isValidObjectId(userId)) {
    return next(new Error('Invalid or expired authentication token.'));
  }

  try {
    const user = await User.findById(userId).select('_id role');
    if (!user) {
      return next(new Error('User not found.'));
    }

    socket.data.user = {
      id: user._id.toString(),
      role: user.role,
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

export default socketAuthMiddleware;
