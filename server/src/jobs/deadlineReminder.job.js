const Task = require('../models/Task');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const { sendNotification } = require('../utils/notificationService');

/**
 * Job 1 — Task Deadline Reminder
 * Runs daily to notify assignees of tasks approaching their due date (due within 24-36 hours).
 */
const runDeadlineReminderJob = async () => {
  const startTime = Date.now();
  console.log('⏰ [CRON:DeadlineReminder] Job execution started');

  const stats = {
    processed: 0,
    notified: 0,
    skipped: 0,
    durationMs: 0,
  };

  try {
    const now = new Date();
    // Window: from now up to 36 hours ahead
    const windowStart = now;
    const windowEnd = new Date(now.getTime() + 36 * 60 * 60 * 1000);

    const tasks = await Task.find({
      isArchived: false,
      status: { $ne: 'completed' },
      dueDate: { $gte: windowStart, $lte: windowEnd },
      assigneeId: { $ne: null },
    })
      .populate('assigneeId', '_id name email')
      .populate('projectId', '_id name key')
      .populate('reporterId', '_id name email');

    stats.processed = tasks.length;
    console.log(`⏰ [CRON:DeadlineReminder] Found ${tasks.length} task(s) approaching deadline`);

    for (const task of tasks) {
      // Safe check for assignee
      if (!task.assigneeId) {
        stats.skipped++;
        continue;
      }

      // Duplicate Prevention Check:
      // If task was already notified within the last 20 hours, skip.
      if (task.lastDeadlineNotifiedAt) {
        const hoursSinceLast = (now.getTime() - new Date(task.lastDeadlineNotifiedAt).getTime()) / (1000 * 60 * 60);
        if (hoursSinceLast < 20) {
          stats.skipped++;
          continue;
        }
      }

      // Check Notification collection directly to guarantee idempotency
      const existingNotification = await Notification.findOne({
        recipientId: task.assigneeId._id,
        taskId: task._id,
        type: 'deadline_approaching',
        createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      });

      if (existingNotification) {
        stats.skipped++;
        continue;
      }

      // Format clean due string
      const dueFormatted = new Date(task.dueDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const message = `Task [${task.key}] "${task.title}" is due on ${dueFormatted}.`;

      // Create Notification and broadcast via Socket.IO
      await sendNotification({
        recipientId: task.assigneeId._id,
        senderId: task.reporterId?._id || task.assigneeId._id,
        workspaceId: task.workspaceId,
        projectId: task.projectId?._id,
        taskId: task._id,
        type: 'deadline_approaching',
        title: 'Deadline Approaching',
        message,
        link: `/projects/${task.projectId?._id}?task=${task._id}`,
      });

      // Update task notification timestamp
      task.lastDeadlineNotifiedAt = now;
      await task.save();

      // Log activity
      await Activity.create({
        workspaceId: task.workspaceId,
        projectId: task.projectId?._id,
        taskId: task._id,
        userId: task.reporterId?._id || task.assigneeId._id,
        action: 'deadline_reminder_generated',
        entityType: 'task',
        entityTitle: task.title,
        details: { key: task.key, dueDate: task.dueDate },
      });

      stats.notified++;
    }

    stats.durationMs = Date.now() - startTime;
    console.log(
      `✅ [CRON:DeadlineReminder] Completed in ${stats.durationMs}ms. Notified: ${stats.notified}, Skipped: ${stats.skipped}`
    );
    return stats;
  } catch (error) {
    console.error('❌ [CRON:DeadlineReminder] Error during job execution:', error);
    throw error;
  }
};

module.exports = { runDeadlineReminderJob };
