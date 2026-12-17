import express from "express";
import {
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
} from "../controllers/auth.controller.js";
import authenticate from "../../../middlewares/auth.middleware.js";
import { isAdmin, isManager } from "../../../middlewares/role.middleware.js";
import validate from "../../../middlewares/validate.middleware.js";
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  changePasswordSchema,
  createHrUserSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  otpPasswordChangeSchema,
} from "../validations/auth.validation.js";

const router = express.Router();

// GOOGLE OAUTH ROUTES
router.get("/google", googleLogin);
router.get("/google/callback", googleCallback);

// AUTHENTICATION ROUTES
router.post("/register", validate(registerSchema), register);
router.post(
  "/create-hr",
  authenticate,
  isAdmin,
  validate(createHrUserSchema),
  createHrUser,
);
router.post("/login", validate(loginSchema), login);
router.post("/logout", logout);
router.post("/refresh", validate(refreshSchema), refresh);
router.get("/me", authenticate, getMe);
router.post(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  changePassword,
);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPassword);
router.post("/verify-otp", validate(verifyOtpSchema), verifyForgotPasswordOtp);
router.post(
  "/otp-password-change",
  validate(otpPasswordChangeSchema),
  otpPasswordChange,
);

export default router;
