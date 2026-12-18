import mongoose from "mongoose";
import {
  generateGoogleConnectUrl,
  completeGoogleOAuth,
  revokeGoogleAccount,
} from "../services/googleOAuth.service.js";
import {
  findGoogleAccountByUserId,
} from "../repositories/google.repository.js";

function createError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function connectGoogleAccount(req, res, next) {
  try {
    const userId = req.user?.id;

    if (req.user?.role !== "hr" && req.user?.role !== "admin") {
      throw createError(
        "Only admins and HR employees can connect Google accounts",
        403
      );
    }

    if (!mongoose.isValidObjectId(userId)) {
      throw createError("Invalid authenticated user", 401);
    }

    const authorizationUrl = await generateGoogleConnectUrl(userId);

    return res.status(200).json({
      message: "Google authorization URL generated successfully",
      authorizationUrl,
    });
  } catch (error) {
    next(error);
  }
}

export async function googleIntegrationCallback(req, res, next) {
  try {
    await completeGoogleOAuth({
      code: req.query.code,
      state: req.query.state,
      providerError: req.query.error,
    });

    const clientUrl = process.env.CLIENT_URL;

    if (!clientUrl) {
      throw createError("CLIENT_URL is not configured", 500);
    }

    return res.redirect(
      `${clientUrl}/settings?google=connected`
    );
  } catch (error) {
    next(error);
  }
}

export async function getGoogleAccountStatus(req, res, next) {
  try {
    if (req.user.role !== "hr" && req.user.role !== "admin") {
      throw createError(
        "Only admins and HR employees can access this resource",
        403
      );
    }

    const account = await findGoogleAccountByUserId(req.user.id);

    return res.status(200).json({
      message: "Google account status retrieved successfully",
      google: {
        isConnected: Boolean(account?.isConnected),
        email: account?.googleEmail || null,
        connectedAt: account?.connectedAt || null,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function disconnectGoogle(req, res, next) {
  try {
    if (req.user.role !== "hr") {
      throw createError("Only HR employees can disconnect Google", 403);
    }

    const result = await revokeGoogleAccount(req.user.id);

    return res.status(200).json({
      message: "Google account disconnected successfully",
      google: result,
    });
  } catch (error) {
    next(error);
  }
}
