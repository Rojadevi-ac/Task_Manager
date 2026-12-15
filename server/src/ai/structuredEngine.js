const { z } = require('zod');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const WorkspaceMember = require('../models/WorkspaceMember');
const TaskEmbedding = require('../models/TaskEmbedding');
const AIExecutionLog = require('../models/AIExecutionLog');
const { generateCompletion, generateEmbedding, cosineSimilarity } = require('./provider');
const { syncWorkspaceEmbeddings } = require('./ragEngine');

const StructuredTaskSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).default(''),
  taskType: z.enum(['task', 'bug', 'feature', 'improvement']).default('task'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  estimatedHours: z.number().min(0).max(200).default(2),
  subtasks: z.array(z.string().min(2).max(150)).max(6).default([]),
  suggestedAssigneeId: z.string().nullable().default(null),
  suggestedAssigneeName: z.string().default('Unassigned'),
  rationale: z.string().default(''),
});

const ROLE_KEYWORDS = [
  { match: /(ui|ux|design|figma|layout|css|theme|responsive)/i, roleMatch: /(design|frontend|ui)/i },
  { match: /(react|frontend|button|modal|page|component|chart)/i, roleMatch: /(frontend|ui)/i },
  { match: /(api|backend|database|mongo|auth|jwt|cron|webhook|endpoint)/i, roleMatch: /(backend|engineer)/i },
  { match: /(qa|test|bug|regression|verify|e2e)/i, roleMatch: /(qa|test)/i },
  { match: /(deploy|docker|ssl|ci|cd|cloud|infra|server|port)/i, roleMatch: /(devops|infra)/i },
];

const pickBestAssignee = (text, membersWorkload) => {
  if (!membersWorkload.length) return { userId: null, name: 'Unassigned', reason: 'No workspace members found' };

  let preferredPattern = null;
  for (const rk of ROLE_KEYWORDS) {
    if (rk.match.test(text)) {
      preferredPattern = rk.roleMatch;
      break;
    }
  }

  const scored = membersWorkload
    .map((m) => {
      const roleFit = preferredPattern && preferredPattern.test(m.title || '') ? 2 : 0;
      const loadPenalty = m.open * 0.4;
      return { ...m, score: roleFit - loadPenalty };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  return {
    userId: best.userId.toString(),
    name: best.name,
    reason: `${best.name} (${best.title || 'Member'}) currently has ${best.open} open task(s).`,
  };
};

const parseNotesLocally = (notes, membersWorkload) => {
  const rawLines = String(notes || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const firstLine = (rawLines[0] || notes || 'New deliverable').replace(/^[-*•\d.)\s]+/, '').slice(0, 140);
  const fullText = String(notes || '');
  const lower = fullText.toLowerCase();

  const taskType = /\b(bug|error|crash|broken|fail|exception|fix)\b/i.test(lower)
    ? 'bug'
    : /\b(feature|add|new|build|implement)\b/i.test(lower)
    ? 'feature'
    : /\b(improve|optimize|refactor|enhance|speed)\b/i.test(lower)
    ? 'improvement'
    : 'task';

  const priority = /\b(critical|urgent|p0|blocker|outage|security)\b/i.test(lower)
    ? 'critical'
    : /\b(high|asap|important|p1)\b/i.test(lower)
    ? 'high'
    : /\b(low|minor|nice to have|p3)\b/i.test(lower)
    ? 'low'
    : 'medium';

  const bulletSubtasks = rawLines
    .slice(1)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length >= 4 && l.length <= 140)
    .slice(0, 5);

  const subtasks =
    bulletSubtasks.length > 0
      ? bulletSubtasks
      : [
          `Investigate requirements for ${firstLine.slice(0, 60)}`,
          'Implement core changes and unit/API validation',
          'Verify behavior and update documentation',
        ];

  const assignee = pickBestAssignee(fullText, membersWorkload);

  return {
    title: firstLine,
    description: fullText.trim(),
    taskType,
    priority,
    estimatedHours: Math.max(2, subtasks.length * 2),
    subtasks,
    suggestedAssigneeId: assignee.userId,
    suggestedAssigneeName: assignee.name,
    rationale: `Classified as ${priority} ${taskType}. ${assignee.reason}`,
  };
};

/**
 * Parse unstructured meeting notes / Slack threads into a strict Zod-validated
 * structured task + subtasks + workload-aware assignee suggestion.
 */
const parseMeetingNotesToTask = async ({ workspaceId, userId, notes }) => {
  const start = Date.now();
  const wsObjId = new mongoose.Types.ObjectId(workspaceId);

  const [members, counts] = await Promise.all([
    WorkspaceMember.find({ workspaceId }).populate('userId', 'name title role').lean(),
    Task.aggregate([
      { $match: { workspaceId: wsObjId, isArchived: false, status: { $ne: 'completed' } } },
      { $group: { _id: '$assigneeId', open: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [c._id?.toString(), c.open]));
  const membersWorkload = members
    .filter((m) => m.userId && m.userId.role !== 'viewer')
    .map((m) => ({
      userId: m.userId._id,
      name: m.userId.name,
      title: m.userId.title || '',
      open: countMap.get(m.userId._id.toString()) || 0,
    }));

  const systemPrompt = [
    'Convert raw engineering/product notes into a single structured JSON task object with keys:',
    '{ "title", "description", "taskType": "task"|"bug"|"feature"|"improvement", "priority": "low"|"medium"|"high"|"critical", "estimatedHours": number, "subtasks": string[], "suggestedAssigneeId": string|null, "suggestedAssigneeName": string, "rationale": string }',
    'Select suggestedAssigneeId ONLY from the provided member roster, preferring role fit and lower open workload.',
    `Roster: ${JSON.stringify(membersWorkload)}`,
  ].join('\n');

  const completion = await generateCompletion({
    systemPrompt,
    userPrompt: `Raw Notes:\n${String(notes || '').slice(0, 4000)}`,
    jsonMode: true,
    temperature: 0.1,
    tier: 'fast',
  });

  let structured = null;
  if (!completion.usedFallback && completion.text) {
    try {
      const parsed = JSON.parse(completion.text);
      const valid = StructuredTaskSchema.safeParse(parsed);
      if (valid.success) {
        structured = valid.data;
      }
    } catch {
      structured = null;
    }
  }

  if (!structured) {
    structured = StructuredTaskSchema.parse(parseNotesLocally(notes, membersWorkload));
  }

  const latencyMs = Date.now() - start;
  await AIExecutionLog.create({
    workspaceId,
    userId,
    feature: 'meeting_to_tasks',
    provider: completion.provider,
    model: completion.model,
    promptTokens: completion.promptTokens,
    completionTokens: completion.completionTokens,
    latencyMs,
    status: 'success',
  }).catch(() => {});

  return {
    ...structured,
    provider: completion.provider,
    model: completion.model,
    latencyMs,
  };
};

/**
 * Semantic duplicate bug / ticket detector using TaskEmbedding cosine similarity.
 */
const checkDuplicateBugs = async ({ workspaceId, userId, title, description = '' }) => {
  const start = Date.now();
  const queryText = `${title || ''} ${description || ''}`.trim();
  if (!queryText) {
    return { matches: [], provider: 'local', latencyMs: 0 };
  }

  const embeddings = await syncWorkspaceEmbeddings(workspaceId);
  const { vector: queryVec, provider } = await generateEmbedding(queryText);

  const tasks = await Task.find({ workspaceId, isArchived: false })
    .populate('projectId', 'name key')
    .populate('assigneeId', 'name')
    .lean();
  const taskMap = new Map(tasks.map((t) => [t._id.toString(), t]));

  const matches = embeddings
    .filter((e) => taskMap.has(e.taskId.toString()) && e.vector?.length === queryVec.length)
    .map((e) => {
      const similarity = cosineSimilarity(queryVec, e.vector);
      const task = taskMap.get(e.taskId.toString());
      return {
        _id: task._id,
        key: task.key,
        title: task.title,
        taskType: task.taskType,
        status: task.status,
        priority: task.priority,
        project: task.projectId?.name || '',
        assignee: task.assigneeId?.name || 'Unassigned',
        similarity: Number((similarity * 100).toFixed(1)),
      };
    })
    .filter((m) => m.similarity >= 25)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);

  const latencyMs = Date.now() - start;
  await AIExecutionLog.create({
    workspaceId,
    userId,
    feature: 'bug_dedup',
    provider,
    model: provider,
    latencyMs,
    status: 'success',
    citations: matches.map((m) => m.key),
  }).catch(() => {});

  return { matches, provider, latencyMs };
};

module.exports = {
  parseMeetingNotesToTask,
  checkDuplicateBugs,
};
