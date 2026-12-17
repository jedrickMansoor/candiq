import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      default: null,
    },
    requirements: {
      type: [String],
      required: true,
    },
    responsibilities: {
      type: [String],
      default: [],
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'internship', 'remote'],
      required: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    salary: {
      min: {
        type: Number,
        min: 0,
      },
      max: {
        type: Number,
        min: 0,
      },
      currency: {
        type: String,
        default: 'PKR',
      },
    },
    experience: {
      min: {
        type: Number,
        min: 0,
        default: 0,
      },
      max: {
        type: Number,
        min: 0,
      },
    },
    skills: {
      type: [String],
      default: [],
    },
    vacancies: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    deadline: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'closed'],
      default: 'draft',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    googleForm: {
      formId: {
        type: String,
        default: null,
      },
      formUrl: {
        type: String,
        default: null,
      },
      isCreated: {
        type: Boolean,
        default: false,
      },
      isPublished: {
        type: Boolean,
        default: false,
      },
      createdAt: {
        type: Date,
        default: null,
      },

      lastSyncedAt: {
        type: Date,
        default: null,
      },

      lastSyncStatus: {
        type: String,
        enum: ['success', 'partial', 'failed'],
        default: null,
      },

      lastSyncSummary: {
        totalResponses: {
          type: Number,
          default: 0,
        },
        imported: {
          type: Number,
          default: 0,
        },
        skipped: {
          type: Number,
          default: 0,
        },
        failed: {
          type: Number,
          default: 0,
        },
      },

      applicantFieldMappings: {
        name: {
          type: String,
          default: null,
        },
        email: {
          type: String,
          default: null,
        },
        phone: {
          type: String,
          default: null,
        },
      },

      // Google Forms question ID -> MongoDB JobQuestion ID
      questionMappings: [
        {
          googleQuestionId: {
            type: String,
            required: true,
          },
          jobQuestionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'JobQuestion',
            required: true,
          },
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

const Job = mongoose.model('Job', jobSchema);

export default Job;
