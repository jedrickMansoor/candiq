import mongoose from "mongoose";

const googleAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    googleUserId: {
      type: String,
      required: true,
      unique: true,
    },

    googleEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    accessToken: {
      type: String,
      select: false,
      default: null,
    },

    refreshToken: {
      type: String,
      select: false,
      default: null,
    },

    tokenExpiresAt: {
      type: Date,
      default: null,
    },

    scopes: {
      type: [String],
      default: [],
    },

    isConnected: {
      type: Boolean,
      default: true,
    },

    connectedAt: {
      type: Date,
      default: Date.now,
    },

    refreshLockId: {
      type: String,
      default: null,
      select: false,
    },

    refreshLockExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

const GoogleAccount = mongoose.model(
  "GoogleAccount",
  googleAccountSchema
);

export default GoogleAccount;
