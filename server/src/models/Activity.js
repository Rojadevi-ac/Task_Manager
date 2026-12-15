const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created_task',
        'updated_task',
        'changed_status',
        'changed_priority',
        'assigned_task',
        'added_comment',
        'uploaded_attachment',
        'logged_time',
        'created_project',
        'updated_project',
        'created_sprint',
        'started_sprint',
        'completed_sprint',
        'invited_member',
        'recurring_task_instance_created',
        'overdue_reminder_generated',
        'sprint_ending_reminder_generated',
        'deadline_reminder_generated',
      ],
    },
    entityType: {
      type: String,
      enum: ['task', 'project', 'sprint', 'comment', 'attachment', 'workspace', 'team', 'system'],
      default: 'task',
    },
    entityTitle: {
      type: String,
      default: '',
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ workspaceId: 1, createdAt: -1 });
activitySchema.index({ projectId: 1, createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
