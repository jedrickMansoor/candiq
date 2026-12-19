import GoogleAccount from "../models/googleAccount.model.js";
import GoogleOAuthState from "../models/googleOAuthState.model.js";

async function createOAuthState(data) {
  return GoogleOAuthState.create(data);
}

async function consumeOAuthState(stateHash) {
  return GoogleOAuthState.findOneAndDelete({ stateHash });
}

async function findGoogleAccountByUserId(userId) {
  return GoogleAccount.findOne({ userId });
}

async function findGoogleAccountByUserIdWithTokens(userId) {
  return GoogleAccount.findOne({ userId }).select("+accessToken +refreshToken");
}

async function findGoogleAccountByGoogleUserId(googleUserId) {
  return GoogleAccount.findOne({ googleUserId });
}

async function saveGoogleAccount(userId, data) {
  return GoogleAccount.findOneAndUpdate(
    { userId },
    { $set: data },
    {
      returnDocument: "after",
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

async function updateGoogleTokens(userId, tokenData) {
  return GoogleAccount.findOneAndUpdate(
    { userId },
    { $set: tokenData },
    {
      returnDocument: "after",
      runValidators: true,
    }
  );
}

async function deleteGoogleAccount(userId) {
  return GoogleAccount.findOneAndDelete({ userId });
}

async function disconnectGoogleAccount(userId) {
  return GoogleAccount.findOneAndUpdate(
    { userId },
    {
      $set: {
        isConnected: false,
        accessToken: null,
        refreshToken: null,
        tokenExpiresAt: null,
        refreshLockId: null,
        refreshLockExpiresAt: null,
      },
    },
    { returnDocument: "after" }
  );
}

export {
  createOAuthState,
  consumeOAuthState,
  findGoogleAccountByUserId,
  findGoogleAccountByUserIdWithTokens,
  findGoogleAccountByGoogleUserId,
  saveGoogleAccount,
  updateGoogleTokens,
  deleteGoogleAccount,
  disconnectGoogleAccount,
};
