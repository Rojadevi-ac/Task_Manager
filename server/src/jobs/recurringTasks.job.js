const Task = require('../models/Task');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const { sendNotification } = require('../utils/notificationService');
const { emitToWorkspace, emitToProject } = require('../sockets/socketManager');

/**
 * Calculates the next due date based on recurrence configuration.
 */
const calculateNextDueDate = (currentDueDate, recurrence) => {
  const baseDate = new Date(currentDueDate || Date.now());
  const interval = recurrence.interval || 1;
  const frequency = recurrence.frequency || 'weekly';

  const next = new Date(baseDate);

  if (frequency === 'daily') {
    next.setDate(next.getDate() + interval);
  } else if (frequency === 'weekly') {
    next.setDate(next.getDate() + 7 * interval);
  } else if (frequency === 'monthly') {
    next.setMonth(next.getMonth() + interval);
  } else {
    next.setDate(next.getDate() + 7);
  }

  return next;
};

/**
 * Job 4 — Recurring Tasks Generator
 * Scans for recurring task templates where nextDueDate <= now and generates the next task instance.
 */
const runRecurringTasksJob = async () => {
  const startTime = Date.now();
  console.log('🔄 [CRON:RecurringTasks] Job execution started');

  const stats = {
    processed: 0,
    created: 0,
    skipped: 0,
    durationMs: 0,
  };

  try {
    const now = new Date();

    // Find active template tasks due for generation
    const recurringTemplates = await Task.find({
      'recurrence.enabled': true,
      'recurrence.templateTaskId': null, // Only root templates, not spawned copies
      isArchived: false,
      'recurrence.nextDueDate': { $lte: now },
    }).populate('projectId');

    stats.processed = recurringTemplates.length;
    console.log(`🔄 [CRON:RecurringTasks] Found ${recurringTemplates.length} recurring template(s) due for creation`);

    for (const template of recurringTemplates) {
      // If template has an endDate and we passed it, disable recurrence
      if (template.recurrence.endDate && new Date(template.recurrence.endDate) < now) {
        template.recurrence.enabled = false;
        await template.save();
        stats.skipped++;
        continue;
      }

      // Safeguard: Check if task was already generated today for daily / within 12h
      if (template.recurrence.lastGeneratedDate) {
        const diffHours = (now.getTime() - new Date(template.recurrence.lastGeneratedDate).getTime()) / (1000 * 60 * 60);
        if (diffHours < 1) {
          stats.skipped++;
          continue;
        }
      }

      // Increment project task counter atomically
      const project = await Project.findByIdAndUpdate(
        template.projectId._id,
        { $inc: { taskCounter: 1 } },
        { new: true }
      );

      if (!project) {
        stats.skipped++;
        continue;
      }

      const newKey = `${project.key}-${project.taskCounter}`;

      // Create next task instance
      const nextInstance = await Task.create({
        key: newKey,
        title: template.title,
        description: template.description,
        taskType: template.taskType,
        status: 'todo',
        priority: template.priority,
        workspaceId: template.workspaceId,
        projectId: template.projectId._id,
        sprintId: null, // Placed in backlog for sprint planning
        assigneeId: template.assigneeId,
        reporterId: template.reporterId,
        dueDate: template.recurrence.nextDueDate || now,
        startDate: now,
        estimatedHours: template.estimatedHours,
        loggedHours: 0,
        labels: template.labels || [],
        order: 0,
        isArchived: false,
        recurrence: {
          enabled: false,
          templateTaskId: template._id,
        },
      });

      // Calculate next due date for the template
      const nextDueDate = calculateNextDueDate(template.recurrence.nextDueDate || now, template.recurrence);
      template.recurrence.lastGeneratedDate = now;
      template.recurrence.nextDueDate = nextDueDate;
      await template.save();

      // Emit real-time creation event via Socket.IO
      emitToProject(template.projectId._id.toString(), 'task:created', nextInstance);
      emitToWorkspace(template.workspaceId.toString(), 'task:created', nextInstance);

      // Notify assignee if assigned
      if (template.assigneeId) {
        await sendNotification({
          recipientId: template.assigneeId,
          senderId: template.reporterId || template.assigneeId,
          workspaceId: template.workspaceId,
          projectId: template.projectId._id,
          taskId: nextInstance._id,
          type: 'recurring_task_created',
          title: 'Recurring Task Generated',
          message: `Recurring task [${newKey}] "${nextInstance.title}" has been created.`,
          link: `/projects/${template.projectId._id}?task=${nextInstance._id}`,
        });
      }

      // Log activity
      await Activity.create({
        workspaceId: template.workspaceId,
        projectId: template.projectId._id,
        taskId: nextInstance._id,
        userId: template.reporterId || template.assigneeId,
        action: 'recurring_task_instance_created',
        entityType: 'task',
        entityTitle: nextInstance.title,
        details: { key: newKey, parentTaskId: template._id },
      });

      stats.created++;
      console.log(`🔄 [CRON:RecurringTasks] Generated new task [${newKey}] from template [${template.key}]`);
    }

    stats.durationMs = Date.now() - startTime;
    console.log(
      `✅ [CRON:RecurringTasks] Completed in ${stats.durationMs}ms. Created: ${stats.created}, Skipped: ${stats.skipped}`
    );
    return stats;
  } catch (error) {
    console.error('❌ [CRON:RecurringTasks] Error during job execution:', error);
    throw error;
  }
};

module.exports = { runRecurringTasksJob, calculateNextDueDate };
