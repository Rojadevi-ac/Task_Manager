const mongoose = require('mongoose');

const sprintSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Sprint name is required'],
      trim: true,
      maxlength: [100, 'Sprint name cannot exceed 100 characters'],
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    goal: {
      type: String,
      default: '',
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['future', 'active', 'closed'],
      default: 'future',
      index: true,
    },
    completedAt: {
      type: Date,
    },
    lastEndingNotifiedAt: {
      type: Date,
      default: null,
    },
    summary: {
      totalTasks: { type: Number, default: 0 },
      completedTasks: { type: Number, default: 0 },
      inProgressTasks: { type: Number, default: 0 },
      incompleteTasks: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  }
);

sprintSchema.index({ projectId: 1, status: 1 });
sprintSchema.index({ endDate: 1, status: 1 });

module.exports = mongoose.model('Sprint', sprintSchema);
