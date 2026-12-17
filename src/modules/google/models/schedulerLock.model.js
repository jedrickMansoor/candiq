import mongoose from 'mongoose';

const schedulerLockSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    ownerId: {
      type: String,
      default: null,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const SchedulerLock = mongoose.model(
  'SchedulerLock',
  schedulerLockSchema
);

export default SchedulerLock;
