const mongoose = require('mongoose');

const aiSprintDigestSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    summary: {
      type: String,
      required: true,
    },
    blockers: {
      type: [
        {
          taskKey: String,
          title: String,
          reason: String,
        },
      ],
      default: [],
    },
    recommendations: {
      type: [String],
      default: [],
    },
    metrics: {
      activeSprints: { type: Number, default: 0 },
      overdueCount: { type: Number, default: 0 },
      criticalBugs: { type: Number, default: 0 },
      completionRate: { type: Number, default: 0 },
    },
    provider: {
      type: String,
      default: 'local-fallback',
    },
  },
  {
    timestamps: true,
  }
);

aiSprintDigestSchema.index({ workspaceId: 1, createdAt: -1 });

module.exports = mongoose.model('AISprintDigest', aiSprintDigestSchema);
