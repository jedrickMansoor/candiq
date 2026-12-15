import configureSocket from "../config/socket.js";
import socketAuthMiddleware from "./middlewares/socketAuth.middleware.js";
import connectionHandler from "./handlers/connection.handler.js";

let io;

// userId => Set of socket IDs
const onlineUsers = new Map();

const initializeSocket = (httpServer) => {
  io = configureSocket(httpServer);

  io.use(socketAuthMiddleware);

  io.on("connection", (socket) => {
    connectionHandler(io, socket, onlineUsers).catch((error) => {
      console.error("Failed to initialize socket connection:", error);
      socket.disconnect(true);
    });
  });

  console.log("Socket.IO initialized");

  return io;
};

// Get Socket.IO instance
export const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized.");
  }

  return io;
};

const emitToRoom = (room, data, eventString) => {
  if (typeof eventString !== "string" || !eventString.trim()) {
    throw new TypeError("Socket event name must be a non-empty string.");
  }

  return getIO().to(room).emit(eventString, data);
};

// EMIT TO USER
export const EmitToUser = (data, eventString, userId) => {
  if (!userId) {
    throw new TypeError("User ID is required to send a socket event.");
  }

  return emitToRoom(`user:${userId}`, data, eventString);
};

export const EmitToHr = (data, eventString) =>
  emitToRoom("hr", data, eventString);

export const globalBroadCast = (data, eventString) =>
  emitToRoom("global", data, eventString);

// Get online users map
export const getOnlineUsers = () => onlineUsers;

// Check whether a user is online
export const isUserOnline = (userId) => {
  return onlineUsers.has(userId.toString());
};

// Get all socket IDs of a user
export const getUserSockets = (userId) => {
  return onlineUsers.get(userId.toString()) || new Set();
};

// Get total online users
export const getOnlineUsersCount = () => onlineUsers.size;

export default initializeSocket;
