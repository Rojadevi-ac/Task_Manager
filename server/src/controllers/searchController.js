const Task = require('../models/Task');
const Project = require('../models/Project');
const WorkspaceMember = require('../models/WorkspaceMember');
const { escapeRegex } = require('../utils/escapeRegex');

// @route GET /api/search
const globalSearch = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { q } = req.query;

    if (!q || !q.trim()) {
      return res.status(200).json({
        success: true,
        data: {
          tasks: [],
          projects: [],
          members: [],
        },
      });
    }

    const searchRegex = { $regex: escapeRegex(q.trim()), $options: 'i' };

    const [tasks, projects, members] = await Promise.all([
      Task.find({
        workspaceId,
        isArchived: false,
        $or: [{ title: searchRegex }, { key: searchRegex }, { description: searchRegex }],
      })
        .populate('assigneeId', 'name email avatar')
        .populate('projectId', 'name key')
        .limit(10),

      Project.find({
        workspaceId,
        status: { $ne: 'archived' },
        $or: [{ name: searchRegex }, { key: searchRegex }, { description: searchRegex }],
      })
        .populate('leadId', 'name email avatar')
        .limit(6),

      WorkspaceMember.find({ workspaceId })
        .populate({
          path: 'userId',
          match: { $or: [{ name: searchRegex }, { email: searchRegex }, { title: searchRegex }] },
          select: 'name email avatar title department',
        })
        .limit(10),
    ]);

    const filteredMembers = members.filter((m) => m.userId !== null).map((m) => m.userId);

    res.status(200).json({
      success: true,
      data: {
        tasks,
        projects,
        members: filteredMembers,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  globalSearch,
};
