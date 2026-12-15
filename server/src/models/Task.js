const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [250, 'Title cannot exceed 250 characters'],
    },
    description: {
      type: String,
      default: '',
    },
    taskType: {
      type: String,
      enum: ['task', 'bug', 'feature', 'improvement'],
      default: 'task',
      index: true,
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'completed'],
      default: 'todo',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
      index: true,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dueDate: {
      type: Date,
      index: true,
    },
    startDate: {
      type: Date,
    },
    estimatedHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    loggedHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    labels: [
      {
        type: String,
        trim: true,
      },
    ],
    order: {
      type: Number,
      default: 0,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    isOverdue: {
      type: Boolean,
      default: false,
      index: true,
    },
    lastOverdueNotifiedAt: {
      type: Date,
      default: null,
    },
    lastDeadlineNotifiedAt: {
      type: Date,
      default: null,
    },
    dependencies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
      },
    ],
    recurrence: {
      enabled: {
        type: Boolean,
        default: false,
        index: true,
      },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        default: 'weekly',
      },
      interval: {
        type: Number,
        default: 1,
        min: 1,
      },
      daysOfWeek: [
        {
          type: String,
          enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        },
      ],
      endDate: {
        type: Date,
        default: null,
      },
      nextDueDate: {
        type: Date,
        default: null,
        index: true,
      },
      lastGeneratedDate: {
        type: Date,
        default: null,
      },
      templateTaskId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
        default: null,
        index: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Compound Indexes for High-Performance Queries & Background Cron Jobs
taskSchema.index({ projectId: 1, status: 1, order: 1 });
taskSchema.index({ workspaceId: 1, isArchived: 1 });
taskSchema.index({ dueDate: 1, status: 1, isArchived: 1 });
taskSchema.index({ 'recurrence.enabled': 1, 'recurrence.nextDueDate': 1 });
taskSchema.index({ isOverdue: 1, status: 1, isArchived: 1 });
taskSchema.index({ assigneeId: 1, status: 1, dueDate: 1 });

module.exports = mongoose.model('Task', taskSchema);
