import { google } from "googleapis";

export const GOOGLE_LOGIN_SCOPES = [
  "openid",
  "email",
  "profile",
];

export const GOOGLE_INTEGRATION_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/forms.body",
  "https://www.googleapis.com/auth/forms.responses.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];

export function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  const integrationRedirectUri =
    process.env.GOOGLE_INTEGRATION_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    const error = new Error("Google OAuth is not configured");
    error.statusCode = 500;
    throw error;
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    integrationRedirectUri,

    authorizationUrl:
      process.env.GOOGLE_AUTHORIZATION_URL ||
      "https://accounts.google.com/o/oauth2/v2/auth",

    tokenUrl:
      process.env.GOOGLE_TOKEN_URL ||
      "https://oauth2.googleapis.com/token",

    tokenInfoUrl:
      process.env.GOOGLE_TOKEN_INFO_URL ||
      "https://oauth2.googleapis.com/tokeninfo",

    userInfoUrl:
      process.env.GOOGLE_USER_INFO_URL ||
      "https://openidconnect.googleapis.com/v1/userinfo",
  };
}

// Client for existing Google Login OAuth
export const oauth2Client = (() => {
  const config = getGoogleOAuthConfig();

  return new google.auth.OAuth2(
    config.clientId,
    config.clientSecret,
    config.redirectUri
  );
})();

// Create a client for login or integration when needed
export function createGoogleOAuthClient(type = "login") {
  const config = getGoogleOAuthConfig();

  const redirectUri =
    type === "integration"
      ? config.integrationRedirectUri
      : config.redirectUri;

  if (!redirectUri) {
    const error = new Error(
      `Google ${type} redirect URI is not configured`
    );
    error.statusCode = 500;
    throw error;
  }

  return new google.auth.OAuth2(
    config.clientId,
    config.clientSecret,
    redirectUri
  );
}
