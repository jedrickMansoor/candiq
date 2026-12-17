import { google } from "googleapis";

export function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    const error = new Error("Google OAuth is not configured");
    error.statusCode = 500;
    throw error;
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    authorizationUrl:
      process.env.GOOGLE_AUTHORIZATION_URL ||
      "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl:
      process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
    tokenInfoUrl:
      process.env.GOOGLE_TOKEN_INFO_URL ||
      "https://oauth2.googleapis.com/tokeninfo",
    userInfoUrl:
      process.env.GOOGLE_USER_INFO_URL ||
      "https://openidconnect.googleapis.com/v1/userinfo",
  };
}

const config = getGoogleOAuthConfig();

export const oauth2Client = new google.auth.OAuth2(
  config.clientId,
  config.clientSecret,
  config.redirectUri,
);

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
];
