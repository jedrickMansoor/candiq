import mongoose from "mongoose";

const applicantAnswerSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobQuestion",
      required: true,
    },
    answer: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { _id: false },
);

const applicantSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["platform", "google_form", "hr_imported"],
      required: true,
    },
    googleResponseId: {
      type: String,
      trim: true,
      default: undefined,
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      required: function () {
        return this.type === "platform";
      },
      validate: {
        validator: function (value) {
          return this.type === "platform" ? value != null : value == null;
        },
        message: "Applicant user is required only for platform submissions",
      },
    },
    // Applicant contact information
    applicantName: {
      type: String,
      trim: true,
      default: null,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    experience: {
      type: String,
      trim: true,
      default: null,
    },
    cv: {
      url: {
        type: String,
        default: "",
        trim: true,
      },
      publicId: {
        type: String,
        default: "",
        trim: true,
      },
      originalName: {
        type: String,
        default: "",
        trim: true,
      },
    },
    answers: {
      type: [applicantAnswerSchema],
      default: [],
    },
    aiAnalysis: {
      summary: String,
      skills: {
        type: [String],
        default: [],
      },
      experience: String,
    },
    matching: {
      score: Number,
      matchingSkills: {
        type: [String],
        default: [],
      },
      missingSkills: {
        type: [String],
        default: [],
      },
      explanation: String,
    },
    processingStatus: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },
    status: {
      type: String,
      enum: [
        "pending",
        "under_review",
        "shortlisted",
        "interview_scheduled",
        "interviewed",
        "selected",
        "rejected",
        "withdrawn",
      ],
      default: "pending",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Prevent importing the same Google Form response more than once per job.
applicantSchema.index(
  { job: 1, googleResponseId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      googleResponseId: { $type: "string" },
    },
    name: "unique_google_response_per_job",
  }
);

const Applicant = mongoose.model("Applicant", applicantSchema);

export default Applicant;
