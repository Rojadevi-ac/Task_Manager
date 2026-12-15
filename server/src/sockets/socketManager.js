const { verifyAccessToken } = require('../utils/jwt');
const User = require('../models/User');
const WorkspaceMember = require('../models/WorkspaceMember');
const Project = require('../models/Project');

let ioInstance = null;

// Map of userId -> Set of socketIds (supports multi-tab & multi-device across any IP)
const onlineUsers = new Map();
// Map of socketId -> { userId, workspaceId }
const socketMetadata = new Map();

const getOnlineUserIds = (workspaceId = null) => {
  if (!workspaceId) {
    return Array.from(onlineUsers.keys());
  }
  const onlineInWorkspace = [];
  socketMetadata.forEach((meta) => {
    if (meta.workspaceId === workspaceId && meta.userId) {
      if (!onlineInWorkspace.includes(meta.userId)) {
        onlineInWorkspace.push(meta.userId);
      }
    }
  });
  return onlineInWorkspace;
};

const hasWorkspaceAccess = async (user, workspaceId) => {
  if (!user || !workspaceId) return false;
  if (user.role === 'super_admin') return true;
  const member = await WorkspaceMember.exists({ workspaceId, userId: user._id });
  return Boolean(member);
};

const initSocket = (io) => {
  ioInstance = io;

  // Authenticate every Socket.IO handshake using the signed JWT access token
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.id).select('+isActive');
      if (!user || !user.isActive) {
        return next(new Error('User account not found or disabled'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid or expired authorization token'));
    }
  });

  io.on('connection', (socket) => {
    const authenticatedUserId = socket.user._id.toString();
    console.log(`[Socket.IO] Client connected: ${socket.id} (user:${authenticatedUserId})`);

    // Join authenticated user's room and register online status
    socket.on('user:join', async (payload = {}) => {
      const rawWorkspaceId = typeof payload === 'object' && payload ? payload.workspaceId : null;
      const wIdStr = rawWorkspaceId ? rawWorkspaceId.toString() : null;

      socket.join(`user:${authenticatedUserId}`);

      if (!onlineUsers.has(authenticatedUserId)) {
        onlineUsers.set(authenticatedUserId, new Set());
      }
      onlineUsers.get(authenticatedUserId).add(socket.id);

      let authorizedWorkspaceId = null;
      if (wIdStr && (await hasWorkspaceAccess(socket.user, wIdStr))) {
        authorizedWorkspaceId = wIdStr;
        socket.join(`workspace:${wIdStr}`);
      }

      socketMetadata.set(socket.id, { userId: authenticatedUserId, workspaceId: authorizedWorkspaceId });

      if (authorizedWorkspaceId) {
        io.to(`workspace:${authorizedWorkspaceId}`).emit('user:status', {
          userId: authenticatedUserId,
          isOnline: true,
          onlineUsers: getOnlineUserIds(authorizedWorkspaceId),
        });
      }

      socket.emit('users:online_list', {
        onlineUsers: getOnlineUserIds(authorizedWorkspaceId),
      });

      console.log(
        `[Socket.IO] User ${authenticatedUserId} online (${onlineUsers.get(authenticatedUserId).size} active sessions)`
      );
    });

    // Join workspace room only if the user has workspace membership
    socket.on('workspace:join', async (workspaceId) => {
      if (!workspaceId) return;
      const wIdStr = workspaceId.toString();
      if (!(await hasWorkspaceAccess(socket.user, wIdStr))) return;

      socket.join(`workspace:${wIdStr}`);
      const meta = socketMetadata.get(socket.id);
      if (meta) {
        meta.workspaceId = wIdStr;
      }

      socket.emit('users:online_list', {
        onlineUsers: getOnlineUserIds(wIdStr),
      });

      console.log(`[Socket.IO] Socket ${socket.id} joined workspace:${wIdStr}`);
    });

    socket.on('workspace:leave', (workspaceId) => {
      if (workspaceId) {
        socket.leave(`workspace:${workspaceId}`);
      }
    });

    // Join project room only if the user belongs to the project's workspace
    socket.on('project:join', async (projectId) => {
      if (!projectId) return;
      const project = await Project.findById(projectId).select('workspaceId').lean();
      if (!project || !(await hasWorkspaceAccess(socket.user, project.workspaceId.toString()))) {
        return;
      }
      socket.join(`project:${projectId}`);
      console.log(`[Socket.IO] Socket ${socket.id} joined project:${projectId}`);
    });

    socket.on('project:leave', (projectId) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    // Client requests immediate online list for an authorized workspace
    socket.on('users:get_online', async (workspaceId) => {
      if (!workspaceId) return;
      const wIdStr = workspaceId.toString();
      if (!(await hasWorkspaceAccess(socket.user, wIdStr))) return;

      socket.emit('users:online_list', {
        onlineUsers: getOnlineUserIds(wIdStr),
      });
    });

    socket.on('disconnect', () => {
      const meta = socketMetadata.get(socket.id);
      if (meta) {
        const { userId, workspaceId } = meta;
        if (userId && onlineUsers.has(userId)) {
          const userSockets = onlineUsers.get(userId);
          userSockets.delete(socket.id);

          if (userSockets.size === 0) {
            onlineUsers.delete(userId);
            // User is completely offline now, notify workspace or everyone
            if (workspaceId) {
              io.to(`workspace:${workspaceId}`).emit('user:status', {
                userId,
                isOnline: false,
                onlineUsers: getOnlineUserIds(workspaceId),
              });
            } else {
              io.emit('user:status', {
                userId,
                isOnline: false,
                onlineUsers: getOnlineUserIds(),
              });
            }
            console.log(`[Socket.IO] User ${userId} is now offline`);
          }
        }
        socketMetadata.delete(socket.id);
      }
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};

const getIO = () => ioInstance;

const emitToWorkspace = (workspaceId, event, data) => {
  if (ioInstance && workspaceId) {
    ioInstance.to(`workspace:${workspaceId}`).emit(event, data);
  }
};

const emitToProject = (projectId, event, data) => {
  if (ioInstance && projectId) {
    ioInstance.to(`project:${projectId}`).emit(event, data);
  }
};

const emitToUser = (userId, event, data) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, data);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToWorkspace,
  emitToProject,
  emitToUser,
  getOnlineUserIds,
};

