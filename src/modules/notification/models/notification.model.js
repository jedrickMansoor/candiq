import mongoose from 'mongoose';

const notificationSourceSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    type: {
      type: String,
      enum: ['job', 'applicant', 'employee', 'interview', null],
      default: null,
    },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      required: function () {
        return this.senderType === 'user';
      },
    },
    senderType: {
      type: String,
      enum: ['system', 'user'],
      default: 'system',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    type: {
      type: String,
      enum: ['job', 'application', 'interview', 'employee', 'system', 'general'],
      default: 'general',
    },
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    seen: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    source: {
      type: notificationSourceSchema,
      default: null,
      required: function () {
        return this.senderType === 'user';
      },
      validate: {
        validator: function (value) {
          return this.senderType === 'user' ? value != null : value == null;
        },
        message: 'Source is required for user notifications and must be null for system notifications',
      },
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, seen: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
