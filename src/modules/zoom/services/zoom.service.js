import { randomBytes, createHash } from 'node:crypto';

import getZoomConfig from '../../../config/zoom.js';
import {
  encrypt,
  decrypt,
} from '../../../utils/crypto/encryption.utils.js';
import {
  createOAuthState,
  consumeOAuthState,
  findZoomAccountByZoomUserId,
  findZoomAccountByUserId,
  saveZoomAccount,
  updateZoomTokens,
  deleteZoomAccount,
} from '../repositories/zoom.repository.js';

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function hashState(state) {
  return createHash('sha256').update(state).digest('hex');
}

async function getZoomAuthorizationUrl(userId) {
  const config = getZoomConfig();
  const state = randomBytes(32).toString('hex');

  await createOAuthState({
    stateHash: hashState(state),
    userId,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const url = new URL(config.authorizationUrl);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    state,
  }).toString();

  return url.toString();
}

async function requestZoomToken(params) {
  const config = getZoomConfig();
  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString('base64');

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.access_token) {
    throw createError(
      'Zoom token request failed',
      response.status >= 500 ? 502 : 401
    );
  }

  return data;
}

async function refreshZoomAccessToken(account) {
  console.log('Refreshing Zoom access token...');

  const currentRefreshToken = decrypt(account.refreshToken);

  if (!currentRefreshToken) {
    throw createError('Zoom refresh token is unavailable', 401);
  }

  const tokens = await requestZoomToken({
    grant_type: 'refresh_token',
    refresh_token: currentRefreshToken,
  });

  if (!tokens.refresh_token) {
    throw createError('Zoom did not return a new refresh token', 502);
  }

  await updateZoomTokens(account.userId, {
    accessToken: encrypt(tokens.access_token),
    refreshToken: encrypt(tokens.refresh_token),
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    isConnected: true,
  });

  console.log('Zoom token refreshed and saved successfully.');

  return tokens.access_token;
}

async function getValidZoomAccessToken(userId) {
  const account = await findZoomAccountByUserId(userId);

  if (!account || !account.isConnected) {
    throw createError('Please connect your Zoom account first', 404);
  }

  const refreshThreshold = Date.now() + 2 * 60 * 60 * 1000;

  if (account.expiresAt.getTime() > refreshThreshold) {
    return decrypt(account.accessToken);
  }

  return refreshZoomAccessToken(account);
}

async function createZoomMeeting(userId, meetingData) {
  const {
    topic,
    scheduledAt,
    duration = 30,
    timezone = 'Asia/Karachi',
    agenda = '',
  } = meetingData;

  if (!topic || !scheduledAt) {
    throw createError('Meeting topic and scheduled date are required', 400);
  }

  const startTime = new Date(scheduledAt);

  if (Number.isNaN(startTime.getTime())) {
    throw createError('Invalid meeting date', 400);
  }

  if (startTime.getTime() <= Date.now()) {
    throw createError('Meeting must be scheduled in the future', 400);
  }

  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    throw createError('Invalid meeting duration', 400);
  }

  const accessToken = await getValidZoomAccessToken(userId);
  const config = getZoomConfig();

  const response = await fetch(`${config.apiUrl}/users/me/meetings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      topic,
      type: 2,
      start_time: startTime.toISOString(),
      duration,
      timezone,
      agenda,
      settings: {
        waiting_room: true,
        join_before_host: false,
        mute_upon_entry: true,
        host_video: true,
        participant_video: true,
      },
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.id || !data?.join_url) {
    console.error('Zoom meeting creation failed:', data);

    throw createError(
      'Unable to create Zoom meeting',
      response.status >= 500 ? 502 : 400
    );
  }

  return {
    meetingId: String(data.id),
    hostEmail: data.host_email || null,
    password: data.password || null,
    startUrl: data.start_url || null,
    joinUrl: data.join_url,
    timezone,
  };
}

async function deleteZoomMeeting(userId, meetingId) {
  if (!meetingId) {
    throw createError('Zoom meeting ID is required', 400);
  }

  const accessToken = await getValidZoomAccessToken(userId);
  const config = getZoomConfig();

  const response = await fetch(
    `${config.apiUrl}/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 404) {
    throw createError(
      'Unable to delete Zoom meeting',
      response.status >= 500 ? 502 : 400
    );
  }

  return true;
}

async function updateZoomMeeting(userId, meetingId, meetingData) {
  if (!meetingId) {
    throw createError('Zoom meeting ID is required', 400);
  }

  const accessToken = await getValidZoomAccessToken(userId);
  const config = getZoomConfig();
  const {
    topic,
    scheduledAt,
    duration = 30,
    timezone = 'Asia/Karachi',
    agenda = '',
  } = meetingData;
  const startDate = new Date(scheduledAt);

  if (Number.isNaN(startDate.getTime()) || startDate <= new Date()) {
    throw createError('A valid future interview date is required', 400);
  }

  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    throw createError('Duration must be between 1 and 1440 minutes', 400);
  }

  const payload = {
    topic,
    start_time: startDate.toISOString(),
    duration,
    timezone,
    agenda,
  };

  const response = await fetch(
    `${config.apiUrl}/meetings/${encodeURIComponent(meetingId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  const responseText = await response.text();
  let responseData;

  try {
    responseData = responseText ? JSON.parse(responseText) : null;
  } catch {
    responseData = responseText;
  }

  if (!response.ok) {
    console.error('Zoom Update Meeting Error:', {
      status: response.status,
      response: responseData,
      meetingId,
    });

    throw createError(
      'Unable to update Zoom meeting',
      response.status >= 500 ? 502 : 400
    );
  }

  return true;
}

async function getZoomMeetingStartUrl(userId, meetingId) {
  if (!meetingId) {
    throw createError('Zoom meeting ID is required', 400);
  }

  const accessToken = await getValidZoomAccessToken(userId);
  const config = getZoomConfig();
  const response = await fetch(
    `${config.apiUrl}/meetings/${encodeURIComponent(meetingId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.start_url) {
    throw createError('Unable to retrieve Zoom meeting', 502);
  }

  return data.start_url;
}

async function getZoomProfile(accessToken) {
  const config = getZoomConfig();
  const response = await fetch(`${config.apiUrl}/users/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.id) {
    throw createError(
      'Unable to retrieve Zoom account information',
      response.status >= 500 ? 502 : 401
    );
  }

  return {
    zoomUserId: data.id,
    email: data.email?.trim().toLowerCase(),
    displayName: [data.first_name, data.last_name]
      .filter(Boolean)
      .join(' '),
  };
}

async function persistZoomAccount(userId, tokens, profile) {
  if (!tokens.refresh_token) {
    throw createError('Zoom did not return a refresh token', 502);
  }

  const existingAccount = await findZoomAccountByZoomUserId(
    profile.zoomUserId
  );

  if (
    existingAccount &&
    existingAccount.userId.toString() !== userId.toString()
  ) {
    throw createError(
      'This Zoom account is already connected to another Candiq user',
      409
    );
  }

  return saveZoomAccount(userId, {
    zoomUserId: profile.zoomUserId,
    email: profile.email,
    displayName: profile.displayName,
    accessToken: encrypt(tokens.access_token),
    refreshToken: encrypt(tokens.refresh_token),
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    scopes: tokens.scope?.split(' ') || [],
    isConnected: true,
  });
}

async function connectZoomAccount(code, state) {
  if (!code || !state) {
    throw createError('Authorization code and state are required');
  }

  const oauthState = await consumeOAuthState(hashState(state));

  if (!oauthState || oauthState.expiresAt <= new Date()) {
    throw createError('Invalid or expired Zoom authorization state', 403);
  }

  const config = getZoomConfig();
  const tokens = await requestZoomToken({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
  });
  const profile = await getZoomProfile(tokens.access_token);

  if (!profile.email) {
    throw createError('Zoom account email is unavailable', 422);
  }

  await persistZoomAccount(oauthState.userId, tokens, profile);

  return {
    userId: oauthState.userId,
    email: profile.email,
    displayName: profile.displayName,
  };
}

async function getZoomConnectionStatus(userId) {
  const account = await findZoomAccountByUserId(userId);

  if (!account || !account.isConnected) {
    return {
      isConnected: false,
      account: null,
    };
  }

  return {
    isConnected: true,
    account: {
      email: account.email,
      displayName: account.displayName,
      connectedAt: account.createdAt,
    },
  };
}

async function revokeZoomAccessToken(accessToken) {
  const config = getZoomConfig();
  const credentials = Buffer.from(
    `${config.clientId}:${config.clientSecret}`
  ).toString('base64');
  const body = new URLSearchParams({ token: accessToken });

  const response = await fetch('https://zoom.us/oauth/revoke', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (!response.ok) {
    throw createError('Unable to revoke Zoom authorization', 502);
  }

  return true;
}

async function disconnectZoomAccount(userId) {
  const account = await findZoomAccountByUserId(userId);

  if (!account) {
    return {
      isConnected: false,
      message: 'No Zoom account is connected',
    };
  }

  const accessToken = await getValidZoomAccessToken(userId);
  await revokeZoomAccessToken(accessToken);
  await deleteZoomAccount(userId);

  return {
    isConnected: false,
    message: 'Zoom account disconnected successfully',
  };
}

export {
  getZoomAuthorizationUrl,
  connectZoomAccount,
  requestZoomToken,
  getValidZoomAccessToken,
  createZoomMeeting,
  deleteZoomMeeting,
  updateZoomMeeting,
  getZoomMeetingStartUrl,
  getZoomConnectionStatus,
  disconnectZoomAccount,
  revokeZoomAccessToken,
  getZoomProfile,
};