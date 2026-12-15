const mongoose = require('mongoose');

const taskEmbeddingSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      unique: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    key: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    contentHash: {
      type: String,
      required: true,
    },
    vector: {
      type: [Number],
      required: true,
    },
    dimensions: {
      type: Number,
      required: true,
    },
    provider: {
      type: String,
      default: 'local-hash-256',
    },
  },
  {
    timestamps: true,
  }
);

taskEmbeddingSchema.index({ workspaceId: 1, projectId: 1 });

module.exports = mongoose.model('TaskEmbedding', taskEmbeddingSchema);
