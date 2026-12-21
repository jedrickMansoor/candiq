import mongoose from 'mongoose';

const conversationSettingsSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      unique: true,
    },
    restrictedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    admins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    messagingPermission: {
      type: String,
      enum: ['all', 'only_admins'],
      default: 'all',
    },
  },
  { timestamps: true }
);

const ConversationSettings = mongoose.model(
  'ConversationSettings',
  conversationSettingsSchema
);

export default ConversationSettings;
