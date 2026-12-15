const Activity = require('../models/Activity');

// @route GET /api/activities
const getActivities = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { projectId, taskId, limit = 40, page = 1 } = req.query;

    const query = { workspaceId };
    if (projectId) query.projectId = projectId;
    if (taskId) query.taskId = taskId;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [activities, total] = await Promise.all([
      Activity.find(query)
        .populate('userId', 'name email avatar title')
        .populate('projectId', 'name key')
        .populate('taskId', 'title key')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Activity.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: activities,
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

module.exports = {
  getActivities,
};
