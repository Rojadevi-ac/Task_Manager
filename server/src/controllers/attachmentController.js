const Attachment = require('../models/Attachment');
const Task = require('../models/Task');
const { logActivity } = require('../utils/activityLogger');
const { emitToProject } = require('../sockets/socketManager');
const path = require('path');
const fs = require('fs');

// @route GET /api/tasks/:taskId/attachments
const getAttachments = async (req, res, next) => {
  try {
    const attachments = await Attachment.find({ taskId: req.params.taskId })
      .populate('uploadedBy', 'name email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: attachments });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/tasks/:taskId/attachments
const uploadAttachment = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a file' });
    }

    const { taskId } = req.params;
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const fileUrl = `/uploads/${req.file.filename}`;

    const attachment = await Attachment.create({
      taskId,
      fileName: req.file.originalname,
      fileUrl,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      uploadedBy: req.user._id,
    });

    const populated = await Attachment.findById(attachment._id).populate(
      'uploadedBy',
      'name email avatar'
    );

    await logActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'uploaded_attachment',
      entityType: 'attachment',
      entityTitle: req.file.originalname,
      details: { fileName: req.file.originalname, fileSize: req.file.size },
    });

    emitToProject(task.projectId.toString(), 'attachment:created', { taskId, attachment: populated });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/attachments/:id
const deleteAttachment = async (req, res, next) => {
  try {
    const attachment = await Attachment.findById(req.params.id);
    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Attachment not found' });
    }

    const task = await Task.findById(attachment.taskId);

    // Delete file from disk if local
    if (attachment.fileUrl.startsWith('/uploads/')) {
      const filePath = path.join(__dirname, '../../', attachment.fileUrl);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await Attachment.findByIdAndDelete(attachment._id);

    if (task) {
      emitToProject(task.projectId.toString(), 'attachment:deleted', {
        taskId: task._id,
        attachmentId: req.params.id,
      });
    }

    res.status(200).json({ success: true, message: 'Attachment removed successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAttachments,
  uploadAttachment,
  deleteAttachment,
};
