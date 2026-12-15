const Notification = require('../models/Notification');
const { emitToUser } = require('../sockets/socketManager');

const sendNotification = async ({
  recipientId,
  senderId,
  workspaceId,
  projectId = null,
  taskId = null,
  type,
  title,
  message,
  link = '',
}) => {
  try {
    // Don't notify oneself
    if (recipientId.toString() === senderId.toString()) {
      return null;
    }

    const notification = await Notification.create({
      recipientId,
      senderId,
      workspaceId,
      projectId,
      taskId,
      type,
      title,
      message,
      link,
    });

    const populated = await Notification.findById(notification._id)
      .populate('senderId', 'name email avatar')
      .populate('projectId', 'name key')
      .populate('taskId', 'title key');

    emitToUser(recipientId.toString(), 'notification:new', populated);

    return populated;
  } catch (error) {
    console.error('[NotificationService Error]:', error);
  }
};

module.exports = { sendNotification };
