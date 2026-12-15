const mongoose = require('mongoose');

const aiExecutionLogSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    feature: {
      type: String,
      enum: [
        'hybrid_search',
        'rag_ask',
        'agent_chat',
        'agent_approve',
        'meeting_to_tasks',
        'bug_dedup',
        'sprint_risk_digest',
      ],
      required: true,
      index: true,
    },
    provider: {
      type: String,
      required: true,
    },
    model: {
      type: String,
      required: true,
    },
    promptTokens: {
      type: Number,
      default: 0,
    },
    completionTokens: {
      type: Number,
      default: 0,
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    cacheHit: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['success', 'error', 'blocked'],
      default: 'success',
    },
    toolCalls: {
      type: [String],
      default: [],
    },
    citations: {
      type: [String],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

aiExecutionLogSchema.index({ workspaceId: 1, createdAt: -1 });

module.exports = mongoose.model('AIExecutionLog', aiExecutionLogSchema);
