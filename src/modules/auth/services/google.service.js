import { randomBytes } from 'node:crypto';
import * as authService from './auth.service.js';
import {
  createUserWithProfile,
  findUserByEmail,
} from '../repositories/auth.repository.js';
import { sendEmail } from '../../../services/email.service.js';
import { welcomeEmailTemplate } from '../../../templates/emails/index.js';

function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    const error = new Error('Google OAuth is not configured');
    error.statusCode = 500;
    throw error;
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    authorizationUrl:
      process.env.GOOGLE_AUTHORIZATION_URL ||
      'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl:
      process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
    tokenInfoUrl:
      process.env.GOOGLE_TOKEN_INFO_URL ||
      'https://oauth2.googleapis.com/tokeninfo',
    userInfoUrl:
      process.env.GOOGLE_USER_INFO_URL ||
      'https://openidconnect.googleapis.com/v1/userinfo',
  };
}

function getGoogleAuthorizationUrl(state) {
  const { authorizationUrl, clientId, redirectUri } = getGoogleOAuthConfig();
  const url = new URL(authorizationUrl);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  }).toString();

  return url.toString();
}

async function readGoogleResponse(response, message) {
  let data;
  try {
    data = await response.json();
  } catch {
    const error = new Error(message);
    error.statusCode = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(message);
    error.statusCode = response.status >= 500 ? 502 : 401;
    throw error;
  }

  return data;
}

async function getVerifiedGoogleProfile(code, config) {
  const tokenResponse = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokens = await readGoogleResponse(
    tokenResponse,
    'Google authentication failed'
  );
  if (!tokens.id_token || !tokens.access_token) {
    const error = new Error('Google authentication returned incomplete tokens');
    error.statusCode = 401;
    throw error;
  }

  const tokenInfoResponse = await fetch(
    `${config.tokenInfoUrl}?id_token=${encodeURIComponent(tokens.id_token)}`
  );
  const tokenInfo = await readGoogleResponse(
    tokenInfoResponse,
    'Google identity verification failed'
  );
  const validIssuer = [
    'accounts.google.com',
    'https://accounts.google.com',
  ].includes(tokenInfo.iss);
  const emailVerified =
    String(tokenInfo.email_verified).toLowerCase() === 'true';
  if (
    tokenInfo.aud !== config.clientId ||
    !validIssuer ||
    !emailVerified ||
    !tokenInfo.email ||
    !tokenInfo.sub
  ) {
    const error = new Error('Google account could not be verified');
    error.statusCode = 401;
    throw error;
  }

  const userInfoResponse = await fetch(config.userInfoUrl, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const userInfo = await readGoogleResponse(
    userInfoResponse,
    'Google profile lookup failed'
  );
  if (
    userInfo.sub !== tokenInfo.sub ||
    (userInfo.email &&
      userInfo.email.toLowerCase() !== tokenInfo.email.toLowerCase())
  ) {
    const error = new Error('Google account could not be verified');
    error.statusCode = 401;
    throw error;
  }

  return {
    email: tokenInfo.email.trim().toLowerCase(),
    fullName: userInfo.name || '',
    profilePicture: userInfo.picture || '',
  };
}

async function findOrCreateGoogleUser(googleProfile) {
  let user = await findUserByEmail(googleProfile.email);
  if (user) {
    return { user, isNew: false };
  }

  try {
    user = await createUserWithProfile(
      googleProfile.email,
      randomBytes(32).toString('hex'),
      {
        createdWith: 'google',
        fullName: googleProfile.fullName,
        profilePicture: googleProfile.profilePicture,
      }
    );
    return { user, isNew: true };
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    user = await findUserByEmail(googleProfile.email);
    if (!user) {
      throw error;
    }
    return { user, isNew: false };
  }
}

async function loginWithGoogle(code) {
  if (typeof code !== 'string' || !code) {
    const error = new Error('Google authorization code is required');
    error.statusCode = 400;
    throw error;
  }

  const config = getGoogleOAuthConfig();
  const googleProfile = await getVerifiedGoogleProfile(code, config);
  const { user, isNew } = await findOrCreateGoogleUser(googleProfile);

  if (isNew) {
    await sendEmail({
      to: user.email,
      subject: 'Welcome to CandiQ',
      html: welcomeEmailTemplate({
        userName: googleProfile.fullName || user.email,
      }),
      text: `Welcome to CandiQ, ${googleProfile.fullName || user.email}!`,
    });
  }

  return authService.createAuthenticatedResult(user);
}

export { getGoogleAuthorizationUrl, loginWithGoogle };
