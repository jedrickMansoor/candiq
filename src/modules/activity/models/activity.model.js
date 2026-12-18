import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    source: {
      type: {
        type: String,
        enum: [
          "job",
          "applicant",
          "interview",
          "user",
        ],
        required: true,
      },

      action: {
        type: String,
        enum: [
          "created",
          "modified",
          "expired",
          "near-to-expire",
          "deleted",
          "sync",
          "new",
        ],
        required: true,
      },

      id: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
      },
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ userId: 1, createdAt: -1 });

const Activity = mongoose.model("Activity", activitySchema);

export default Activity;
