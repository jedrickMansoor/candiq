import ZoomAccount from '../models/zoom-account.model.js';
import ZoomOAuthState from '../models/zoom-oauth-state.model.js';

async function createOAuthState(data) {
  return ZoomOAuthState.create(data);
}

async function consumeOAuthState(stateHash) {
  return ZoomOAuthState.findOneAndDelete({ stateHash });
}

async function findZoomAccountByUserId(userId) {
  return ZoomAccount.findOne({ userId }).select('+accessToken +refreshToken');
}

async function findZoomAccountByZoomUserId(zoomUserId) {
  return ZoomAccount.findOne({ zoomUserId });
}

async function saveZoomAccount(userId, data) {
  return ZoomAccount.findOneAndUpdate(
    { userId },
    { $set: data },
    {
      returnDocument: 'after',
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

async function updateZoomTokens(userId, tokenData) {
  return ZoomAccount.findOneAndUpdate(
    { userId },
    { $set: tokenData },
    {
      returnDocument: 'after',
      runValidators: true,
    }
  );
}

async function deleteZoomAccount(userId) {
  return ZoomAccount.findOneAndDelete({ userId });
}

export {
  createOAuthState,
  consumeOAuthState,
  findZoomAccountByUserId,
  findZoomAccountByZoomUserId,
  saveZoomAccount,
  updateZoomTokens,
  deleteZoomAccount,
};