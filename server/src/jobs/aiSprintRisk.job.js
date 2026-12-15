const mongoose = require('mongoose');
const Workspace = require('../models/Workspace');
const Sprint = require('../models/Sprint');
const Task = require('../models/Task');
const AISprintDigest = require('../models/AISprintDigest');
const AIExecutionLog = require('../models/AIExecutionLog');
const { generateCompletion } = require('../ai/provider');
const { emitToWorkspace } = require('../sockets/socketManager');

/**
 * Generate and persist an AI Sprint Risk Digest for a single workspace.
 */
const generateWorkspaceSprintDigest = async (workspaceId, userId = null) => {
  const start = Date.now();
  const wsObjId = new mongoose.Types.ObjectId(workspaceId);
  const now = new Date();

  const [activeSprints, totalTasks, completedTasks, overdueTasks, criticalBugs] = await Promise.all([
    Sprint.find({ workspaceId, status: 'active' }).populate('projectId', 'name key').lean(),
    Task.countDocuments({ workspaceId, isArchived: false }),
    Task.countDocuments({ workspaceId, status: 'completed', isArchived: false }),
    Task.find({
      workspaceId,
      isArchived: false,
      status: { $ne: 'completed' },
      dueDate: { $lt: now },
    })
      .populate('assigneeId', 'name')
      .sort({ dueDate: 1 })
      .limit(5)
      .lean(),
    Task.find({
      workspaceId,
      isArchived: false,
      taskType: 'bug',
      priority: { $in: ['critical', 'high'] },
      status: { $ne: 'completed' },
    })
      .limit(5)
      .lean(),
  ]);

  const overdueCount = await Task.countDocuments({
    workspaceId,
    isArchived: false,
    status: { $ne: 'completed' },
    dueDate: { $lt: now },
  });

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  let riskLevel = 'low';
  if (criticalBugs.length >= 3 || overdueCount >= 10) riskLevel = 'critical';
  else if (criticalBugs.length >= 1 || overdueCount >= 4) riskLevel = 'high';
  else if (overdueCount >= 1 || completionRate < 40) riskLevel = 'medium';

  const blockers = [
    ...criticalBugs.slice(0, 3).map((b) => ({
      taskKey: b.key,
      title: b.title,
      reason: `${b.priority.toUpperCase()} priority open bug`,
    })),
    ...overdueTasks.slice(0, 3).map((t) => ({
      taskKey: t.key,
      title: t.title,
      reason: `Overdue deliverable (${t.assigneeId?.name || 'Unassigned'})`,
    })),
  ].slice(0, 4);

  const systemPrompt = [
    'Generate a concise JSON sprint risk brief: {"summary": string, "recommendations": string[]}.',
    'Base every claim strictly on the provided workspace metrics and blocker keys.',
  ].join('\n');

  const userPrompt = JSON.stringify({
    activeSprints: activeSprints.map((s) => ({ name: s.name, project: s.projectId?.key, endDate: s.endDate })),
    totalTasks,
    completedTasks,
    completionRate,
    overdueCount,
    criticalBugsCount: criticalBugs.length,
    blockers,
  });

  const completion = await generateCompletion({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.2,
  });

  let summary = '';
  let recommendations = [];

  if (!completion.usedFallback && completion.text) {
    try {
      const parsed = JSON.parse(completion.text);
      if (parsed.summary) summary = String(parsed.summary);
      if (Array.isArray(parsed.recommendations)) {
        recommendations = parsed.recommendations.map(String).slice(0, 4);
      }
    } catch {
      summary = '';
    }
  }

  if (!summary) {
    summary = `${activeSprints.length} active sprint(s) running at ${completionRate}% completion (${completedTasks}/${totalTasks} tasks). Detected ${overdueCount} overdue task(s) and ${criticalBugs.length} high/critical open bug(s).`;
  }
  if (!recommendations.length) {
    recommendations = [
      overdueCount > 0
        ? `Triage ${overdueCount} overdue deliverables starting with ${overdueTasks[0]?.key || 'oldest tasks'}.`
        : 'Delivery schedule is on track with zero overdue tasks.',
      criticalBugs.length > 0
        ? `Prioritize ${criticalBugs.length} open high/critical defect(s) (${criticalBugs.map((b) => b.key).join(', ')}).`
        : 'No high-severity defects blocking sprint velocity.',
      'Rebalance open assignments across team members with lowest active load.',
    ];
  }

  const digest = await AISprintDigest.create({
    workspaceId: wsObjId,
    sprintId: activeSprints[0]?._id || null,
    riskLevel,
    summary,
    blockers,
    recommendations,
    metrics: {
      activeSprints: activeSprints.length,
      overdueCount,
      criticalBugs: criticalBugs.length,
      completionRate,
    },
    provider: completion.provider,
  });

  await AIExecutionLog.create({
    workspaceId: wsObjId,
    userId,
    feature: 'sprint_risk_digest',
    provider: completion.provider,
    model: completion.model,
    promptTokens: completion.promptTokens,
    completionTokens: completion.completionTokens,
    latencyMs: Date.now() - start,
    status: 'success',
    citations: blockers.map((b) => b.taskKey),
  }).catch(() => {});

  emitToWorkspace(workspaceId.toString(), 'ai:digest_created', digest);
  return digest;
};

/**
 * Scheduled job: generate daily AI Sprint Risk Digests across all workspaces.
 */
const runAiSprintRiskJob = async () => {
  const start = Date.now();
  const workspaces = await Workspace.find({}).select('_id name').lean();
  let generated = 0;

  for (const ws of workspaces) {
    await generateWorkspaceSprintDigest(ws._id, null);
    generated++;
  }

  const durationMs = Date.now() - start;
  console.log(`🤖 [CRON:AISprintRisk] Generated ${generated} workspace sprint risk digest(s) in ${durationMs}ms.`);
  return { generated, durationMs };
};

module.exports = {
  runAiSprintRiskJob,
  generateWorkspaceSprintDigest,
};
