const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const Task = require('../models/Task');
const Sprint = require('../models/Sprint');
const { logActivity } = require('../utils/activityLogger');
const { sendNotification } = require('../utils/notificationService');

// @route GET /api/projects
const getProjects = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { status, search } = req.query;

    const query = { workspaceId };
    if (status && status !== 'all') {
      query.status = status;
    } else {
      query.status = { $ne: 'archived' };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { key: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const projects = await Project.find(query)
      .populate('leadId', 'name email avatar title')
      .populate('teams', 'name')
      .sort({ updatedAt: -1 });

    // Calculate aggregated metrics for each project
    const projectsWithMetrics = await Promise.all(
      projects.map(async (project) => {
        const [totalTasks, completedTasks, memberCount] = await Promise.all([
          Task.countDocuments({ projectId: project._id, isArchived: false }),
          Task.countDocuments({ projectId: project._id, status: 'completed', isArchived: false }),
          ProjectMember.countDocuments({ projectId: project._id }),
        ]);

        const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        return {
          ...project.toObject(),
          stats: {
            totalTasks,
            completedTasks,
            progress,
            members: memberCount,
          },
        };
      })
    );

    res.status(200).json({ success: true, data: projectsWithMetrics });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/projects/:id
const getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('leadId', 'name email avatar title department')
      .populate('teams', 'name description members');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const members = await ProjectMember.find({ projectId: project._id }).populate(
      'userId',
      'name email avatar title department'
    );

    const [totalTasks, completedTasks, inProgressTasks, reviewTasks, todoTasks, bugCount, activeSprint] =
      await Promise.all([
        Task.countDocuments({ projectId: project._id, isArchived: false }),
        Task.countDocuments({ projectId: project._id, status: 'completed', isArchived: false }),
        Task.countDocuments({ projectId: project._id, status: 'in_progress', isArchived: false }),
        Task.countDocuments({ projectId: project._id, status: 'review', isArchived: false }),
        Task.countDocuments({ projectId: project._id, status: 'todo', isArchived: false }),
        Task.countDocuments({ projectId: project._id, taskType: 'bug', isArchived: false }),
        Sprint.findOne({ projectId: project._id, status: 'active' }),
      ]);

    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    res.status(200).json({
      success: true,
      data: {
        ...project.toObject(),
        members,
        stats: {
          totalTasks,
          completedTasks,
          inProgressTasks,
          reviewTasks,
          todoTasks,
          bugCount,
          progress,
          activeSprint: activeSprint ? { id: activeSprint._id, name: activeSprint.name } : null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/projects
const createProject = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { name, key, description, leadId, priority, status, startDate, endDate, teams = [], memberIds = [] } = req.body;

    if (!name || !key) {
      return res.status(400).json({ success: false, message: 'Project name and key are required' });
    }

    const cleanKey = key.trim().toUpperCase();

    // Check duplicate key in workspace
    const existing = await Project.findOne({ workspaceId, key: cleanKey });
    if (existing) {
      return res.status(409).json({ success: false, message: `Project key '${cleanKey}' already exists in this workspace` });
    }

    const project = await Project.create({
      name,
      key: cleanKey,
      description,
      workspaceId,
      leadId: leadId || req.user._id,
      priority: priority || 'medium',
      status: status || 'active',
      startDate: startDate || new Date(),
      endDate: endDate || null,
      teams,
    });

    // Add creator/lead to project members
    await ProjectMember.create({
      projectId: project._id,
      userId: leadId || req.user._id,
      role: 'lead',
    });

    // Add additional memberIds if provided
    for (const memberId of memberIds) {
      if (memberId.toString() !== (leadId || req.user._id).toString()) {
        await ProjectMember.create({
          projectId: project._id,
          userId: memberId,
          role: 'member',
        });
        await sendNotification({
          recipientId: memberId,
          senderId: req.user._id,
          workspaceId,
          projectId: project._id,
          type: 'project_added',
          title: 'Added to Project',
          message: `${req.user.name} added you to project ${project.name}`,
          link: `/projects/${project._id}`,
        });
      }
    }

    await logActivity({
      workspaceId,
      projectId: project._id,
      userId: req.user._id,
      action: 'created_project',
      entityType: 'project',
      entityTitle: project.name,
      details: { key: project.key, status: project.status },
    });

    res.status(201).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/projects/:id
const updateProject = async (req, res, next) => {
  try {
    const { name, description, leadId, priority, status, startDate, endDate, teams } = req.body;
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { name, description, leadId, priority, status, startDate, endDate, teams },
      { new: true, runValidators: true }
    )
      .populate('leadId', 'name email avatar title')
      .populate('teams', 'name');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      userId: req.user._id,
      action: 'updated_project',
      entityType: 'project',
      entityTitle: project.name,
      details: { priority, status },
    });

    res.status(200).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/projects/:id
const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { status: 'archived' });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    res.status(200).json({ success: true, message: 'Project archived successfully' });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/projects/:id/members
const getProjectMembers = async (req, res, next) => {
  try {
    const members = await ProjectMember.find({ projectId: req.params.id })
      .populate('userId', 'name email avatar role title department')
      .sort({ joinedAt: 1 });

    res.status(200).json({ success: true, data: members });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/projects/:id/members
const addProjectMember = async (req, res, next) => {
  try {
    const { userId, role = 'member' } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const existing = await ProjectMember.findOne({ projectId: req.params.id, userId });
    if (existing) {
      return res.status(400).json({ success: false, message: 'User is already a project member' });
    }

    const member = await ProjectMember.create({
      projectId: req.params.id,
      userId,
      role,
    });

    const populated = await ProjectMember.findById(member._id).populate(
      'userId',
      'name email avatar role title department'
    );

    const project = await Project.findById(req.params.id);

    await sendNotification({
      recipientId: userId,
      senderId: req.user._id,
      workspaceId: project.workspaceId,
      projectId: project._id,
      type: 'project_added',
      title: 'Added to Project',
      message: `${req.user.name} added you to project ${project.name}`,
      link: `/projects/${project._id}`,
    });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/projects/:id/members/:memberId
const removeProjectMember = async (req, res, next) => {
  try {
    const membership = await ProjectMember.findOneAndDelete({
      projectId: req.params.id,
      _id: req.params.memberId,
    });

    if (!membership) {
      return res.status(404).json({ success: false, message: 'Member not found in project' });
    }

    res.status(200).json({ success: true, message: 'Member removed from project' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  getProjectMembers,
  addProjectMember,
  removeProjectMember,
};
