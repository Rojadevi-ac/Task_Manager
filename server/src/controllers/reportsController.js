const mongoose = require('mongoose');
const Task = require('../models/Task');
const Project = require('../models/Project');
const WorkspaceMember = require('../models/WorkspaceMember');
const Sprint = require('../models/Sprint');
const ExcelJS = require('exceljs');

// @route   GET /api/reports/workspace-overview
const getWorkspaceOverview = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;

    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      reviewTasks,
      todoTasks,
      criticalTasks,
      highTasks,
      mediumTasks,
      lowTasks,
      bugTasksCount,
      featureTasks,
      improvementTasks,
      standardTasks,
    ] = await Promise.all([
      Task.countDocuments({ workspaceId, isArchived: false }),
      Task.countDocuments({ workspaceId, status: 'completed', isArchived: false }),
      Task.countDocuments({ workspaceId, status: 'in_progress', isArchived: false }),
      Task.countDocuments({ workspaceId, status: 'review', isArchived: false }),
      Task.countDocuments({ workspaceId, status: 'todo', isArchived: false }),
      Task.countDocuments({ workspaceId, priority: 'critical', isArchived: false }),
      Task.countDocuments({ workspaceId, priority: 'high', isArchived: false }),
      Task.countDocuments({ workspaceId, priority: 'medium', isArchived: false }),
      Task.countDocuments({ workspaceId, priority: 'low', isArchived: false }),
      Task.countDocuments({ workspaceId, taskType: 'bug', isArchived: false }),
      Task.countDocuments({ workspaceId, taskType: 'feature', isArchived: false }),
      Task.countDocuments({ workspaceId, taskType: 'improvement', isArchived: false }),
      Task.countDocuments({ workspaceId, taskType: 'task', isArchived: false }),
    ]);

    const now = new Date();
    const [overdueTasks, myTasksCount] = await Promise.all([
      Task.countDocuments({
        workspaceId,
        isArchived: false,
        status: { $ne: 'completed' },
        dueDate: { $lt: now },
      }),
      Task.countDocuments({
        workspaceId,
        assigneeId: req.user._id,
        isArchived: false,
        status: { $ne: 'completed' },
      }),
    ]);

    const workspaceObjectId = new mongoose.Types.ObjectId(workspaceId);
    const members = await WorkspaceMember.find({ workspaceId }).populate('userId', 'name email avatar title');
    const memberTaskCounts = await Task.aggregate([
      { $match: { workspaceId: workspaceObjectId, isArchived: false } },
      {
        $group: {
          _id: '$assigneeId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        },
      },
    ]);

    const teamWorkload = members.map((m) => {
      const stats = memberTaskCounts.find((s) => s._id && s._id.toString() === m.userId?._id?.toString());
      return {
        user: m.userId,
        total: stats ? stats.total : 0,
        completed: stats ? stats.completed : 0,
        pending: stats ? stats.total - stats.completed : 0,
        inProgress: stats ? stats.inProgress : 0,
      };
    });

    const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const upcomingDeadlines = await Task.find({
      workspaceId,
      isArchived: false,
      status: { $ne: 'completed' },
      dueDate: { $gte: now, $lte: in14Days },
    })
      .populate('assigneeId', 'name avatar')
      .populate('projectId', 'name key')
      .sort({ dueDate: 1 })
      .limit(6);

    const projects = await Project.find({ workspaceId, status: { $ne: 'archived' } }).lean();
    const projectsWithProgress = await Promise.all(
      projects.map(async (p) => {
        const [pTotal, pDone] = await Promise.all([
          Task.countDocuments({ projectId: p._id, isArchived: false }),
          Task.countDocuments({ projectId: p._id, status: 'completed', isArchived: false }),
        ]);
        return {
          ...p,
          totalTasks: pTotal,
          completedTasks: pDone,
          progress: pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0,
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalProjects: projectsWithProgress.length,
          activeProjects: projectsWithProgress.filter((p) => p.status !== 'completed' && p.status !== 'archived').length,
          myTasksCount,
          totalTasks,
          completedTasks,
          inProgressTasks,
          reviewTasks,
          todoTasks,
          overdueTasks,
          bugTasksCount,
          overallCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
        distribution: {
          status: [
            { name: 'To Do', value: todoTasks, key: 'todo', color: '#94a3b8' },
            { name: 'In Progress', value: inProgressTasks, key: 'in_progress', color: '#3b82f6' },
            { name: 'Review', value: reviewTasks, key: 'review', color: '#f59e0b' },
            { name: 'Completed', value: completedTasks, key: 'completed', color: '#10b981' },
          ],
          priority: [
            { name: 'Critical', value: criticalTasks, key: 'critical', color: '#ef4444' },
            { name: 'High', value: highTasks, key: 'high', color: '#f97316' },
            { name: 'Medium', value: mediumTasks, key: 'medium', color: '#eab308' },
            { name: 'Low', value: lowTasks, key: 'low', color: '#64748b' },
          ],
          type: [
            { name: 'Task', value: standardTasks, key: 'task', color: '#6366f1' },
            { name: 'Bug', value: bugTasksCount, key: 'bug', color: '#ef4444' },
            { name: 'Feature', value: featureTasks, key: 'feature', color: '#8b5cf6' },
            { name: 'Improvement', value: improvementTasks, key: 'improvement', color: '#06b6d4' },
          ],
        },
        teamWorkload: teamWorkload.filter((tw) => tw.user),
        upcomingDeadlines,
        projects: projectsWithProgress,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/reports/project/:projectId
const getProjectReport = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId).populate('leadId', 'name email avatar');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const now = new Date();
    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      reviewTasks,
      todoTasks,
      overdueTasks,
      bugs,
      features,
      improvements,
    ] = await Promise.all([
      Task.countDocuments({ projectId, isArchived: false }),
      Task.countDocuments({ projectId, status: 'completed', isArchived: false }),
      Task.countDocuments({ projectId, status: 'in_progress', isArchived: false }),
      Task.countDocuments({ projectId, status: 'review', isArchived: false }),
      Task.countDocuments({ projectId, status: 'todo', isArchived: false }),
      Task.countDocuments({
        projectId,
        isArchived: false,
        status: { $ne: 'completed' },
        dueDate: { $lt: now },
      }),
      Task.countDocuments({ projectId, taskType: 'bug', isArchived: false }),
      Task.countDocuments({ projectId, taskType: 'feature', isArchived: false }),
      Task.countDocuments({ projectId, taskType: 'improvement', isArchived: false }),
    ]);

    const sprints = await Sprint.find({ projectId }).sort({ startDate: 1 });

    res.status(200).json({
      success: true,
      data: {
        project,
        summary: {
          totalTasks,
          completedTasks,
          inProgressTasks,
          reviewTasks,
          todoTasks,
          overdueTasks,
          completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
        typeBreakdown: {
          bugs,
          features,
          improvements,
          standard: totalTasks - (bugs + features + improvements),
        },
        sprints,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/reports/export-excel
const exportTasksExcel = async (req, res, next) => {
  try {
    const workspaceId = req.workspaceId;
    const { projectId } = req.query;

    const query = { workspaceId, isArchived: false };
    if (projectId) query.projectId = projectId;

    const tasks = await Task.find(query)
      .populate('assigneeId', 'name email')
      .populate('reporterId', 'name email')
      .populate('projectId', 'name key')
      .populate('sprintId', 'name')
      .sort({ createdAt: -1 });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Task Manager';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Deliverables & Tasks', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    sheet.columns = [
      { header: 'Task Key', key: 'key', width: 14 },
      { header: 'Task Title', key: 'title', width: 42 },
      { header: 'Project', key: 'project', width: 24 },
      { header: 'Type', key: 'type', width: 15 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Priority', key: 'priority', width: 14 },
      { header: 'Assignee', key: 'assignee', width: 22 },
      { header: 'Reporter', key: 'reporter', width: 22 },
      { header: 'Sprint', key: 'sprint', width: 28 },
      { header: 'Estimated (hrs)', key: 'estimated', width: 16 },
      { header: 'Logged (hrs)', key: 'logged', width: 16 },
      { header: 'Due Date', key: 'dueDate', width: 15 },
      { header: 'Created Date', key: 'createdAt', width: 15 },
    ];

    // Style Header Row
    const headerRow = sheet.getRow(1);
    headerRow.height = 24;
    headerRow.font = { bold: true, color: { argb: 'FF1E293B' }, size: 10, name: 'Segoe UI' };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
    headerRow.border = {
      bottom: { style: 'medium', color: { argb: 'FFCBD5E1' } },
    };

    // Add task rows
    tasks.forEach((t) => {
      const row = sheet.addRow({
        key: t.key,
        title: t.title,
        project: t.projectId ? `[${t.projectId.key}] ${t.projectId.name}` : '',
        type: t.taskType ? t.taskType.toUpperCase() : 'TASK',
        status: t.status ? t.status.replace('_', ' ').toUpperCase() : 'TODO',
        priority: t.priority ? t.priority.toUpperCase() : 'MEDIUM',
        assignee: t.assigneeId ? t.assigneeId.name : 'Unassigned',
        reporter: t.reporterId ? t.reporterId.name : '',
        sprint: t.sprintId ? t.sprintId.name : 'Backlog',
        estimated: t.estimatedHours || 0,
        logged: parseFloat((t.loggedHours || 0).toFixed(2)),
        dueDate: t.dueDate ? new Date(t.dueDate).toISOString().split('T')[0] : '—',
        createdAt: new Date(t.createdAt).toISOString().split('T')[0],
      });

      row.height = 20;
      row.font = { size: 9, name: 'Segoe UI' };
      row.alignment = { vertical: 'middle' };
      row.border = {
        bottom: { style: 'thin', color: { argb: 'FFF1F5F9' } },
      };
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="task-manager-report-${Date.now()}.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWorkspaceOverview,
  getProjectReport,
  exportTasksExcel,
};
