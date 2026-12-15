import mongoose from "mongoose";

const jobQuestionSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    type: {
      type: String,
      enum: ["text", "textarea", "number", "select", "boolean"],
      required: true,
    },
    options: {
      type: [String],
      default: [],
    },
    required: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  },
);

// Automatically increment order per job
jobQuestionSchema.pre("save", async function () {
  if (!this.isNew) return;

  const lastQuestion = await this.constructor
    .findOne({ job: this.job })
    .sort({ order: -1 })
    .select("order");

  this.order = lastQuestion ? lastQuestion.order + 1 : 1;
});

const JobQuestion = mongoose.model("JobQuestion", jobQuestionSchema);

export default JobQuestion;
