import {
  generateAccessToken,
  generateRefreshToken,
} from './jwt/jwt.utils.js';

function validateCredentials(email, password) {
  if (!email || !password) {
    const error = new Error('Email and password are required');
    error.statusCode = 400;
    throw error;
  }
}

function createTokenPayload(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
  };
}

function generateTokenPair(user) {
  const payload = createTokenPayload(user);
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
  };
}

export { validateCredentials, generateTokenPair };
