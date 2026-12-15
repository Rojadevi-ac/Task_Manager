const Sprint = require('../models/Sprint');
const Task = require('../models/Task');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const { logActivity } = require('../utils/activityLogger');
const { sendNotification } = require('../utils/notificationService');
const { emitToProject, emitToWorkspace } = require('../sockets/socketManager');

// @route GET /api/sprints
const getSprints = async (req, res, next) => {
  try {
    const { projectId, status } = req.query;
    const workspaceId = req.workspaceId;

    const query = { workspaceId };
    if (projectId) query.projectId = projectId;
    if (status && status !== 'all') query.status = status;

    const sprints = await Sprint.find(query).populate('projectId', 'name key').sort({ startDate: -1 });

    // Calculate dynamic stats for each sprint
    const sprintsWithStats = await Promise.all(
      sprints.map(async (sprint) => {
        const [totalTasks, completedTasks, inProgressTasks, todoTasks, reviewTasks] = await Promise.all([
          Task.countDocuments({ sprintId: sprint._id, isArchived: false }),
          Task.countDocuments({ sprintId: sprint._id, status: 'completed', isArchived: false }),
          Task.countDocuments({ sprintId: sprint._id, status: 'in_progress', isArchived: false }),
          Task.countDocuments({ sprintId: sprint._id, status: 'todo', isArchived: false }),
          Task.countDocuments({ sprintId: sprint._id, status: 'review', isArchived: false }),
        ]);

        return {
          ...sprint.toObject(),
          stats: {
            totalTasks,
            completedTasks,
            inProgressTasks,
            todoTasks,
            reviewTasks,
            progress: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
          },
        };
      })
    );

    res.status(200).json({ success: true, data: sprintsWithStats });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/sprints/:id
const getSprintById = async (req, res, next) => {
  try {
    const sprint = await Sprint.findById(req.params.id).populate('projectId', 'name key');
    if (!sprint) {
      return res.status(404).json({ success: false, message: 'Sprint not found' });
    }

    const tasks = await Task.find({ sprintId: sprint._id, isArchived: false })
      .populate('assigneeId', 'name email avatar title')
      .populate('reporterId', 'name email avatar')
      .sort({ order: 1 });

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
    const todoTasks = tasks.filter((t) => t.status === 'todo').length;
    const reviewTasks = tasks.filter((t) => t.status === 'review').length;

    res.status(200).json({
      success: true,
      data: {
        ...sprint.toObject(),
        tasks,
        stats: {
          totalTasks,
          completedTasks,
          inProgressTasks,
          todoTasks,
          reviewTasks,
          progress: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/sprints
const createSprint = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { name, projectId, goal, startDate, endDate } = req.body;

    if (!name || !projectId || !startDate || !endDate) {
      return res.status(400).json({ success: false, message: 'Name, Project, Start Date, and End Date are required' });
    }

    const sprint = await Sprint.create({
      name,
      projectId,
      workspaceId,
      goal: goal || '',
      startDate,
      endDate,
      status: 'future',
    });

    await logActivity({
      workspaceId,
      projectId,
      userId: req.user._id,
      action: 'created_sprint',
      entityType: 'sprint',
      entityTitle: sprint.name,
      details: { goal: sprint.goal, startDate, endDate },
    });

    emitToProject(projectId.toString(), 'sprint:created', sprint);

    res.status(201).json({ success: true, data: sprint });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/sprints/:id
const updateSprint = async (req, res, next) => {
  try {
    const { name, goal, startDate, endDate, status } = req.body;
    const sprint = await Sprint.findByIdAndUpdate(
      req.params.id,
      { name, goal, startDate, endDate, status },
      { new: true, runValidators: true }
    );

    if (!sprint) {
      return res.status(404).json({ success: false, message: 'Sprint not found' });
    }

    emitToProject(sprint.projectId.toString(), 'sprint:updated', sprint);

    res.status(200).json({ success: true, data: sprint });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/sprints/:id/start
const startSprint = async (req, res, next) => {
  try {
    const sprint = await Sprint.findById(req.params.id);
    if (!sprint) {
      return res.status(404).json({ success: false, message: 'Sprint not found' });
    }

    // Check if another sprint is currently active in this project
    const activeSprint = await Sprint.findOne({
      projectId: sprint.projectId,
      status: 'active',
      _id: { $ne: sprint._id },
    });

    if (activeSprint) {
      return res.status(400).json({
        success: false,
        message: `Sprint '${activeSprint.name}' is already active. Please complete it before starting a new sprint.`,
      });
    }

    sprint.status = 'active';
    await sprint.save();

    await logActivity({
      workspaceId: sprint.workspaceId,
      projectId: sprint.projectId,
      userId: req.user._id,
      action: 'started_sprint',
      entityType: 'sprint',
      entityTitle: sprint.name,
    });

    emitToProject(sprint.projectId.toString(), 'sprint:started', sprint);
    emitToWorkspace(sprint.workspaceId.toString(), 'sprint:updated', sprint);

    res.status(200).json({ success: true, data: sprint });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/sprints/:id/complete
const completeSprint = async (req, res, next) => {
  try {
    const { moveIncompleteToSprintId = null } = req.body;
    const sprint = await Sprint.findById(req.params.id);

    if (!sprint) {
      return res.status(404).json({ success: false, message: 'Sprint not found' });
    }

    const tasks = await Task.find({ sprintId: sprint._id, isArchived: false });
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
    const incompleteTasks = totalTasks - completedTasks;

    // Update incomplete tasks destination
    const incompleteTaskIds = tasks.filter((t) => t.status !== 'completed').map((t) => t._id);
    if (incompleteTaskIds.length > 0) {
      await Task.updateMany(
        { _id: { $in: incompleteTaskIds } },
        { sprintId: moveIncompleteToSprintId || null }
      );
    }

    sprint.status = 'closed';
    sprint.completedAt = new Date();
    sprint.summary = {
      totalTasks,
      completedTasks,
      inProgressTasks,
      incompleteTasks,
    };
    await sprint.save();

    await logActivity({
      workspaceId: sprint.workspaceId,
      projectId: sprint.projectId,
      userId: req.user._id,
      action: 'completed_sprint',
      entityType: 'sprint',
      entityTitle: sprint.name,
      details: sprint.summary,
    });

    emitToProject(sprint.projectId.toString(), 'sprint:completed', {
      sprint,
      summary: sprint.summary,
    });
    emitToWorkspace(sprint.workspaceId.toString(), 'sprint:updated', sprint);

    // Notify project members about sprint completion
    const members = await ProjectMember.find({ projectId: sprint.projectId });
    for (const m of members) {
      if (m.userId && m.userId.toString() !== req.user._id.toString()) {
        await sendNotification({
          recipientId: m.userId,
          senderId: req.user._id,
          workspaceId: sprint.workspaceId,
          projectId: sprint.projectId,
          type: 'sprint_ended',
          title: 'Sprint Completed',
          message: `${req.user.name} completed sprint '${sprint.name}' (${completedTasks}/${totalTasks} tasks done)`,
          link: `/projects/${sprint.projectId}/sprints`,
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        sprint,
        summary: sprint.summary,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/sprints/:id
const deleteSprint = async (req, res, next) => {
  try {
    const sprint = await Sprint.findById(req.params.id);
    if (!sprint) {
      return res.status(404).json({ success: false, message: 'Sprint not found' });
    }

    // Move tasks in this sprint to backlog
    await Task.updateMany({ sprintId: sprint._id }, { sprintId: null });
    await Sprint.findByIdAndDelete(sprint._id);

    emitToProject(sprint.projectId.toString(), 'sprint:deleted', { sprintId: sprint._id });

    res.status(200).json({ success: true, message: 'Sprint deleted successfully. Tasks moved to backlog.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSprints,
  getSprintById,
  createSprint,
  updateSprint,
  startSprint,
  completeSprint,
  deleteSprint,
};
