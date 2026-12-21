import { randomBytes, timingSafeEqual } from "node:crypto";
import * as authService from "../services/auth.service.js";
import * as googleService from "../services/google.service.js";
import {
  clearTokenCookies,
  clearGoogleOAuthStateCookie,
  setGoogleOAuthStateCookie,
  setTokenCookies,
} from "../../../utils/auth-cookie.utils.js";

// GOOGLE CONTROLLERS FUNCS
function statesMatch(queryState, cookieState) {
  if (typeof queryState !== "string" || typeof cookieState !== "string") {
    return false;
  }

  const queryStateBuffer = Buffer.from(queryState);
  const cookieStateBuffer = Buffer.from(cookieState);
  return (
    queryStateBuffer.length === cookieStateBuffer.length &&
    timingSafeEqual(queryStateBuffer, cookieStateBuffer)
  );
}

// Generating URL for frontend to choose account
function googleLogin(req, res, next) {
  try {
    const state = randomBytes(32).toString("hex");
    const authorizationUrl = googleService.getGoogleAuthorizationUrl(state);
    setGoogleOAuthStateCookie(res, state);
    res.redirect(authorizationUrl);
  } catch (error) {
    next(error);
  }
}

// After selecting account
async function googleCallback(req, res, next) {
  const state = req.query.state;
  const cookieState = req.cookies.googleOAuthState;
  clearGoogleOAuthStateCookie(res);

  try {
    if (req.query.error) {
      const error = new Error("Google authentication was cancelled or denied");
      error.statusCode = 401;
      throw error;
    }

    if (!statesMatch(state, cookieState)) {
      const error = new Error("Invalid Google OAuth state");
      error.statusCode = 401;
      throw error;
    }

    if (!process.env.CLIENT_URL) {
      const error = new Error("CLIENT_URL must be set for Google OAuth");
      error.statusCode = 500;
      throw error;
    }

    const result = await googleService.loginWithGoogle(req.query.code);
    setTokenCookies(res, result.tokens);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback`);
  } catch (error) {
    next(error);
  }
}

// PLATFORM CONTROLLERS FUNCS
async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    setTokenCookies(res, result.tokens);

    res.status(201).json({
      message: "Registration successful",
      user: {
        id: result.user._id,
        email: result.user.email,
        role: result.user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function createHrUser(req, res, next) {
  try {
    const user = await authService.createHrUser(req.body);
    res.status(201).json({
      message: "HR user created successfully",
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        profile: { fullName: req.body.fullName },
      },
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    setTokenCookies(res, result.tokens);

    console.log("Set-Cookie headers:", res.getHeader("Set-Cookie"));

    res.json({
      message: "Login successful",
      user: {
        id: result.user._id,
        email: result.user.email,
        role: result.user.role,
        profile: result.profile,
        employment: result.employment,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

function logout(req, res, next) {
  try {
    clearTokenCookies(res);
    res.json({ message: "Logout successful" });
  } catch (error) {
    next(error);
  }
}

async function refresh(req, res, next) {
  try {
    const tokens = await authService.refresh(req.cookies.refreshToken);
    setTokenCookies(res, tokens);
    res.json({ message: "Tokens refreshed" });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;
    const tokens = await authService.changePassword(
      req.user.id,
      oldPassword,
      newPassword,
    );
    setTokenCookies(res, tokens);
    res.json({ message: "Password changed successfully" });
  } catch (error) {
    next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.forgotPassword(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function verifyForgotPasswordOtp(req, res, next) {
  try {
    const result = await authService.verifyForgotPasswordOtp(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function otpPasswordChange(req, res, next) {
  try {
    const result = await authService.changePasswordWithOtp(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export {
  googleLogin,
  googleCallback,
  register,
  createHrUser,
  login,
  getMe,
  logout,
  refresh,
  changePassword,
  forgotPassword,
  verifyForgotPasswordOtp,
  otpPasswordChange,
};
