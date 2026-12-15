const Workspace = require('../models/Workspace');
const WorkspaceMember = require('../models/WorkspaceMember');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { logActivity } = require('../utils/activityLogger');

// @route GET /api/workspaces
const getWorkspaces = async (req, res, next) => {
  try {
    let workspaces = [];

    if (req.user.role === 'super_admin') {
      workspaces = await Workspace.find({ isArchived: false })
        .populate('owner', 'name email avatar')
        .populate('organizationId', 'name slug logo');
    } else {
      const memberships = await WorkspaceMember.find({ userId: req.user._id }).select('workspaceId role');
      const workspaceIds = memberships.map((m) => m.workspaceId);
      workspaces = await Workspace.find({ _id: { $in: workspaceIds }, isArchived: false })
        .populate('owner', 'name email avatar')
        .populate('organizationId', 'name slug logo');
    }

    res.status(200).json({ success: true, data: workspaces });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/workspaces/:id
const getWorkspace = async (req, res, next) => {
  try {
    const workspace = await Workspace.findById(req.params.id)
      .populate('owner', 'name email avatar')
      .populate('organizationId', 'name slug logo');

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const memberCount = await WorkspaceMember.countDocuments({ workspaceId: workspace._id });
    const projectCount = await Project.countDocuments({ workspaceId: workspace._id });
    const taskCount = await Task.countDocuments({ workspaceId: workspace._id, isArchived: false });

    res.status(200).json({
      success: true,
      data: {
        ...workspace.toObject(),
        stats: {
          members: memberCount,
          projects: projectCount,
          tasks: taskCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/workspaces
const createWorkspace = async (req, res, next) => {
  try {
    const { name, description, icon, color, organizationId } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Workspace name is required' });
    }

    let targetOrgId = organizationId;
    if (!targetOrgId) {
      let defaultOrg = await Organization.findOne({ owner: req.user._id });
      if (!defaultOrg) {
        defaultOrg = await Organization.findOne();
      }
      if (!defaultOrg) {
        defaultOrg = await Organization.create({
          name: 'Main Organization',
          slug: 'main-org',
          owner: req.user._id,
        });
      }
      targetOrgId = defaultOrg._id;
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);

    const workspace = await Workspace.create({
      name,
      slug,
      description,
      icon: icon || 'Layers',
      color: color || '#3b82f6',
      organizationId: targetOrgId,
      owner: req.user._id,
    });

    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: req.user._id,
      role: 'workspace_admin',
    });

    await logActivity({
      workspaceId: workspace._id,
      userId: req.user._id,
      action: 'invited_member',
      entityType: 'workspace',
      entityTitle: workspace.name,
      details: { role: 'workspace_admin' },
    });

    res.status(201).json({ success: true, data: workspace });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/workspaces/:id
const updateWorkspace = async (req, res, next) => {
  try {
    const { name, description, icon, color } = req.body;
    const workspace = await Workspace.findByIdAndUpdate(
      req.params.id,
      { name, description, icon, color },
      { new: true, runValidators: true }
    );

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    res.status(200).json({ success: true, data: workspace });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/workspaces/:id
const deleteWorkspace = async (req, res, next) => {
  try {
    const workspace = await Workspace.findByIdAndUpdate(req.params.id, { isArchived: true });
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }
    res.status(200).json({ success: true, message: 'Workspace archived successfully' });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/workspaces/:id/members or GET /api/workspaces/members
const getWorkspaceMembers = async (req, res, next) => {
  try {
    let workspaceId = req.params.id;
    if (!workspaceId || workspaceId === 'members') {
      workspaceId = req.headers['x-workspace-id'] || req.workspaceId || req.user?.lastActiveWorkspace;
    }

    let query = {};
    if (workspaceId && workspaceId !== 'members') {
      query.workspaceId = workspaceId;
    } else if (req.user?._id) {
      const membership = await WorkspaceMember.findOne({ userId: req.user._id });
      if (membership) {
        query.workspaceId = membership.workspaceId;
      }
    }

    const members = await WorkspaceMember.find(query)
      .populate('userId', 'name email avatar role title department')
      .sort({ joinedAt: 1 });

    res.status(200).json({ success: true, data: members });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/workspaces/:id/members
const inviteWorkspaceMember = async (req, res, next) => {
  try {
    const { email, role = 'member' } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    let user = await User.findOne({ email });
    if (!user) {
      // Auto-provision user account with default credentials for instant collaboration
      const tempPassword = 'User@12345';
      const name = email.split('@')[0].replace('.', ' ');
      user = await User.create({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        email,
        password: tempPassword,
        role: 'member',
      });
    }

    const existingMember = await WorkspaceMember.findOne({
      workspaceId: req.params.id,
      userId: user._id,
    });

    if (existingMember) {
      return res.status(400).json({ success: false, message: 'User is already a member of this workspace' });
    }

    const membership = await WorkspaceMember.create({
      workspaceId: req.params.id,
      userId: user._id,
      role,
    });

    const populated = await WorkspaceMember.findById(membership._id).populate(
      'userId',
      'name email avatar role title department'
    );

    await logActivity({
      workspaceId: req.params.id,
      userId: req.user._id,
      action: 'invited_member',
      entityType: 'workspace',
      entityTitle: user.name,
      details: { role, email: user.email },
    });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/workspaces/:id/members/:memberId
const updateMemberRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const membership = await WorkspaceMember.findOneAndUpdate(
      { workspaceId: req.params.id, _id: req.params.memberId },
      { role },
      { new: true }
    ).populate('userId', 'name email avatar role title department');

    if (!membership) {
      return res.status(404).json({ success: false, message: 'Membership not found' });
    }

    res.status(200).json({ success: true, data: membership });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/workspaces/:id/members/:memberId
const removeWorkspaceMember = async (req, res, next) => {
  try {
    const membership = await WorkspaceMember.findOneAndDelete({
      workspaceId: req.params.id,
      _id: req.params.memberId,
    });

    if (!membership) {
      return res.status(404).json({ success: false, message: 'Membership not found' });
    }

    res.status(200).json({ success: true, message: 'Member removed from workspace' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWorkspaces,
  getWorkspace,
  createWorkspace,
  updateWorkspace,
  deleteWorkspace,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  updateMemberRole,
  removeWorkspaceMember,
};
