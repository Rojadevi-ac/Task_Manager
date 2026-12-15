const mongoose = require('mongoose');
const { resolveProviderConfig } = require('../ai/provider');
const { hybridSearchWorkspace, askWorkspaceRag } = require('../ai/ragEngine');
const { runAgentTurn, executeApprovedAction } = require('../ai/agentEngine');
const { parseMeetingNotesToTask, checkDuplicateBugs } = require('../ai/structuredEngine');
const { generateWorkspaceSprintDigest } = require('../jobs/aiSprintRisk.job');
const { runAiEvaluationSuite } = require('../ai/evalSuite');
const AIExecutionLog = require('../models/AIExecutionLog');
const AISprintDigest = require('../models/AISprintDigest');
const TaskEmbedding = require('../models/TaskEmbedding');

// @route GET /api/ai/status
const getAiStatus = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const wsObjId = new mongoose.Types.ObjectId(workspaceId);
    const config = resolveProviderConfig();

    const [indexedCount, agg] = await Promise.all([
      TaskEmbedding.countDocuments({ workspaceId }),
      AIExecutionLog.aggregate([
        { $match: { workspaceId: wsObjId } },
        {
          $group: {
            _id: null,
            totalCalls: { $sum: 1 },
            avgLatencyMs: { $avg: '$latencyMs' },
            totalTokens: { $sum: { $add: ['$promptTokens', '$completionTokens'] } },
            blockedCount: { $sum: { $cond: [{ $eq: ['$status', 'blocked'] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const metrics = agg[0] || {
      totalCalls: 0,
      avgLatencyMs: 0,
      totalTokens: 0,
      blockedCount: 0,
    };

    res.status(200).json({
      success: true,
      data: {
        provider: config.provider,
        model: config.model,
        embeddingModel: config.embeddingModel,
        indexedTasks: indexedCount,
        telemetry: {
          totalCalls: metrics.totalCalls,
          avgLatencyMs: Math.round(metrics.avgLatencyMs || 0),
          totalTokens: metrics.totalTokens,
          blockedCount: metrics.blockedCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/ai/search?q=...
const hybridSearch = async (req, res, next) => {
  try {
    const { q = '', limit = 8 } = req.query;
    const data = await hybridSearchWorkspace({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      query: q,
      limit: Math.min(20, Math.max(1, parseInt(limit, 10) || 8)),
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/ask
const askRag = async (req, res, next) => {
  try {
    const { question } = req.body;
    if (!question || !String(question).trim()) {
      return res.status(400).json({ success: false, message: 'Question is required' });
    }
    const data = await askWorkspaceRag({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      question: String(question).trim(),
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/agent
const agentChat = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }
    const data = await runAgentTurn({
      workspaceId: req.workspaceId,
      user: req.user,
      workspaceRole: req.workspaceRole,
      message: String(message).trim(),
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/agent/stream (SSE Streaming)
const agentChatStream = async (req, res) => {
  const { message } = req.body;
  if (!message || !String(message).trim()) {
    return res.status(400).json({ success: false, message: 'Message is required' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (event, payload) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    sendEvent('step', { stage: 'retrieving', label: 'Retrieving workspace RAG context & checking RBAC...' });
    const data = await runAgentTurn({
      workspaceId: req.workspaceId,
      user: req.user,
      workspaceRole: req.workspaceRole,
      message: String(message).trim(),
    });

    if (data.toolTrace?.length) {
      sendEvent('step', {
        stage: 'tool',
        label: `Tool: ${data.toolTrace[0].tool} (${data.toolTrace[0].status})`,
      });
    }

    // Stream answer text chunks smoothly over SSE
    const words = String(data.reply || '').split(/(\s+)/);
    for (let i = 0; i < words.length; i += 6) {
      const chunk = words.slice(i, i + 6).join('');
      sendEvent('token', { chunk });
    }

    sendEvent('done', data);
    res.end();
  } catch (error) {
    sendEvent('error', { message: error.message || 'AI streaming failed' });
    res.end();
  }
};

// @route POST /api/ai/agent/approve
const approveAgentAction = async (req, res, next) => {
  try {
    const { toolName, args } = req.body;
    if (!toolName || !args) {
      return res.status(400).json({ success: false, message: 'toolName and args are required' });
    }
    const data = await executeApprovedAction({
      workspaceId: req.workspaceId,
      user: req.user,
      workspaceRole: req.workspaceRole,
      toolName,
      args,
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// @route POST /api/ai/parse-tasks
const parseMeetingNotes = async (req, res, next) => {
  try {
    const { notes } = req.body;
    if (!notes || !String(notes).trim()) {
      return res.status(400).json({ success: false, message: 'Notes text is required' });
    }
    const data = await parseMeetingNotesToTask({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      notes: String(notes).trim(),
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/check-duplicates
const checkBugDuplicates = async (req, res, next) => {
  try {
    const { title = '', description = '' } = req.body;
    const data = await checkDuplicateBugs({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      title,
      description,
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/ai/digest
const getLatestDigest = async (req, res, next) => {
  try {
    let digest = await AISprintDigest.findOne({ workspaceId: req.workspaceId })
      .sort({ createdAt: -1 })
      .lean();

    if (!digest) {
      digest = await generateWorkspaceSprintDigest(req.workspaceId, req.user._id);
    }

    res.status(200).json({ success: true, data: digest });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/digest/generate
const generateDigest = async (req, res, next) => {
  try {
    const digest = await generateWorkspaceSprintDigest(req.workspaceId, req.user._id);
    res.status(201).json({ success: true, data: digest });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/ai/observability
const getAiObservability = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const wsObjId = new mongoose.Types.ObjectId(workspaceId);
    const config = resolveProviderConfig();

    const [byFeature, byProvider, recentLogs, indexedTasks] = await Promise.all([
      AIExecutionLog.aggregate([
        { $match: { workspaceId: wsObjId } },
        {
          $group: {
            _id: '$feature',
            calls: { $sum: 1 },
            avgLatencyMs: { $avg: '$latencyMs' },
            promptTokens: { $sum: '$promptTokens' },
            completionTokens: { $sum: '$completionTokens' },
            blocked: { $sum: { $cond: [{ $eq: ['$status', 'blocked'] }, 1, 0] } },
          },
        },
        { $sort: { calls: -1 } },
      ]),
      AIExecutionLog.aggregate([
        { $match: { workspaceId: wsObjId } },
        {
          $group: {
            _id: { provider: '$provider', model: '$model' },
            calls: { $sum: 1 },
            totalTokens: { $sum: { $add: ['$promptTokens', '$completionTokens'] } },
            avgLatencyMs: { $avg: '$latencyMs' },
          },
        },
        { $sort: { calls: -1 } },
      ]),
      AIExecutionLog.find({ workspaceId })
        .populate('userId', 'name role')
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
      TaskEmbedding.countDocuments({ workspaceId }),
    ]);

    const totalCalls = byFeature.reduce((s, f) => s + f.calls, 0);
    const totalPromptTokens = byFeature.reduce((s, f) => s + (f.promptTokens || 0), 0);
    const totalCompletionTokens = byFeature.reduce((s, f) => s + (f.completionTokens || 0), 0);
    const blockedCount = byFeature.reduce((s, f) => s + (f.blocked || 0), 0);

    // Approximate blended Flash pricing ($0.10 / 1M input, $0.40 / 1M output) for observability estimate
    const estimatedCostUsd = Number(
      ((totalPromptTokens / 1e6) * 0.1 + (totalCompletionTokens / 1e6) * 0.4).toFixed(6)
    );

    res.status(200).json({
      success: true,
      data: {
        activeConfig: {
          provider: config.provider,
          reasoningModel: config.model,
          fastModel: config.fastModel || config.model,
          embeddingModel: config.embeddingModel,
          indexedTasks,
        },
        summary: {
          totalCalls,
          totalPromptTokens,
          totalCompletionTokens,
          totalTokens: totalPromptTokens + totalCompletionTokens,
          blockedCount,
          estimatedCostUsd,
        },
        byFeature: byFeature.map((f) => ({
          feature: f._id,
          calls: f.calls,
          avgLatencyMs: Math.round(f.avgLatencyMs || 0),
          tokens: (f.promptTokens || 0) + (f.completionTokens || 0),
          blocked: f.blocked || 0,
        })),
        byProvider: byProvider.map((p) => ({
          provider: p._id.provider,
          model: p._id.model,
          calls: p.calls,
          totalTokens: p.totalTokens || 0,
          avgLatencyMs: Math.round(p.avgLatencyMs || 0),
        })),
        recentLogs,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/ai/eval/run
const runAiEval = async (req, res, next) => {
  try {
    const report = await runAiEvaluationSuite({ workspaceId: req.workspaceId });
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAiStatus,
  hybridSearch,
  askRag,
  agentChat,
  agentChatStream,
  approveAgentAction,
  parseMeetingNotes,
  checkBugDuplicates,
  getLatestDigest,
  generateDigest,
  getAiObservability,
  runAiEval,
};
