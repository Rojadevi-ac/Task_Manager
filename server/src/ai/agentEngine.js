const { z } = require('zod');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const Project = require('../models/Project');
const WorkspaceMember = require('../models/WorkspaceMember');
const AIExecutionLog = require('../models/AIExecutionLog');
const { logActivity } = require('../utils/activityLogger');
const { emitToWorkspace, emitToProject } = require('../sockets/socketManager');
const { generateCompletion } = require('./provider');
const { hybridSearchWorkspace, askWorkspaceRag } = require('./ragEngine');

const CreateTaskArgsSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional().default(''),
  projectKey: z.string().min(1).max(12).optional(),
  taskType: z.enum(['task', 'bug', 'feature', 'improvement']).default('task'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assigneeName: z.string().optional(),
});

const MoveTaskStatusArgsSchema = z.object({
  taskKey: z.string().regex(/^[A-Za-z]{2,10}-\d+$/),
  status: z.enum(['todo', 'in_progress', 'review', 'completed']),
});

const ReassignTaskArgsSchema = z.object({
  taskKey: z.string().regex(/^[A-Za-z]{2,10}-\d+$/),
  assigneeName: z.string().min(1),
});

const AgentPlanSchema = z.object({
  toolName: z.enum([
    'ask_workspace_rag',
    'get_team_workload',
    'list_overdue_tasks',
    'create_task',
    'move_task_status',
    'reassign_task',
    'none',
  ]),
  args: z.record(z.any()).default({}),
  rationale: z.string().optional().default(''),
});

const isViewerUser = (user, workspaceRole) =>
  user?.role === 'viewer' || workspaceRole === 'viewer' || workspaceRole === 'guest';

const getWorkloadSnapshot = async (workspaceId) => {
  const wsObjId = new mongoose.Types.ObjectId(workspaceId);
  const [members, counts] = await Promise.all([
    WorkspaceMember.find({ workspaceId }).populate('userId', 'name email title').lean(),
    Task.aggregate([
      { $match: { workspaceId: wsObjId, isArchived: false } },
      {
        $group: {
          _id: '$assigneeId',
          open: { $sum: { $cond: [{ $ne: ['$status', 'completed'] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const map = new Map(counts.map((c) => [c._id?.toString(), c]));
  return members
    .filter((m) => m.userId)
    .map((m) => {
      const s = map.get(m.userId._id.toString()) || { open: 0, completed: 0 };
      return {
        userId: m.userId._id,
        name: m.userId.name,
        title: m.userId.title || '',
        open: s.open,
        completed: s.completed,
      };
    })
    .sort((a, b) => a.open - b.open);
};

const getOverdueSnapshot = async (workspaceId, limit = 8) => {
  return Task.find({
    workspaceId,
    isArchived: false,
    status: { $ne: 'completed' },
    dueDate: { $lt: new Date() },
  })
    .populate('assigneeId', 'name')
    .populate('projectId', 'name key')
    .sort({ dueDate: 1 })
    .limit(limit)
    .lean();
};

/**
 * Deterministic natural-language tool planner fallback when running without an LLM key.
 */
const planLocally = (message) => {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();

  const keyMatch = text.match(/\b([A-Za-z]{2,10}-\d+)\b/);

  // 1. Move task status
  if (keyMatch && /(move|mark|set|change|complete|finish|close)/i.test(lower)) {
    let status = 'in_progress';
    if (/(complete|done|finish|close)/i.test(lower)) status = 'completed';
    else if (/review/i.test(lower)) status = 'review';
    else if (/(todo|to do|backlog|reopen)/i.test(lower)) status = 'todo';
    return {
      toolName: 'move_task_status',
      args: { taskKey: keyMatch[1].toUpperCase(), status },
      rationale: `Detected status transition request for ${keyMatch[1].toUpperCase()}.`,
    };
  }

  // 2. Reassign task
  if (keyMatch && /(assign|reassign|give|hand)/i.test(lower)) {
    const toMatch = text.match(/\bto\s+([A-Za-z][A-Za-z\s]{1,30})$/i);
    if (toMatch) {
      return {
        toolName: 'reassign_task',
        args: { taskKey: keyMatch[1].toUpperCase(), assigneeName: toMatch[1].trim() },
        rationale: `Detected reassignment request for ${keyMatch[1].toUpperCase()}.`,
      };
    }
  }

  // 3. Create task
  if (/^(create|add|file|make|open|log)\b/i.test(lower)) {
    const taskType = /\bbug\b/i.test(lower)
      ? 'bug'
      : /\bfeature\b/i.test(lower)
      ? 'feature'
      : /\bimprovement\b/i.test(lower)
      ? 'improvement'
      : 'task';
    const priority = /\bcritical\b/i.test(lower)
      ? 'critical'
      : /\bhigh\b/i.test(lower)
      ? 'high'
      : /\blow\b/i.test(lower)
      ? 'low'
      : 'medium';

    const projMatch = text.match(/\bin\s+([A-Z]{2,10})\b/);
    const assignMatch = text.match(/\bassign(?:ed)?\s+to\s+([A-Za-z]+)/i);

    let title = text
      .replace(/^(create|add|file|make|open|log)\s+(a\s+|an\s+)?/i, '')
      .replace(/\b(critical|high|medium|low)\s+priority\b/gi, '')
      .replace(/\b(bug|feature|improvement|task)\b/i, '')
      .replace(/\bfor\b|\babout\b/i, '')
      .replace(/\bin\s+[A-Z]{2,10}\b/g, '')
      .replace(/\bassign(?:ed)?\s+to\s+[A-Za-z]+/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!title || title.length < 3) title = text.slice(0, 120);

    return {
      toolName: 'create_task',
      args: {
        title,
        taskType,
        priority,
        ...(projMatch ? { projectKey: projMatch[1].toUpperCase() } : {}),
        ...(assignMatch ? { assigneeName: assignMatch[1] } : {}),
      },
      rationale: 'Detected request to create a new workspace item.',
    };
  }

  // 4. Overdue query
  if (/(overdue|late|past due|behind schedule)/i.test(lower)) {
    return { toolName: 'list_overdue_tasks', args: {}, rationale: 'Listing overdue workspace tasks.' };
  }

  // 5. Workload query
  if (/(workload|capacity|overloaded|who is free|available)/i.test(lower)) {
    return { toolName: 'get_team_workload', args: {}, rationale: 'Checking live member open task counts.' };
  }

  return { toolName: 'ask_workspace_rag', args: { query: text }, rationale: 'Searching workspace RAG context.' };
};

/**
 * Plan and execute read-only tools or stage Human-in-the-Loop (HITL) proposals
 * for mutating tools with strict server-side RBAC enforcement.
 */
const runAgentTurn = async ({ workspaceId, user, workspaceRole, message }) => {
  const start = Date.now();
  const toolTrace = [];
  const projects = await Project.find({ workspaceId, status: { $ne: 'archived' } }).select('name key').lean();
  const members = await WorkspaceMember.find({ workspaceId }).populate('userId', 'name').lean();

  const systemPrompt = [
    'You are TeamFlow PM Agent. Choose exactly one tool in JSON format:',
    '{"toolName": "...", "args": {...}, "rationale": "..."}',
    'Tools:',
    '- ask_workspace_rag: { "query": string } (general questions, blockers, search)',
    '- get_team_workload: {} (member capacity / open task counts)',
    '- list_overdue_tasks: {} (overdue deliverables)',
    '- create_task: { "title": string, "description"?: string, "projectKey"?: string, "taskType": "task"|"bug"|"feature"|"improvement", "priority": "low"|"medium"|"high"|"critical", "assigneeName"?: string }',
    '- move_task_status: { "taskKey": string, "status": "todo"|"in_progress"|"review"|"completed" }',
    '- reassign_task: { "taskKey": string, "assigneeName": string }',
    `Available Project Keys: ${projects.map((p) => p.key).join(', ')}`,
    `Workspace Members: ${members.map((m) => m.userId?.name).filter(Boolean).join(', ')}`,
  ].join('\n');

  const completion = await generateCompletion({
    systemPrompt,
    userPrompt: message,
    jsonMode: true,
    temperature: 0.1,
    tier: 'fast',
  });

  let plan = null;
  if (!completion.usedFallback && completion.text) {
    try {
      const parsed = JSON.parse(completion.text);
      const validated = AgentPlanSchema.safeParse(parsed);
      if (validated.success) plan = validated.data;
    } catch {
      plan = null;
    }
  }
  if (!plan) {
    plan = planLocally(message);
  }

  toolTrace.push({ tool: plan.toolName, status: 'planned', rationale: plan.rationale });

  const mutatingTools = new Set(['create_task', 'move_task_status', 'reassign_task']);
  if (mutatingTools.has(plan.toolName) && isViewerUser(user, workspaceRole)) {
    const latencyMs = Date.now() - start;
    await AIExecutionLog.create({
      workspaceId,
      userId: user._id,
      feature: 'agent_chat',
      provider: completion.provider,
      model: completion.model,
      latencyMs,
      status: 'blocked',
      toolCalls: [plan.toolName],
      errorMessage: 'READ_ONLY_ACCESS: Viewer blocked from mutating tool proposal.',
    }).catch(() => {});

    return {
      reply: 'Read-only mode: Viewers cannot create, edit, or reassign tasks via the AI Agent.',
      toolTrace: [{ tool: plan.toolName, status: 'blocked_rbac' }],
      pendingAction: null,
      citations: [],
      provider: completion.provider,
      model: completion.model,
      latencyMs,
    };
  }

  let reply = '';
  let citations = [];
  let pendingAction = null;

  if (plan.toolName === 'get_team_workload') {
    const workload = await getWorkloadSnapshot(workspaceId);
    toolTrace[0].status = 'executed';
    reply =
      workload.length > 0
        ? [
            'Live workspace workload (sorted by fewest open tasks):',
            ...workload.map(
              (w) => `- **${w.name}**${w.title ? ` (${w.title})` : ''}: **${w.open}** open, ${w.completed} completed`
            ),
          ].join('\n')
        : 'No workspace members found.';
  } else if (plan.toolName === 'list_overdue_tasks') {
    const overdue = await getOverdueSnapshot(workspaceId, 8);
    toolTrace[0].status = 'executed';
    citations = overdue.map((t) => t.key);
    reply =
      overdue.length > 0
        ? [
            `Found **${overdue.length}** overdue tasks (showing oldest due first):`,
            ...overdue.map(
              (t) =>
                `- **[${t.key}] ${t.title}** (${t.priority}, ${t.status.replace('_', ' ')}) — Assignee: ${t.assigneeId?.name || 'Unassigned'}`
            ),
          ].join('\n')
        : 'Great news — there are currently no overdue tasks in this workspace.';
  } else if (plan.toolName === 'create_task') {
    const parsedArgs = CreateTaskArgsSchema.safeParse(plan.args);
    if (!parsedArgs.success) {
      reply = 'I need a clearer task title (at least 3 characters) to prepare a task creation proposal.';
    } else {
      const args = parsedArgs.data;
      const targetProject =
        projects.find((p) => p.key.toUpperCase() === args.projectKey?.toUpperCase()) || projects[0];
      if (!targetProject) {
        reply = 'Cannot propose task creation because this workspace has no active projects.';
      } else {
        const matchedMember = args.assigneeName
          ? members.find((m) => m.userId?.name?.toLowerCase().includes(args.assigneeName.toLowerCase()))
          : null;
        pendingAction = {
          id: `hitl_${Date.now()}`,
          toolName: 'create_task',
          summary: `Create ${args.priority} ${args.taskType} in [${targetProject.key}] ${targetProject.name}`,
          args: {
            ...args,
            projectId: targetProject._id.toString(),
            projectKey: targetProject.key,
            assigneeId: matchedMember?.userId?._id?.toString() || null,
            assigneeName: matchedMember?.userId?.name || 'Unassigned',
          },
        };
        toolTrace[0].status = 'awaiting_approval';
        reply = `I've prepared a **task creation proposal** in **[${targetProject.key}] ${targetProject.name}**. Please review and approve below to commit it.`;
      }
    }
  } else if (plan.toolName === 'move_task_status') {
    const parsedArgs = MoveTaskStatusArgsSchema.safeParse(plan.args);
    if (!parsedArgs.success) {
      reply = 'Please specify a valid task key (like `WEB-101`) and target status (`todo`, `in_progress`, `review`, `completed`).';
    } else {
      const task = await Task.findOne({ workspaceId, key: parsedArgs.data.taskKey, isArchived: false }).lean();
      if (!task) {
        reply = `Task **${parsedArgs.data.taskKey}** was not found in this workspace.`;
      } else {
        pendingAction = {
          id: `hitl_${Date.now()}`,
          toolName: 'move_task_status',
          summary: `Move [${task.key}] "${task.title}" from ${task.status} → ${parsedArgs.data.status}`,
          args: {
            taskId: task._id.toString(),
            taskKey: task.key,
            status: parsedArgs.data.status,
          },
        };
        toolTrace[0].status = 'awaiting_approval';
        citations = [task.key];
        reply = `Ready to update **[${task.key}] ${task.title}** to **${parsedArgs.data.status.replace('_', ' ')}**. Approve below to execute.`;
      }
    }
  } else if (plan.toolName === 'reassign_task') {
    const parsedArgs = ReassignTaskArgsSchema.safeParse(plan.args);
    if (!parsedArgs.success) {
      reply = 'Please specify a valid task key (like `WEB-101`) and a workspace member name.';
    } else {
      const task = await Task.findOne({ workspaceId, key: parsedArgs.data.taskKey, isArchived: false }).lean();
      const matchedMember = members.find((m) =>
        m.userId?.name?.toLowerCase().includes(parsedArgs.data.assigneeName.toLowerCase())
      );
      if (!task) {
        reply = `Task **${parsedArgs.data.taskKey}** was not found in this workspace.`;
      } else if (!matchedMember?.userId) {
        reply = `No workspace member matched "${parsedArgs.data.assigneeName}".`;
      } else {
        pendingAction = {
          id: `hitl_${Date.now()}`,
          toolName: 'reassign_task',
          summary: `Reassign [${task.key}] "${task.title}" to ${matchedMember.userId.name}`,
          args: {
            taskId: task._id.toString(),
            taskKey: task.key,
            assigneeId: matchedMember.userId._id.toString(),
            assigneeName: matchedMember.userId.name,
          },
        };
        toolTrace[0].status = 'awaiting_approval';
        citations = [task.key];
        reply = `Ready to reassign **[${task.key}]** to **${matchedMember.userId.name}**. Approve below to commit.`;
      }
    }
  } else {
    const rag = await askWorkspaceRag({
      workspaceId,
      userId: user._id,
      question: plan.args?.query || message,
    });
    toolTrace[0].status = 'executed';
    reply = rag.answer;
    citations = rag.citations;
  }

  const latencyMs = Date.now() - start;
  await AIExecutionLog.create({
    workspaceId,
    userId: user._id,
    feature: 'agent_chat',
    provider: completion.provider,
    model: completion.model,
    promptTokens: completion.promptTokens,
    completionTokens: completion.completionTokens,
    latencyMs,
    status: 'success',
    toolCalls: [plan.toolName],
    citations,
  }).catch(() => {});

  return {
    reply,
    toolTrace,
    pendingAction,
    citations,
    provider: completion.provider,
    model: completion.model,
    latencyMs,
  };
};

/**
 * Execute a Human-in-the-Loop approved mutation after strict Zod + RBAC validation.
 */
const executeApprovedAction = async ({ workspaceId, user, workspaceRole, toolName, args }) => {
  const start = Date.now();

  if (isViewerUser(user, workspaceRole)) {
    const err = new Error('Read-only mode: Viewers cannot execute mutating AI actions.');
    err.statusCode = 403;
    throw err;
  }

  let result = null;
  let message = '';

  if (toolName === 'create_task') {
    const validated = CreateTaskArgsSchema.extend({
      projectId: z.string().min(1),
      assigneeId: z.string().nullable().optional(),
    }).parse(args);

    const project = await Project.findOneAndUpdate(
      { _id: validated.projectId, workspaceId },
      { $inc: { taskCounter: 1 } },
      { new: true }
    );
    if (!project) {
      const err = new Error('Project not found in active workspace');
      err.statusCode = 404;
      throw err;
    }

    const key = `${project.key}-${project.taskCounter}`;
    const task = await Task.create({
      key,
      title: validated.title,
      description: validated.description || '',
      taskType: validated.taskType,
      priority: validated.priority,
      status: 'todo',
      workspaceId,
      projectId: project._id,
      assigneeId: validated.assigneeId || null,
      reporterId: user._id,
    });

    await logActivity({
      workspaceId,
      projectId: project._id,
      userId: user._id,
      action: 'created_task',
      entityType: 'task',
      entityId: task._id,
      entityTitle: `[${key}] ${task.title} (via AI Copilot)`,
    });

    emitToWorkspace(workspaceId, 'task:created', task);
    emitToProject(project._id, 'task:created', task);
    result = task;
    message = `Created [${key}] ${task.title}`;
  } else if (toolName === 'move_task_status') {
    const validated = z
      .object({
        taskId: z.string().min(1),
        status: z.enum(['todo', 'in_progress', 'review', 'completed']),
      })
      .parse(args);

    const task = await Task.findOneAndUpdate(
      { _id: validated.taskId, workspaceId, isArchived: false },
      { $set: { status: validated.status } },
      { new: true }
    );
    if (!task) {
      const err = new Error('Task not found in active workspace');
      err.statusCode = 404;
      throw err;
    }

    await logActivity({
      workspaceId,
      projectId: task.projectId,
      userId: user._id,
      action: 'moved_task',
      entityType: 'task',
      entityId: task._id,
      entityTitle: `[${task.key}] moved to ${validated.status} (via AI Copilot)`,
    });

    emitToWorkspace(workspaceId, 'task:updated', task);
    emitToProject(task.projectId, 'task:moved', task);
    result = task;
    message = `Updated [${task.key}] status to ${validated.status.replace('_', ' ')}`;
  } else if (toolName === 'reassign_task') {
    const validated = z
      .object({
        taskId: z.string().min(1),
        assigneeId: z.string().min(1),
      })
      .parse(args);

    const memberExists = await WorkspaceMember.exists({ workspaceId, userId: validated.assigneeId });
    if (!memberExists) {
      const err = new Error('Target assignee is not a member of this workspace');
      err.statusCode = 400;
      throw err;
    }

    const task = await Task.findOneAndUpdate(
      { _id: validated.taskId, workspaceId, isArchived: false },
      { $set: { assigneeId: validated.assigneeId } },
      { new: true }
    ).populate('assigneeId', 'name email');

    if (!task) {
      const err = new Error('Task not found in active workspace');
      err.statusCode = 404;
      throw err;
    }

    await logActivity({
      workspaceId,
      projectId: task.projectId,
      userId: user._id,
      action: 'updated_task',
      entityType: 'task',
      entityId: task._id,
      entityTitle: `[${task.key}] assigned to ${task.assigneeId?.name || 'member'} (via AI Copilot)`,
    });

    emitToWorkspace(workspaceId, 'task:updated', task);
    result = task;
    message = `Reassigned [${task.key}] to ${task.assigneeId?.name || 'member'}`;
  } else {
    const err = new Error(`Unsupported AI action tool: ${toolName}`);
    err.statusCode = 400;
    throw err;
  }

  await AIExecutionLog.create({
    workspaceId,
    userId: user._id,
    feature: 'agent_approve',
    provider: 'hitl-executor',
    model: 'zod-validated',
    latencyMs: Date.now() - start,
    status: 'success',
    toolCalls: [toolName],
    citations: result?.key ? [result.key] : [],
  }).catch(() => {});

  return { message, task: result };
};

module.exports = {
  runAgentTurn,
  executeApprovedAction,
};
