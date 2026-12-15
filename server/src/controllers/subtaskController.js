const Subtask = require('../models/Subtask');
const Task = require('../models/Task');
const { emitToProject } = require('../sockets/socketManager');

// @route GET /api/tasks/:taskId/subtasks
const getSubtasks = async (req, res, next) => {
  try {
    const subtasks = await Subtask.find({ taskId: req.params.taskId }).sort({ order: 1, createdAt: 1 });
    res.status(200).json({ success: true, data: subtasks });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/tasks/:taskId/subtasks
const createSubtask = async (req, res, next) => {
  try {
    const { title } = req.body;
    const { taskId } = req.params;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Subtask title is required' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const count = await Subtask.countDocuments({ taskId });
    const subtask = await Subtask.create({
      taskId,
      title,
      order: count,
    });

    emitToProject(task.projectId.toString(), 'subtask:created', { taskId, subtask });

    res.status(201).json({ success: true, data: subtask });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/subtasks/:id/toggle
const toggleSubtask = async (req, res, next) => {
  try {
    const subtask = await Subtask.findById(req.params.id);
    if (!subtask) {
      return res.status(404).json({ success: false, message: 'Subtask not found' });
    }

    subtask.isCompleted = !subtask.isCompleted;
    subtask.completedAt = subtask.isCompleted ? new Date() : null;
    subtask.completedBy = subtask.isCompleted ? req.user._id : null;
    await subtask.save();

    const task = await Task.findById(subtask.taskId);
    if (task) {
      emitToProject(task.projectId.toString(), 'subtask:updated', { taskId: task._id, subtask });
    }

    res.status(200).json({ success: true, data: subtask });
  } catch (error) {
    next(error);
  }
};

// @route PUT /api/subtasks/:id
const updateSubtask = async (req, res, next) => {
  try {
    const { title, isCompleted } = req.body;
    const subtask = await Subtask.findByIdAndUpdate(
      req.params.id,
      {
        title,
        ...(isCompleted !== undefined ? { isCompleted, completedAt: isCompleted ? new Date() : null } : {}),
      },
      { new: true }
    );

    if (!subtask) {
      return res.status(404).json({ success: false, message: 'Subtask not found' });
    }

    const task = await Task.findById(subtask.taskId);
    if (task) {
      emitToProject(task.projectId.toString(), 'subtask:updated', { taskId: task._id, subtask });
    }

    res.status(200).json({ success: true, data: subtask });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/subtasks/:id
const deleteSubtask = async (req, res, next) => {
  try {
    const subtask = await Subtask.findByIdAndDelete(req.params.id);
    if (!subtask) {
      return res.status(404).json({ success: false, message: 'Subtask not found' });
    }

    const task = await Task.findById(subtask.taskId);
    if (task) {
      emitToProject(task.projectId.toString(), 'subtask:deleted', { taskId: subtask.taskId, subtaskId: subtask._id });
    }

    res.status(200).json({ success: true, message: 'Subtask deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSubtasks,
  createSubtask,
  toggleSubtask,
  updateSubtask,
  deleteSubtask,
};
