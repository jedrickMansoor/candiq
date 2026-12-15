import {
  joinGlobalRoom,
  joinHrRoom,
  joinUserRooms,
} from "../rooms/socketRooms.js";

const connectionHandler = async (io, socket, onlineUsers) => {
  const { id, role } = socket.data.user;

  // Add user to online users map
  const userSockets = onlineUsers.get(id) || new Set();

  userSockets.add(socket.id);

  onlineUsers.set(id, userSockets);

  // Join personal, role, and global rooms
  await joinUserRooms(socket);
  await joinGlobalRoom(socket);
  if (role === "hr") {
    await joinHrRoom(socket);
  }

  console.log(`Socket connected: ${socket.id}`);
  console.log(`User: ${id} | Role: ${role}`);
  console.log(`Active sockets: ${userSockets.size}`);

  // Handle disconnection
  socket.on("disconnect", (reason) => {
    const sockets = onlineUsers.get(id);

    if (!sockets) return;

    sockets.delete(socket.id);

    // Remove user only when their last socket disconnects
    if (sockets.size === 0) {
      onlineUsers.delete(id);

      console.log(`User offline: ${id}`);
    } else {
      console.log(`User still online: ${id}`);
      console.log(`Remaining sockets: ${sockets.size}`);
    }

    console.log(`Socket disconnected: ${socket.id} | ${reason}`);
  });
};

export default connectionHandler;
