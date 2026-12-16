import mongoose from 'mongoose';

const zoomOAuthStateSchema = new mongoose.Schema(
  {
    stateHash: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

zoomOAuthStateSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const ZoomOAuthState = mongoose.model(
  'ZoomOAuthState',
  zoomOAuthStateSchema
);

export default ZoomOAuthState;
