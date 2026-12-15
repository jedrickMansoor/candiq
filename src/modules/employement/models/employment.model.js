import mongoose from 'mongoose';

const employmentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    department: {
      type: String,
      default: null,
    },
    designation: {
      type: String,
      default: null,
    },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'internship', 'remote'],
      default: 'full-time',
    },
    joiningDate: {
      type: Date,
      default: null,
    },
    salary: {
      type: Number,
      default: null,
    },
    employmentStatus: {
      type: String,
      enum: ['active', 'on-leave', 'terminated'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export default mongoose.model('Employment', employmentSchema);
