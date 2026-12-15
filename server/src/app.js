const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');
const { getJobStatus } = require('./jobs');

// Route imports
const authRoutes = require('./routes/authRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');
const teamRoutes = require('./routes/teamRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const subtaskRoutes = require('./routes/subtaskRoutes');
const commentRoutes = require('./routes/commentRoutes');
const attachmentRoutes = require('./routes/attachmentRoutes');
const sprintRoutes = require('./routes/sprintRoutes');
const timeTrackingRoutes = require('./routes/timeTrackingRoutes');
const reportsRoutes = require('./routes/reportsRoutes');
const activityRoutes = require('./routes/activityRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const searchRoutes = require('./routes/searchRoutes');
const adminJobRoutes = require('./routes/adminJobRoutes');
const aiRoutes = require('./routes/aiRoutes');

const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);

  // Security Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false, // allow local client development
    })
  );

  // CORS configuration
  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Workspace-ID'],
    })
  );

  // Rate limiting (generous for standard dashboard usage)
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 2000,
    message: { success: false, message: 'Too many requests, please try again later.' },
  });
  app.use('/api', limiter);

  // Body parser
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Static uploads directory
  app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

  // Health check endpoint (Enhanced)
  app.get('/api/health', (req, res) => {
    const isDbConnected = mongoose.connection.readyState === 1;
    const schedulerInfo = getJobStatus();

    res.status(200).json({
      success: true,
      status: isDbConnected ? 'healthy' : 'degraded',
      database: isDbConnected ? 'connected' : 'disconnected',
      version: '1.0.0',
      service: 'Task Manager Engine',
      cronScheduler: {
        enabled: schedulerInfo.cronEnabled,
        timezone: schedulerInfo.timezone,
        totalJobs: Object.keys(schedulerInfo.jobs).length,
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/teams', teamRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/subtasks', subtaskRoutes);
  app.use('/api/comments', commentRoutes);
  app.use('/api/attachments', attachmentRoutes);
  app.use('/api/sprints', sprintRoutes);
  app.use('/api/time-tracking', timeTrackingRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/activities', activityRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/admin/jobs', adminJobRoutes);
  app.use('/api/ai', aiRoutes);

  // 404 Fallback
  app.use('/api/*', (req, res) => {
    res.status(404).json({ success: false, message: `API route ${req.originalUrl} not found` });
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
