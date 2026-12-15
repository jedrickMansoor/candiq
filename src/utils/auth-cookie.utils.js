const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
};

const googleOAuthStateCookieOptions = {
  ...cookieOptions,
  path: '/api/auth/google/callback',
};

function setTokenCookies(res, tokens) {
  res.cookie('accessToken', tokens.accessToken, {
    ...cookieOptions,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie('refreshToken', tokens.refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearTokenCookies(res) {
  res.clearCookie('accessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}

function setGoogleOAuthStateCookie(res, state) {
  res.cookie('googleOAuthState', state, {
    ...googleOAuthStateCookieOptions,
    maxAge: 10 * 60 * 1000,
  });
}

function clearGoogleOAuthStateCookie(res) {
  res.clearCookie('googleOAuthState', googleOAuthStateCookieOptions);
}

export {
  setTokenCookies,
  clearTokenCookies,
  setGoogleOAuthStateCookie,
  clearGoogleOAuthStateCookie,
};
