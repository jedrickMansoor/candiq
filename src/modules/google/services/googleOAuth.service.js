import crypto, { randomUUID } from "node:crypto";
import {
  getGoogleOAuthConfig,
  GOOGLE_INTEGRATION_SCOPES,
} from "../../../config/google.js";
import GoogleOAuthState from "../models/googleOAuthState.model.js";
import GoogleAccount from "../models/googleAccount.model.js";
import { encrypt, decrypt } from "../../../utils/crypto/encryption.utils.js";
import {
  disconnectGoogleAccount,
  findGoogleAccountByUserIdWithTokens,
  findGoogleAccountByGoogleUserId,
} from "../repositories/google.repository.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const REFRESH_LOCK_DURATION = 30 * 1000;
const REFRESH_WAIT_INTERVAL = 500;
const REFRESH_MAX_WAIT = 15 * 1000;

async function acquireGoogleRefreshLock(userId) {
  const lockId = randomUUID();
  const now = new Date();

  const account = await GoogleAccount.findOneAndUpdate(
    {
      userId,
      isConnected: true,
      $or: [
        { refreshLockExpiresAt: null },
        { refreshLockExpiresAt: { $exists: false } },
        { refreshLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        refreshLockId: lockId,
        refreshLockExpiresAt: new Date(
          now.getTime() + REFRESH_LOCK_DURATION
        ),
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!account) {
    return null;
  }

  return { account, lockId };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForGoogleTokenRefresh(userId) {
  const startTime = Date.now();

  while (Date.now() - startTime < REFRESH_MAX_WAIT) {
    const account = await GoogleAccount.findOne({ userId })
      .select("+accessToken");

    if (!account || !account.isConnected) {
      throw createError(
        "Google account is disconnected. Please reconnect.",
        401
      );
    }

    const refreshThreshold = Date.now() + 5 * 60 * 1000;

    if (
      account.tokenExpiresAt &&
      account.tokenExpiresAt.getTime() > refreshThreshold
    ) {
      return decrypt(account.accessToken);
    }

    await delay(REFRESH_WAIT_INTERVAL);
  }

  throw createError(
    "Google token refresh is taking too long. Please try again.",
    503
  );
}

export async function generateGoogleConnectUrl(userId) {
  const config = getGoogleOAuthConfig();

  if (!config.integrationRedirectUri) {
    throw createError(
      "Google integration redirect URI is not configured",
      500
    );
  }

  const state = crypto.randomBytes(32).toString("hex");

  const stateHash = crypto
    .createHash("sha256")
    .update(state)
    .digest("hex");

  await GoogleOAuthState.create({
    stateHash,
    userId,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const authorizationUrl = new URL(config.authorizationUrl);

  authorizationUrl.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.integrationRedirectUri,
    response_type: "code",
    scope: GOOGLE_INTEGRATION_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();

  return authorizationUrl.toString();
}

export async function requestGoogleToken(params) {
  const config = getGoogleOAuthConfig();

  const body = {
    client_id: config.clientId,
    client_secret: config.clientSecret,
    ...params,
  };

  // Google requires redirect_uri during authorization-code exchange.
  if (params.grant_type === "authorization_code") {
    if (!config.integrationRedirectUri) {
      throw createError(
        "Google integration redirect URI is not configured",
        500
      );
    }

    body.redirect_uri = config.integrationRedirectUri;
  }

  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(body),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data?.access_token) {
    const googleError = data?.error;

    const error = createError(
      googleError === "invalid_grant"
        ? "Google refresh token is expired, revoked, or invalid."
        : "Google token request failed.",
      response.status >= 500 ? 502 : 400
    );

    error.googleError = googleError;
    throw error;
  }

  return data;
}

export async function consumeGoogleOAuthState(state) {
  if (typeof state !== "string" || state.length !== 64) {
    throw createError("Invalid Google OAuth state", 401);
  }

  const stateHash = crypto
    .createHash("sha256")
    .update(state)
    .digest("hex");

  const oauthState = await GoogleOAuthState.findOneAndDelete({
    stateHash,
    expiresAt: { $gt: new Date() },
  });

  if (!oauthState) {
    throw createError(
      "Google OAuth state is invalid, expired or already used",
      401
    );
  }

  return oauthState.userId;
}

export async function getGoogleProfile(accessToken) {
  const config = getGoogleOAuthConfig();

  const response = await fetch(config.userInfoUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const profile = await response.json().catch(() => null);

  if (
    !response.ok ||
    !profile?.sub ||
    !profile?.email ||
    profile.email_verified !== true
  ) {
    throw createError(
      "Unable to verify Google account identity",
      401
    );
  }

  return {
    googleUserId: profile.sub,
    email: profile.email.toLowerCase(),
  };
}

export async function persistGoogleAccount(userId, tokens, profile) {
  const existingAccount = await findGoogleAccountByUserIdWithTokens(userId);

  // A Google account already connected to another Candiq user
  const accountOwner = await findGoogleAccountByGoogleUserId(profile.googleUserId);

  if (accountOwner && accountOwner.userId.toString() !== userId.toString()) {
    throw createError(
      "This Google account is already connected to another Candiq user",
      409
    );
  }

  // Preserve the old refresh token only for the same Google identity.
  const sameGoogleAccount =
    existingAccount?.googleUserId === profile.googleUserId;

  const refreshToken = tokens.refresh_token
    ? encrypt(tokens.refresh_token)
    : sameGoogleAccount
      ? existingAccount.refreshToken
      : null;

  if (!refreshToken) {
    throw createError(
      "Google did not provide a refresh token. Please reconnect with consent.",
      502
    );
  }

  return GoogleAccount.findOneAndUpdate(
    { userId },
    {
      $set: {
        googleUserId: profile.googleUserId,
        googleEmail: profile.email,
        accessToken: encrypt(tokens.access_token),
        refreshToken,
        tokenExpiresAt: new Date(
          Date.now() + tokens.expires_in * 1000
        ),
        scopes: tokens.scope?.split(" ") || [],
        isConnected: true,
        connectedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

export async function getValidGoogleAccessToken(userId) {
  const account = await findGoogleAccountByUserIdWithTokens(userId);

  if (!account || !account.isConnected) {
    throw createError(
      "Please connect your Google account first",
      404
    );
  }

  const refreshThreshold = Date.now() + 5 * 60 * 1000;

  if (
    account.tokenExpiresAt &&
    account.tokenExpiresAt.getTime() > refreshThreshold
  ) {
    return decrypt(account.accessToken);
  }

  return refreshGoogleAccessToken(userId);
}

async function refreshGoogleAccessToken(userId) {
  const lock = await acquireGoogleRefreshLock(userId);

  // Another request is already refreshing this account.
  if (!lock) {
    return waitForGoogleTokenRefresh(userId);
  }

  const { account, lockId } = lock;

  try {
    // Read the latest account data after acquiring the lock.
    const currentAccount = await GoogleAccount.findOne({
      userId,
      refreshLockId: lockId,
    }).select("+accessToken +refreshToken");

    if (!currentAccount || !currentAccount.isConnected) {
      throw createError("Google account is disconnected", 401);
    }

    // Another operation may already have refreshed the token.
    const refreshThreshold = Date.now() + 5 * 60 * 1000;

    if (
      currentAccount.tokenExpiresAt &&
      currentAccount.tokenExpiresAt.getTime() > refreshThreshold
    ) {
      return decrypt(currentAccount.accessToken);
    }

    const currentRefreshToken = decrypt(
      currentAccount.refreshToken
    );

    if (!currentRefreshToken) {
      throw createError(
        "Google refresh token is unavailable",
        401
      );
    }

    let tokens;

    try {
      tokens = await requestGoogleToken({
        grant_type: "refresh_token",
        refresh_token: currentRefreshToken,
      });
    } catch (error) {
      if (error.googleError === "invalid_grant") {
        await GoogleAccount.findOneAndUpdate(
          { userId, refreshLockId: lockId },
          {
            $set: { isConnected: false },
          }
        );

        throw createError(
          "Google refresh token has expired or been revoked. Please reconnect.",
          401
        );
      }

      throw error;
    }

    if (!tokens.access_token || !tokens.expires_in) {
      throw createError(
        "Google returned an invalid token response",
        502
      );
    }

    const update = {
      accessToken: encrypt(tokens.access_token),
      tokenExpiresAt: new Date(
        Date.now() + tokens.expires_in * 1000
      ),
      isConnected: true,
    };

    if (tokens.refresh_token) {
      update.refreshToken = encrypt(tokens.refresh_token);
    }

    const updatedAccount = await GoogleAccount.findOneAndUpdate(
      { userId, refreshLockId: lockId },
      { $set: update },
      { returnDocument: "after" }
    );

    if (!updatedAccount) {
      throw createError(
        "Google token refresh could not be saved",
        500
      );
    }

    return tokens.access_token;
  } finally {
    // Only the request that owns this lock can release it.
    await GoogleAccount.findOneAndUpdate(
      { userId, refreshLockId: lockId },
      {
        $set: {
          refreshLockId: null,
          refreshLockExpiresAt: null,
        },
      }
    );
  }
}

export async function completeGoogleOAuth({
  code,
  state,
  providerError,
}) {
  // Validate state and identify the HR employee.
  const userId = await consumeGoogleOAuthState(state);

  if (providerError) {
    throw createError(
      "Google account authorization was cancelled or denied",
      401
    );
  }

  if (typeof code !== "string" || !code) {
    throw createError("Google authorization code is missing", 400);
  }

  // Exchange authorization code for tokens.
  const tokens = await requestGoogleToken({
    grant_type: "authorization_code",
    code,
  });

  // Retrieve verified Google account identity.
  const profile = await getGoogleProfile(tokens.access_token);

  // Save encrypted tokens against the correct HR employee.
  const account = await persistGoogleAccount(
    userId,
    tokens,
    profile
  );

  return {
    userId,
    googleEmail: account.googleEmail,
    isConnected: account.isConnected,
  };
}

export async function revokeGoogleAccount(userId) {
  const account = await GoogleAccount.findOne({ userId }).select(
    "+refreshToken +accessToken"
  );

  if (!account) {
    throw createError("Google account is not connected", 404);
  }

  // Prefer revoking the refresh token.
  const encryptedToken =
    account.refreshToken || account.accessToken;

  if (encryptedToken) {
    const token = decrypt(encryptedToken);

    try {
      const response = await fetch(
        "https://oauth2.googleapis.com/revoke",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({ token }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();

        // Log only the response status, never the token.
        console.error("Google token revocation failed:", {
          status: response.status,
          error: errorText,
        });
      }
    } catch (error) {
      // Local disconnection must still be possible if Google
      // cannot be reached. Do not log the token.
      console.error("Google revocation request failed:", error.message);
    }
  }

  await disconnectGoogleAccount(userId);

  return { isConnected: false };
}
