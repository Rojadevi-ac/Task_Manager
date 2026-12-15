const cron = require('node-cron');
const env = require('../config/env');
const { runDeadlineReminderJob } = require('./deadlineReminder.job');
const { runOverdueTasksJob } = require('./overdueTasks.job');
const { runSprintReminderJob } = require('./sprintReminder.job');
const { runRecurringTasksJob } = require('./recurringTasks.job');
const { runNotificationCleanupJob } = require('./notificationCleanup.job');
const { runAiSprintRiskJob } = require('./aiSprintRisk.job');

// In-Memory Job Metrics & Status Registry
const jobRegistry = {
  deadlineReminder: {
    name: 'Task Deadline Reminder',
    schedule: env.CRON_DEADLINE_REMINDER,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runDeadlineReminderJob,
  },
  overdueTasks: {
    name: 'Overdue Task Detection',
    schedule: env.CRON_OVERDUE_TASKS,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runOverdueTasksJob,
  },
  sprintReminder: {
    name: 'Sprint Ending Reminder',
    schedule: env.CRON_SPRINT_REMINDER,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runSprintReminderJob,
  },
  recurringTasks: {
    name: 'Recurring Tasks Generator',
    schedule: env.CRON_RECURRING_TASKS,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runRecurringTasksJob,
  },
  notificationCleanup: {
    name: 'Notification Cleanup',
    schedule: env.CRON_NOTIFICATION_CLEANUP,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runNotificationCleanupJob,
  },
  aiSprintRisk: {
    name: 'AI Sprint Risk Digest',
    schedule: env.CRON_AI_SPRINT_RISK,
    status: 'idle',
    lastRun: null,
    lastSuccess: null,
    lastError: null,
    runCount: 0,
    lastStats: null,
    cronTask: null,
    runner: runAiSprintRiskJob,
  },
};

/**
 * Execute a job safely with error boundary and metrics tracking.
 */
const executeJob = async (jobKey) => {
  const job = jobRegistry[jobKey];
  if (!job) {
    throw new Error(`Job '${jobKey}' is not registered`);
  }

  job.status = 'running';
  job.lastRun = new Date();
  job.runCount++;

  try {
    const stats = await job.runner();
    job.status = 'healthy';
    job.lastSuccess = new Date();
    job.lastStats = stats;
    return { success: true, jobKey, stats };
  } catch (error) {
    job.status = 'error';
    job.lastError = {
      message: error.message,
      timestamp: new Date(),
    };
    console.error(`❌ [CRON:Scheduler] Job '${job.name}' encountered an error:`, error.message);
    return { success: false, jobKey, error: error.message };
  }
};

/**
 * Initialize all Cron Jobs with centralized timezone.
 */
const initScheduler = () => {
  if (!env.CRON_ENABLED) {
    console.log('ℹ️ [CRON:Scheduler] Background jobs are disabled via CRON_ENABLED=false');
    return;
  }

  console.log(`🚀 [CRON:Scheduler] Initializing Background Cron Scheduler (Timezone: ${env.CRON_TIMEZONE})...`);

  for (const [key, job] of Object.entries(jobRegistry)) {
    if (!cron.validate(job.schedule)) {
      console.error(`⚠️ [CRON:Scheduler] Invalid cron expression '${job.schedule}' for job '${job.name}'. Skipping.`);
      continue;
    }

    job.cronTask = cron.schedule(
      job.schedule,
      async () => {
        await executeJob(key);
      },
      {
        timezone: env.CRON_TIMEZONE,
      }
    );

    console.log(`📅 [CRON:Scheduler] Registered: "${job.name}" [${job.schedule}] (${env.CRON_TIMEZONE})`);
  }

  console.log('✅ [CRON:Scheduler] All background jobs successfully initialized.');
};

/**
 * Stop and destroy all scheduled cron tasks (useful on server shutdown).
 */
const stopScheduler = () => {
  console.log('🛑 [CRON:Scheduler] Stopping all background cron tasks...');
  for (const job of Object.values(jobRegistry)) {
    if (job.cronTask) {
      job.cronTask.stop();
      job.cronTask = null;
    }
    job.status = 'stopped';
  }
};

/**
 * Retrieve status metrics for all jobs.
 */
const getJobStatus = () => {
  const result = {
    timezone: env.CRON_TIMEZONE,
    cronEnabled: env.CRON_ENABLED,
    timestamp: new Date(),
    jobs: {},
  };

  for (const [key, job] of Object.entries(jobRegistry)) {
    result.jobs[key] = {
      name: job.name,
      schedule: job.schedule,
      status: job.status,
      lastRun: job.lastRun,
      lastSuccess: job.lastSuccess,
      lastError: job.lastError,
      runCount: job.runCount,
      lastStats: job.lastStats,
    };
  }

  return result;
};

/**
 * Manually run a registered job by key.
 */
const runJobByName = async (jobKey) => {
  if (!jobRegistry[jobKey]) {
    throw new Error(`Job '${jobKey}' does not exist. Available jobs: ${Object.keys(jobRegistry).join(', ')}`);
  }
  return await executeJob(jobKey);
};

module.exports = {
  initScheduler,
  stopScheduler,
  getJobStatus,
  runJobByName,
  jobRegistry,
};
