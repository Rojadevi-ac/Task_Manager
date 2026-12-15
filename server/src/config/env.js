const dotenv = require('dotenv');
dotenv.config();

module.exports = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || 'taskmanager_jwt_secret_dev_fallback_12345',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'taskmanager_refresh_jwt_secret_dev_fallback_12345',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',

  // Scheduled Jobs / Cron Configuration
  CRON_ENABLED: process.env.CRON_ENABLED !== 'false',
  CRON_TIMEZONE: process.env.CRON_TIMEZONE || 'Asia/Kolkata',
  CRON_DEADLINE_REMINDER: process.env.CRON_DEADLINE_REMINDER || '0 9 * * *',
  CRON_OVERDUE_TASKS: process.env.CRON_OVERDUE_TASKS || '0 * * * *',
  CRON_SPRINT_REMINDER: process.env.CRON_SPRINT_REMINDER || '0 9 * * *',
  CRON_RECURRING_TASKS: process.env.CRON_RECURRING_TASKS || '*/15 * * * *',
  CRON_NOTIFICATION_CLEANUP: process.env.CRON_NOTIFICATION_CLEANUP || '0 2 * * *',
  CRON_AI_SPRINT_RISK: process.env.CRON_AI_SPRINT_RISK || '0 8 * * 1-5',
  NOTIFICATION_RETENTION_DAYS: parseInt(process.env.NOTIFICATION_RETENTION_DAYS || '90', 10),

  // Gen AI Configuration (supports Gemini, OpenAI-compatible, or automatic local fallback)
  AI_PROVIDER: process.env.AI_PROVIDER || 'auto',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  AI_MODEL: process.env.AI_MODEL || '',
  AI_EMBEDDING_MODEL: process.env.AI_EMBEDDING_MODEL || '',
};
