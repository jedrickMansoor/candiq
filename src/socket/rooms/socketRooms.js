export const joinUserRooms = async (socket) => {
  const { id, role } = socket.data.user;

  await socket.join(`user:${id}`);
  await socket.join(`role:${role}`);
};

export const leaveUserRooms = async (socket) => {
  const { id, role } = socket.data.user;

  await socket.leave(`user:${id}`);
  await socket.leave(`role:${role}`);
};

export const joinHrRoom = async (socket) => {
  await socket.join('hr');
};

export const leaveHrRoom = async (socket) => {
  await socket.leave('hr');
};

export const joinGlobalRoom = async (socket) => {
  await socket.join('global');
};

export const leaveGlobalRoom = async (socket) => {
  await socket.leave('global');
};
