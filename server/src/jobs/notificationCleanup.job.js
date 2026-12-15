const Notification = require('../models/Notification');
const { NOTIFICATION_RETENTION_DAYS } = require('../config/env');

/**
 * Job 5 — Notification Cleanup
 * Runs daily at night to safely remove read notifications older than the retention period.
 * Unread notifications are strictly preserved.
 */
const runNotificationCleanupJob = async (retentionDays = NOTIFICATION_RETENTION_DAYS) => {
  const startTime = Date.now();
  console.log(`🧹 [CRON:NotificationCleanup] Job started with ${retentionDays}-day retention period`);

  const stats = {
    processed: 0,
    deleted: 0,
    preserved: 0,
    durationMs: 0,
  };

  try {
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    // Count how many notifications exist before cutoff
    const totalOlder = await Notification.countDocuments({ createdAt: { $lt: cutoffDate } });
    stats.processed = totalOlder;

    // Safely delete ONLY read notifications older than retention cutoff
    const deleteResult = await Notification.deleteMany({
      isRead: true,
      createdAt: { $lt: cutoffDate },
    });

    stats.deleted = deleteResult.deletedCount || 0;
    stats.preserved = totalOlder - stats.deleted; // Count of unread older notifications preserved

    stats.durationMs = Date.now() - startTime;
    console.log(
      `✅ [CRON:NotificationCleanup] Completed in ${stats.durationMs}ms. Deleted: ${stats.deleted} read notification(s), Preserved: ${stats.preserved} unread notification(s)`
    );
    return stats;
  } catch (error) {
    console.error('❌ [CRON:NotificationCleanup] Error during job execution:', error);
    throw error;
  }
};

module.exports = { runNotificationCleanupJob };
