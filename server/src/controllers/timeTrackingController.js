const TimeEntry = require('../models/TimeEntry');
const Task = require('../models/Task');
const { logActivity } = require('../utils/activityLogger');

// @route GET /api/time-tracking
const getTimeEntries = async (req, res, next) => {
  try {
    const { taskId, projectId, userId, startDate, endDate } = req.query;
    const workspaceId = req.workspaceId;

    const query = { workspaceId };
    if (taskId) query.taskId = taskId;
    if (projectId) query.projectId = projectId;
    if (userId) query.userId = userId;
    if (startDate || endDate) {
      query.startTime = {};
      if (startDate) query.startTime.$gte = new Date(startDate);
      if (endDate) query.startTime.$lte = new Date(endDate);
    }

    const entries = await TimeEntry.find(query)
      .populate('userId', 'name email avatar title')
      .populate('taskId', 'title key')
      .populate('projectId', 'name key')
      .sort({ startTime: -1 });

    res.status(200).json({ success: true, data: entries });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/time-tracking/active
const getActiveTimer = async (req, res, next) => {
  try {
    const activeEntry = await TimeEntry.findOne({
      userId: req.user._id,
      isRunning: true,
    })
      .populate('taskId', 'title key')
      .populate('projectId', 'name key');

    res.status(200).json({ success: true, data: activeEntry || null });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/time-tracking/start
const startTimer = async (req, res, next) => {
  try {
    const { taskId, description } = req.body;

    if (!taskId) {
      return res.status(400).json({ success: false, message: 'taskId is required' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Stop any existing running timer for this user
    const existingRunning = await TimeEntry.findOne({ userId: req.user._id, isRunning: true });
    if (existingRunning) {
      const duration = Math.round((new Date() - new Date(existingRunning.startTime)) / 1000);
      existingRunning.endTime = new Date();
      existingRunning.duration = duration;
      existingRunning.isRunning = false;
      await existingRunning.save();

      // Update task logged hours
      await Task.findByIdAndUpdate(existingRunning.taskId, {
        $inc: { loggedHours: duration / 3600 },
      });
    }

    const newEntry = await TimeEntry.create({
      taskId,
      projectId: task.projectId,
      workspaceId: task.workspaceId,
      userId: req.user._id,
      description: description || `Working on ${task.title}`,
      startTime: new Date(),
      isRunning: true,
      duration: 0,
    });

    const populated = await TimeEntry.findById(newEntry._id)
      .populate('taskId', 'title key')
      .populate('projectId', 'name key')
      .populate('userId', 'name email avatar');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/time-tracking/stop
const stopTimer = async (req, res, next) => {
  try {
    const entry = await TimeEntry.findOne({
      userId: req.user._id,
      isRunning: true,
    });

    if (!entry) {
      return res.status(404).json({ success: false, message: 'No active timer found' });
    }

    const endTime = new Date();
    const duration = Math.max(1, Math.round((endTime - new Date(entry.startTime)) / 1000));

    entry.endTime = endTime;
    entry.duration = duration;
    entry.isRunning = false;
    await entry.save();

    // Increment task logged hours (in decimal hours)
    const hours = duration / 3600;
    await Task.findByIdAndUpdate(entry.taskId, {
      $inc: { loggedHours: hours },
    });

    const task = await Task.findById(entry.taskId);
    await logActivity({
      workspaceId: entry.workspaceId,
      projectId: entry.projectId,
      taskId: entry.taskId,
      userId: req.user._id,
      action: 'logged_time',
      entityType: 'task',
      entityTitle: task ? task.title : 'Task',
      details: { durationSeconds: duration, durationHours: hours.toFixed(2) },
    });

    const populated = await TimeEntry.findById(entry._id)
      .populate('taskId', 'title key')
      .populate('projectId', 'name key')
      .populate('userId', 'name email avatar');

    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route POST /api/time-tracking/manual
const logManualTime = async (req, res, next) => {
  try {
    const { taskId, durationSeconds, description, date } = req.body;

    if (!taskId || !durationSeconds || durationSeconds <= 0) {
      return res.status(400).json({ success: false, message: 'taskId and valid durationSeconds are required' });
    }

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const startTime = date ? new Date(date) : new Date();
    const endTime = new Date(startTime.getTime() + durationSeconds * 1000);

    const entry = await TimeEntry.create({
      taskId,
      projectId: task.projectId,
      workspaceId: task.workspaceId,
      userId: req.user._id,
      description: description || `Logged time on ${task.title}`,
      startTime,
      endTime,
      duration: durationSeconds,
      isRunning: false,
    });

    const hours = durationSeconds / 3600;
    await Task.findByIdAndUpdate(task._id, {
      $inc: { loggedHours: hours },
    });

    await logActivity({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: req.user._id,
      action: 'logged_time',
      entityType: 'task',
      entityTitle: task.title,
      details: { durationSeconds, durationHours: hours.toFixed(2) },
    });

    const populated = await TimeEntry.findById(entry._id)
      .populate('taskId', 'title key')
      .populate('projectId', 'name key')
      .populate('userId', 'name email avatar');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @route DELETE /api/time-tracking/:id
const deleteTimeEntry = async (req, res, next) => {
  try {
    const entry = await TimeEntry.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Time entry not found' });
    }

    // Deduct logged hours from task
    const hours = (entry.duration || 0) / 3600;
    await Task.findByIdAndUpdate(entry.taskId, {
      $inc: { loggedHours: -hours },
    });

    await TimeEntry.findByIdAndDelete(entry._id);

    res.status(200).json({ success: true, message: 'Time entry deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @route GET /api/time-tracking/summary
const getTimeSummary = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { projectId } = req.query;

    const query = { workspaceId, isRunning: false };
    if (projectId) query.projectId = projectId;

    const entries = await TimeEntry.find(query)
      .populate('userId', 'name email avatar title')
      .populate('projectId', 'name key');

    let totalSeconds = 0;
    const userSummaryMap = {};
    const projectSummaryMap = {};

    entries.forEach((e) => {
      totalSeconds += e.duration || 0;

      // Group by user
      const uId = e.userId?._id?.toString() || 'unknown';
      if (!userSummaryMap[uId]) {
        userSummaryMap[uId] = {
          user: e.userId,
          totalSeconds: 0,
          entryCount: 0,
        };
      }
      userSummaryMap[uId].totalSeconds += e.duration || 0;
      userSummaryMap[uId].entryCount++;

      // Group by project
      const pId = e.projectId?._id?.toString() || 'unknown';
      if (!projectSummaryMap[pId]) {
        projectSummaryMap[pId] = {
          project: e.projectId,
          totalSeconds: 0,
          entryCount: 0,
        };
      }
      projectSummaryMap[pId].totalSeconds += e.duration || 0;
      projectSummaryMap[pId].entryCount++;
    });

    res.status(200).json({
      success: true,
      data: {
        totalDurationSeconds: totalSeconds,
        totalHours: +(totalSeconds / 3600).toFixed(2),
        byUser: Object.values(userSummaryMap),
        byProject: Object.values(projectSummaryMap),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTimeEntries,
  getActiveTimer,
  startTimer,
  stopTimer,
  logManualTime,
  deleteTimeEntry,
  getTimeSummary,
};
