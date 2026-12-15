const Comment = require('../models/Comment');
const Task = require('../models/Task');
const User = require('../models/User');
const { logActivity } = require('../utils/activityLogger');
const { sendNotification } = require('../utils/notificationService');
const { emitToProject } = require('../sockets/socketManager');

// @route GET /api/tasks/:taskId/comments
const getComments = async (req, res, next) => {
  try {
    const comments = await Comment.find({ taskId: req.params.taskId })
      .populate('authorId', 'name email avatar title')
      .populate('mentions', 'name email avatar')
      .sort({ createdAt: 1 });

    res.status(200).json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/tasks/:taskId/comments
const createComment = async (req, res, next) => {
  try {
    const { content, parentCommentId, mentions = [] } = req.body;
    const { taskId } = req.params;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content cannot be empty' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const comment = await Comment.create({
      taskId,
      authorId: req.user._id,
      content,
      parentCommentId: parentCommentId || null,
      mentions,
    });

    const populated = await Comment.findById(comment._id)
      .populate('authorId', 'name email avatar title')
      .populate('mentions', 'name email avatar');

    await logActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'added_comment',
      entityType: 'comment',
      entityTitle: task.title,
      details: { commentId: comment._id, snippet: content.slice(0, 80) },
    });

    // Notify task assignee if not author
    if (task.assigneeId && task.assigneeId.toString() !== req.user._id.toString()) {
      await sendNotification({
        recipientId: task.assigneeId,
        senderId: req.user._id,
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        type: 'comment_added',
        title: 'New Comment',
        message: `${req.user.name} commented on [${task.key}] ${task.title}`,
        link: `/projects/${task.projectId}?task=${task._id}`,
      });
    }

    // Notify mentioned users
    if (Array.isArray(mentions)) {
      for (const mentionedId of mentions) {
        if (mentionedId.toString() !== req.user._id.toString() && mentionedId.toString() !== task.assigneeId?.toString()) {
          await sendNotification({
            recipientId: mentionedId,
            senderId: req.user._id,
            workspaceId: task.workspaceId,
            projectId: task.projectId,
            taskId: task._id,
            type: 'mentioned',
            title: 'You were mentioned',
            message: `${req.user.name} mentioned you in [${task.key}] ${task.title}`,
            link: `/projects/${task.projectId}?task=${task._id}`,
          });
        }
      }
    }

    emitToProject(task.projectId.toString(), 'comment:created', { taskId, comment: populated });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/comments/:id
const updateComment = async (req, res, next) => {
  try {
    const { content } = req.body;
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    if (comment.authorId.toString() !== req.user._id.toString() && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized to edit this comment' });
    }

    comment.content = content;
    comment.isEdited = true;
    await comment.save();

    const populated = await Comment.findById(comment._id)
      .populate('authorId', 'name email avatar title')
      .populate('mentions', 'name email avatar');

    const task = await Task.findById(comment.taskId);
    if (task) {
      emitToProject(task.projectId.toString(), 'comment:updated', { taskId: task._id, comment: populated });
    }

    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/comments/:id
const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    if (comment.authorId.toString() !== req.user._id.toString() && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized to delete this comment' });
    }

    const taskId = comment.taskId;
    await Comment.findByIdAndDelete(comment._id);

    const task = await Task.findById(taskId);
    if (task) {
      emitToProject(task.projectId.toString(), 'comment:deleted', { taskId, commentId: req.params.id });
    }

    res.status(200).json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getComments,
  createComment,
  updateComment,
  deleteComment,
};
