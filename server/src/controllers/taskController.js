const Task = require('../models/Task');
const Subtask = require('../models/Subtask');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const Attachment = require('../models/Attachment');
const { logActivity } = require('../utils/activityLogger');
const { sendNotification } = require('../utils/notificationService');
const { emitToProject, emitToWorkspace } = require('../sockets/socketManager');
const { escapeRegex } = require('../utils/escapeRegex');

// @route GET /api/tasks
const getTasks = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      projectId,
      sprintId,
      assigneeId,
      reporterId,
      status,
      priority,
      taskType,
      label,
      search,
      isArchived = 'false',
      page = 1,
      limit = 50,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      all = 'false', // If true, return all tasks without pagination (useful for Kanban board)
    } = req.query;

    const query = { workspaceId };

    if (isArchived === 'true') {
      query.isArchived = true;
    } else {
      query.isArchived = false;
    }

    if (projectId) query.projectId = projectId;
    if (sprintId) {
      if (sprintId === 'backlog' || sprintId === 'null') {
        query.sprintId = null;
      } else {
        query.sprintId = sprintId;
      }
    }
    if (assigneeId) {
      if (assigneeId === 'unassigned') {
        query.assigneeId = null;
      } else if (assigneeId === 'me') {
        query.assigneeId = req.user._id;
      } else {
        query.assigneeId = assigneeId;
      }
    }
    if (reporterId) query.reporterId = reporterId;
    if (status && status !== 'all') query.status = status;
    if (priority && priority !== 'all') query.priority = priority;
    if (taskType && taskType !== 'all') query.taskType = taskType;
    if (label) query.labels = label;

    if (search) {
      const safeSearch = escapeRegex(search.trim());
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { key: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const sortOptions = {};
    if (sortBy === 'order') {
      sortOptions.order = 1;
    } else {
      sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;
    }

    if (all === 'true') {
      const tasks = await Task.find(query)
        .populate('assigneeId', 'name email avatar title')
        .populate('reporterId', 'name email avatar title')
        .populate('projectId', 'name key')
        .populate('sprintId', 'name status')
        .sort(sortOptions);

      // Fetch subtask counters for each task
      const taskIds = tasks.map((t) => t._id);
      const subtasks = await Subtask.find({ taskId: { $in: taskIds } }).select('taskId isCompleted');

      const subtaskMap = {};
      subtasks.forEach((st) => {
        if (!subtaskMap[st.taskId]) {
          subtaskMap[st.taskId] = { total: 0, completed: 0 };
        }
        subtaskMap[st.taskId].total++;
        if (st.isCompleted) subtaskMap[st.taskId].completed++;
      });

      const enrichedTasks = tasks.map((t) => ({
        ...t.toObject(),
        subtaskCount: subtaskMap[t._id] || { total: 0, completed: 0 },
      }));

      return res.status(200).json({
        success: true,
        data: enrichedTasks,
      });
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .populate('assigneeId', 'name email avatar title')
        .populate('reporterId', 'name email avatar title')
        .populate('projectId', 'name key')
        .populate('sprintId', 'name status')
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum),
      Task.countDocuments(query),
    ]);

    const taskIds = tasks.map((t) => t._id);
    const subtasks = await Subtask.find({ taskId: { $in: taskIds } }).select('taskId isCompleted');

    const subtaskMap = {};
    subtasks.forEach((st) => {
      if (!subtaskMap[st.taskId]) {
        subtaskMap[st.taskId] = { total: 0, completed: 0 };
      }
      subtaskMap[st.taskId].total++;
      if (st.isCompleted) subtaskMap[st.taskId].completed++;
    });

    const enrichedTasks = tasks.map((t) => ({
      ...t.toObject(),
      subtaskCount: subtaskMap[t._id] || { total: 0, completed: 0 },
    }));

    res.status(200).json({
      success: true,
      data: enrichedTasks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/tasks/:id
const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assigneeId', 'name email avatar title department')
      .populate('reporterId', 'name email avatar title department')
      .populate('projectId', 'name key workspaceId')
      .populate('sprintId', 'name status startDate endDate');

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const [subtasks, comments, attachments] = await Promise.all([
      Subtask.find({ taskId: task._id }).sort({ order: 1, createdAt: 1 }),
      Comment.find({ taskId: task._id })
        .populate('authorId', 'name email avatar title')
        .sort({ createdAt: 1 }),
      Attachment.find({ taskId: task._id })
        .populate('uploadedBy', 'name email avatar')
        .sort({ createdAt: -1 }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...task.toObject(),
        subtasks,
        comments,
        attachments,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/tasks
const createTask = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      title,
      description,
      projectId,
      taskType = 'task',
      priority = 'medium',
      status = 'todo',
      assigneeId,
      sprintId,
      dueDate,
      startDate,
      estimatedHours = 0,
      labels = [],
    } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ success: false, message: 'Title and Project are required' });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Increment project task counter for unique key
    project.taskCounter = (project.taskCounter || 0) + 1;
    await project.save();

    const key = `${project.key}-${project.taskCounter}`;

    // Get maximum order in target column
    const highestOrderTask = await Task.findOne({ projectId, status }).sort({ order: -1 });
    const order = highestOrderTask ? highestOrderTask.order + 1 : 0;

    const task = await Task.create({
      key,
      title,
      description,
      workspaceId,
      projectId,
      sprintId: sprintId || null,
      taskType,
      priority,
      status,
      assigneeId: assigneeId || null,
      reporterId: req.user._id,
      dueDate: dueDate || null,
      startDate: startDate || null,
      estimatedHours,
      labels,
      order,
    });

    const populated = await Task.findById(task._id)
      .populate('assigneeId', 'name email avatar title')
      .populate('reporterId', 'name email avatar title')
      .populate('projectId', 'name key')
      .populate('sprintId', 'name status');

    await logActivity({
      workspaceId,
      projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'created_task',
      entityType: 'task',
      entityTitle: task.title,
      details: { key: task.key, taskType: task.taskType, priority: task.priority, status: task.status },
    });

    if (assigneeId && assigneeId.toString() !== req.user._id.toString()) {
      await sendNotification({
        recipientId: assigneeId,
        senderId: req.user._id,
        workspaceId,
        projectId,
        taskId: task._id,
        type: 'task_assigned',
        title: 'Task Assigned',
        message: `${req.user.name} assigned you task [${task.key}] ${task.title}`,
        link: `/projects/${projectId}?task=${task._id}`,
      });
    }

    emitToProject(projectId.toString(), 'task:created', populated);
    emitToWorkspace(workspaceId.toString(), 'task:created', populated);

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/tasks/:id
const updateTask = async (req, res, next) => {
  try {
    const existingTask = await Task.findById(req.params.id);
    if (!existingTask) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const {
      title,
      description,
      taskType,
      priority,
      status,
      assigneeId,
      sprintId,
      dueDate,
      startDate,
      estimatedHours,
      loggedHours,
      labels,
      isArchived,
    } = req.body;

    const oldStatus = existingTask.status;
    const oldPriority = existingTask.priority;
    const oldAssignee = existingTask.assigneeId;

    if (title !== undefined) existingTask.title = title;
    if (description !== undefined) existingTask.description = description;
    if (taskType !== undefined) existingTask.taskType = taskType;
    if (priority !== undefined) existingTask.priority = priority;
    if (status !== undefined) existingTask.status = status;
    if (assigneeId !== undefined) existingTask.assigneeId = assigneeId || null;
    if (sprintId !== undefined) existingTask.sprintId = sprintId || null;
    if (dueDate !== undefined) existingTask.dueDate = dueDate || null;
    if (startDate !== undefined) existingTask.startDate = startDate || null;
    if (estimatedHours !== undefined) existingTask.estimatedHours = estimatedHours;
    if (loggedHours !== undefined) existingTask.loggedHours = loggedHours;
    if (labels !== undefined) existingTask.labels = labels;
    if (isArchived !== undefined) existingTask.isArchived = isArchived;

    await existingTask.save();

    const populated = await Task.findById(existingTask._id)
      .populate('assigneeId', 'name email avatar title')
      .populate('reporterId', 'name email avatar title')
      .populate('projectId', 'name key')
      .populate('sprintId', 'name status');

    // Audit logs for specific state changes
    if (status && status !== oldStatus) {
      await logActivity({
        workspaceId: existingTask.workspaceId,
        projectId: existingTask.projectId,
        taskId: existingTask._id,
        userId: req.user._id,
        action: 'changed_status',
        entityType: 'task',
        entityTitle: existingTask.title,
        details: { from: oldStatus, to: status, key: existingTask.key },
      });

      if (existingTask.assigneeId && existingTask.assigneeId.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipientId: existingTask.assigneeId,
          senderId: req.user._id,
          workspaceId: existingTask.workspaceId,
          projectId: existingTask.projectId,
          taskId: existingTask._id,
          type: 'task_status_changed',
          title: 'Task Status Updated',
          message: `${req.user.name} changed status of [${existingTask.key}] to ${status}`,
          link: `/projects/${existingTask.projectId}?task=${existingTask._id}`,
        });
      }
    }

    if (priority && priority !== oldPriority) {
      await logActivity({
        workspaceId: existingTask.workspaceId,
        projectId: existingTask.projectId,
        taskId: existingTask._id,
        userId: req.user._id,
        action: 'changed_priority',
        entityType: 'task',
        entityTitle: existingTask.title,
        details: { from: oldPriority, to: priority, key: existingTask.key },
      });
    }

    if (assigneeId !== undefined && String(assigneeId) !== String(oldAssignee)) {
      await logActivity({
        workspaceId: existingTask.workspaceId,
        projectId: existingTask.projectId,
        taskId: existingTask._id,
        userId: req.user._id,
        action: 'assigned_task',
        entityType: 'task',
        entityTitle: existingTask.title,
        details: { assigneeId, key: existingTask.key },
      });

      if (assigneeId && assigneeId.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipientId: assigneeId,
          senderId: req.user._id,
          workspaceId: existingTask.workspaceId,
          projectId: existingTask.projectId,
          taskId: existingTask._id,
          type: 'task_assigned',
          title: 'Task Assigned',
          message: `${req.user.name} assigned you [${existingTask.key}] ${existingTask.title}`,
          link: `/projects/${existingTask.projectId}?task=${existingTask._id}`,
        });
      }
    }

    emitToProject(existingTask.projectId.toString(), 'task:updated', populated);
    emitToWorkspace(existingTask.workspaceId.toString(), 'task:updated', populated);

    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/tasks/:id/move (Drag & Drop Kanban Move)
const moveTask = async (req, res, next) => {
  try {
    const { status, order } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const previousStatus = task.status;
    task.status = status;
    task.order = order !== undefined ? order : 0;
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assigneeId', 'name email avatar title')
      .populate('reporterId', 'name email avatar title')
      .populate('projectId', 'name key')
      .populate('sprintId', 'name status');

    if (previousStatus !== status) {
      await logActivity({
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        userId: req.user._id,
        action: 'changed_status',
        entityType: 'task',
        entityTitle: task.title,
        details: { from: previousStatus, to: status, key: task.key },
      });

      if (task.assigneeId && task.assigneeId.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipientId: task.assigneeId,
          senderId: req.user._id,
          workspaceId: task.workspaceId,
          projectId: task.projectId,
          taskId: task._id,
          type: 'task_status_changed',
          title: 'Task Status Updated',
          message: `${req.user.name} moved [${task.key}] to ${status.replace('_', ' ')}`,
          link: `/projects/${task.projectId}?task=${task._id}`,
        });
      }
    }

    emitToProject(task.projectId.toString(), 'task:moved', {
      taskId: task._id,
      status,
      order: task.order,
      task: populated,
    });
    emitToWorkspace(task.workspaceId.toString(), 'task:updated', populated);

    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/tasks/:id
const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    await Promise.all([
      Task.findByIdAndDelete(task._id),
      Subtask.deleteMany({ taskId: task._id }),
      Comment.deleteMany({ taskId: task._id }),
      Attachment.deleteMany({ taskId: task._id }),
    ]);

    emitToProject(task.projectId.toString(), 'task:deleted', { taskId: task._id });
    emitToWorkspace(task.workspaceId.toString(), 'task:deleted', { taskId: task._id });

    res.status(200).json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/tasks/bulk
const bulkUpdateTasks = async (req, res, next) => {
  try {
    const { taskIds, updates } = req.body;

    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({ success: false, message: 'taskIds array is required' });
    }

    await Task.updateMany({ _id: { $in: taskIds } }, { $set: updates });

    res.status(200).json({ success: true, message: `${taskIds.length} tasks updated successfully` });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  bulkUpdateTasks,
};
