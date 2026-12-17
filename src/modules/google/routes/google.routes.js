import express from "express";
import authenticate from "../../../middlewares/auth.middleware.js";

import {
  connectGoogleAccount,
  googleIntegrationCallback,
  getGoogleAccountStatus,
  disconnectGoogle,
} from "../controllers/googleOAuth.controller.js";

const router = express.Router();

// Connect individual HR Google account
router.get("/connect", authenticate, connectGoogleAccount);

// Google OAuth callback
// Public endpoint: OAuth state identifies the initiating HR user.
router.get("/callback", googleIntegrationCallback);

// Get Google account connection status
router.get("/status", authenticate, getGoogleAccountStatus);

// Disconnect Google account
router.delete("/disconnect", authenticate, disconnectGoogle);

export default router;
