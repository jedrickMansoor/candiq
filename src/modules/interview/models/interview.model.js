import mongoose from "mongoose";

const interviewSchema = new mongoose.Schema(
  {
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Applicant",
      required: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["scheduled", "completed", "cancelled", "no_show"],
      default: "scheduled",
    },
    interview: {
      scheduledAt: {
        type: Date,
        default: null,
      },
      location: {
        type: String,
        trim: true,
        default: "",
      },
      meetingLink: {
        type: String,
        trim: true,
        default: "",
      },
      notes: {
        type: String,
        trim: true,
        default: "",
      },
    },
    zoomMeeting: {
      meetingId: {
        type: String,
        default: null,
      },
      hostEmail: {
        type: String,
        lowercase: true,
        trim: true,
        default: null,
      },
      joinUrl: {
        type: String,
        default: null,
      },
      startUrl: {
        type: String,
        default: null,
        select: false,
      },
      password: {
        type: String,
        default: null,
        select: false,
      },
      timezone: {
        type: String,
        default: "Asia/Karachi",
      },
    },
    googleCalendar: {
      eventId: {
        type: String,
        default: null,
      },
      calendarId: {
        type: String,
        default: null,
      },
      syncStatus: {
        type: String,
        enum: ["pending", "synced", "failed"],
        default: "pending",
      },
    },
  },
  { timestamps: true },
);

const Interview = mongoose.model("Interview", interviewSchema);

export default Interview;
