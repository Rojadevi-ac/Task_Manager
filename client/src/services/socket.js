import { io } from 'socket.io-client';
import { useOnlineStore } from '../store/onlineStore';
import { useAuthStore } from '../store/authStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '/';

const isSocketSupported = () => {
  if (import.meta.env.VITE_ENABLE_SOCKET === 'false') return false;
  if (
    !import.meta.env.VITE_SOCKET_URL &&
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.vercel.app')
  ) {
    return false;
  }
  return true;
};

const noopSocket = {
  connected: false,
  on: () => {},
  off: () => {},
  emit: () => {},
  connect: () => {},
  disconnect: () => {},
};

let socket = null;

export const getSocket = () => {
  if (!isSocketSupported()) return noopSocket;
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 15,
      reconnectionDelay: 1000,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        cb({ token: useAuthStore.getState().accessToken });
      },
    });

    // Handle online list broadcast
    socket.on('users:online_list', (data) => {
      if (data && Array.isArray(data.onlineUsers)) {
        useOnlineStore.getState().setOnlineUsers(data.onlineUsers);
      }
    });

    // Handle individual user status change
    socket.on('user:status', (data) => {
      if (data && data.userId) {
        useOnlineStore.getState().setUserStatus(data.userId, data.isOnline);
      }
      if (data && Array.isArray(data.onlineUsers)) {
        useOnlineStore.getState().setOnlineUsers(data.onlineUsers);
      }
    });
  }
  return socket;
};

export const connectSocket = (userId, workspaceId) => {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }

  // Send object with userId and workspaceId for robust online registration
  if (userId) {
    s.emit('user:join', { userId, workspaceId });
  }

  if (workspaceId) {
    s.emit('workspace:join', workspaceId);
  }

  return s;
};

export const requestOnlineUsers = (workspaceId) => {
  const s = getSocket();
  if (s && s.connected) {
    s.emit('users:get_online', workspaceId);
  }
};

export const joinProjectRoom = (projectId) => {
  const s = getSocket();
  if (s && projectId) {
    s.emit('project:join', projectId);
  }
};

export const leaveProjectRoom = (projectId) => {
  const s = getSocket();
  if (s && projectId) {
    s.emit('project:leave', projectId);
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

