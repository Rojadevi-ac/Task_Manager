const Activity = require('../models/Activity');
const { emitToWorkspace, emitToProject } = require('../sockets/socketManager');

const logActivity = async ({
  workspaceId,
  projectId = null,
  taskId = null,
  userId,
  action,
  entityType = 'task',
  entityTitle = '',
  details = {},
}) => {
  try {
    const activity = await Activity.create({
      workspaceId,
      projectId,
      taskId,
      userId,
      action,
      entityType,
      entityTitle,
      details,
    });

    const populated = await Activity.findById(activity._id)
      .populate('userId', 'name email avatar title')
      .populate('projectId', 'name key')
      .populate('taskId', 'title key');

    if (workspaceId) {
      emitToWorkspace(workspaceId, 'activity:new', populated);
    }
    if (projectId) {
      emitToProject(projectId, 'activity:new', populated);
    }

    return populated;
  } catch (error) {
    console.error('[ActivityLogger Error]:', error);
  }
};

module.exports = { logActivity };
