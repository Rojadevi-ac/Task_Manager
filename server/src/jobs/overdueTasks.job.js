const Task = require('../models/Task');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const { sendNotification } = require('../utils/notificationService');

/**
 * Job 2 — Overdue Task Detection
 * Runs periodically (hourly) to identify overdue incomplete tasks and alert assignees.
 */
const runOverdueTasksJob = async () => {
  const startTime = Date.now();
  console.log('🚨 [CRON:OverdueTasks] Job execution started');

  const stats = {
    processed: 0,
    markedOverdue: 0,
    notified: 0,
    skipped: 0,
    durationMs: 0,
  };

  try {
    const now = new Date();

    const overdueTasks = await Task.find({
      isArchived: false,
      status: { $ne: 'completed' },
      dueDate: { $lt: now },
    })
      .populate('assigneeId', '_id name email')
      .populate('projectId', '_id name key')
      .populate('reporterId', '_id name email');

    stats.processed = overdueTasks.length;
    console.log(`🚨 [CRON:OverdueTasks] Found ${overdueTasks.length} overdue task(s)`);

    for (const task of overdueTasks) {
      // Mark task as overdue in database
      if (!task.isOverdue) {
        task.isOverdue = true;
        stats.markedOverdue++;
      }

      // If no assignee, we marked it overdue but cannot notify
      if (!task.assigneeId) {
        await task.save();
        stats.skipped++;
        continue;
      }

      // Duplicate Prevention Check:
      // Max 1 overdue notification per 24 hours per task
      if (task.lastOverdueNotifiedAt) {
        const hoursSinceLast = (now.getTime() - new Date(task.lastOverdueNotifiedAt).getTime()) / (1000 * 60 * 60);
        if (hoursSinceLast < 24) {
          await task.save();
          stats.skipped++;
          continue;
        }
      }

      // Check notification collection directly for duplicate within last 24h
      const existingNotification = await Notification.findOne({
        recipientId: task.assigneeId._id,
        taskId: task._id,
        type: 'task_overdue',
        createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      });

      if (existingNotification) {
        await task.save();
        stats.skipped++;
        continue;
      }

      const dueFormatted = new Date(task.dueDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const message = `Task [${task.key}] "${task.title}" is overdue (was due on ${dueFormatted}).`;

      // Create Notification and broadcast via Socket.IO
      await sendNotification({
        recipientId: task.assigneeId._id,
        senderId: task.reporterId?._id || task.assigneeId._id,
        workspaceId: task.workspaceId,
        projectId: task.projectId?._id,
        taskId: task._id,
        type: 'task_overdue',
        title: 'Task Overdue',
        message,
        link: `/projects/${task.projectId?._id}?task=${task._id}`,
      });

      task.lastOverdueNotifiedAt = now;
      await task.save();

      // Log activity
      await Activity.create({
        workspaceId: task.workspaceId,
        projectId: task.projectId?._id,
        taskId: task._id,
        userId: task.reporterId?._id || task.assigneeId._id,
        action: 'overdue_reminder_generated',
        entityType: 'task',
        entityTitle: task.title,
        details: { key: task.key, dueDate: task.dueDate },
      });

      stats.notified++;
    }

    stats.durationMs = Date.now() - startTime;
    console.log(
      `✅ [CRON:OverdueTasks] Completed in ${stats.durationMs}ms. Marked: ${stats.markedOverdue}, Notified: ${stats.notified}, Skipped: ${stats.skipped}`
    );
    return stats;
  } catch (error) {
    console.error('❌ [CRON:OverdueTasks] Error during job execution:', error);
    throw error;
  }
};

module.exports = { runOverdueTasksJob };
