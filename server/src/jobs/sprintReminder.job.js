const Sprint = require('../models/Sprint');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const { sendNotification } = require('../utils/notificationService');

/**
 * Job 3 — Sprint Ending Reminder
 * Runs daily to notify project members and leads when an active sprint ends in <= 36 hours.
 */
const runSprintReminderJob = async () => {
  const startTime = Date.now();
  console.log('⚡ [CRON:SprintReminder] Job execution started');

  const stats = {
    processed: 0,
    notified: 0,
    skipped: 0,
    durationMs: 0,
  };

  try {
    const now = new Date();
    const windowStart = now;
    const windowEnd = new Date(now.getTime() + 36 * 60 * 60 * 1000);

    const activeSprints = await Sprint.find({
      status: 'active',
      endDate: { $gte: windowStart, $lte: windowEnd },
    }).populate('projectId', '_id name key leadId');

    stats.processed = activeSprints.length;
    console.log(`⚡ [CRON:SprintReminder] Found ${activeSprints.length} active sprint(s) ending soon`);

    for (const sprint of activeSprints) {
      if (!sprint.projectId) {
        stats.skipped++;
        continue;
      }

      // Duplicate prevention for sprint
      if (sprint.lastEndingNotifiedAt) {
        const hoursSinceLast = (now.getTime() - new Date(sprint.lastEndingNotifiedAt).getTime()) / (1000 * 60 * 60);
        if (hoursSinceLast < 24) {
          stats.skipped++;
          continue;
        }
      }

      // Get project members to notify
      const members = await ProjectMember.find({ projectId: sprint.projectId._id }).populate('userId', '_id name email');
      const senderId = sprint.projectId.leadId || (members[0]?.userId?._id);

      if (!members.length && !senderId) {
        stats.skipped++;
        continue;
      }

      const endFormatted = new Date(sprint.endDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const message = `Sprint "${sprint.name}" for project [${sprint.projectId.key}] ends on ${endFormatted}.`;

      for (const member of members) {
        if (!member.userId) continue;

        // Check for existing notification
        const existing = await Notification.findOne({
          recipientId: member.userId._id,
          sprintId: sprint._id,
          type: 'sprint_ending',
          createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        });

        if (existing) continue;

        await sendNotification({
          recipientId: member.userId._id,
          senderId: senderId || member.userId._id,
          workspaceId: sprint.workspaceId,
          projectId: sprint.projectId._id,
          sprintId: sprint._id,
          type: 'sprint_ending',
          title: 'Sprint Ending Soon',
          message,
          link: `/projects/${sprint.projectId._id}`,
        });

        stats.notified++;
      }

      // Update sprint last notified date
      sprint.lastEndingNotifiedAt = now;
      await sprint.save();

      // Log activity
      if (senderId) {
        await Activity.create({
          workspaceId: sprint.workspaceId,
          projectId: sprint.projectId._id,
          userId: senderId,
          action: 'sprint_ending_reminder_generated',
          entityType: 'sprint',
          entityTitle: sprint.name,
          details: { sprintId: sprint._id, endDate: sprint.endDate },
        });
      }
    }

    stats.durationMs = Date.now() - startTime;
    console.log(
      `✅ [CRON:SprintReminder] Completed in ${stats.durationMs}ms. Notified: ${stats.notified}, Skipped: ${stats.skipped}`
    );
    return stats;
  } catch (error) {
    console.error('❌ [CRON:SprintReminder] Error during job execution:', error);
    throw error;
  }
};

module.exports = { runSprintReminderJob };
