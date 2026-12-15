const http = require('http');
require('./src/config/env');
const mongoose = require('mongoose');
const createApp = require('./src/app');
const { connectInMemory, disconnectDB } = require('./src/config/db');
const { seedData } = require('./src/seeds/seed');

// Models
const User = require('./src/models/User');
const Task = require('./src/models/Task');
const Sprint = require('./src/models/Sprint');
const Project = require('./src/models/Project');
const Notification = require('./src/models/Notification');
const Workspace = require('./src/models/Workspace');

// Cron Jobs
const { runDeadlineReminderJob } = require('./src/jobs/deadlineReminder.job');
const { runOverdueTasksJob } = require('./src/jobs/overdueTasks.job');
const { runSprintReminderJob } = require('./src/jobs/sprintReminder.job');
const { runRecurringTasksJob, calculateNextDueDate } = require('./src/jobs/recurringTasks.job');
const { runNotificationCleanupJob } = require('./src/jobs/notificationCleanup.job');
const { getJobStatus, runJobByName } = require('./src/jobs');

const runTestSuite = async () => {
  console.log('🧪 ========================================================');
  console.log('🧪 Starting Full-Stack Automated Test & Verification Suite');
  console.log('🧪 ========================================================\n');

  let server;
  let baseUrl;

  try {
    // 1. Connect to isolated in-memory test database and seed fresh data
    console.log('[1/12] Connecting to isolated in-memory database and running seed...');
    await connectInMemory();
    await seedData();
    console.log('✅ Database connected and seeded successfully.\n');

    // 2. Start Express app on random available port
    console.log('[2/12] Starting Express test server instance...');
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://localhost:${port}`;
    console.log(`✅ Test server running on ${baseUrl}\n`);

    // Helper fetch function
    const apiCall = async (method, path, body = null, token = null, workspaceId = null) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (workspaceId) headers['X-Workspace-ID'] = workspaceId;

      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : null,
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        return { status: res.status, data: json, headers: res.headers };
      }
      const buffer = await res.arrayBuffer();
      return { status: res.status, buffer: Buffer.from(buffer), headers: res.headers };
    };

    // 3. Test Health Endpoint
    console.log('[3/12] Testing Health Endpoint (/api/health)...');
    const health = await apiCall('GET', '/api/health');
    if (health.status !== 200 || !health.data.success || !health.data.cronScheduler) {
      throw new Error(`Health check failed: ${JSON.stringify(health.data)}`);
    }
    console.log(`✅ Health check returned 200 OK with Cron Scheduler (${health.data.cronScheduler.totalJobs} jobs active).\n`);

    // 4. Test User Authentication
    console.log('[4/12] Testing User Authentication (Roja, Sunil, Viewer)...');
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'roja@tasks.com').trim().toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Password@123';
    const rojaLogin = await apiCall('POST', '/api/auth/login', {
      email: adminEmail,
      password: adminPassword,
    });
    if (rojaLogin.status !== 200 || !rojaLogin.data.data.accessToken) {
      throw new Error(`Roja login failed: ${JSON.stringify(rojaLogin.data)}`);
    }
    const rojaToken = rojaLogin.data.data.accessToken;
    const workspaceId = rojaLogin.data.data.activeWorkspace._id;

    const viewerLogin = await apiCall('POST', '/api/auth/login', {
      email: 'viewer@tasks.com',
      password: 'Password@123',
    });
    const viewerToken = viewerLogin.data.data.accessToken;
    console.log('✅ Authentication verified for Super Admin and Read-Only Viewer.\n');

    // 5. Test Workspaces & Projects
    console.log('[5/12] Testing Workspaces & Projects Endpoints...');
    const projRes = await apiCall('GET', '/api/projects', null, rojaToken, workspaceId);
    if (projRes.status !== 200 || projRes.data.data.length === 0) {
      throw new Error(`Failed to list projects: ${JSON.stringify(projRes.data)}`);
    }
    const projects = projRes.data.data;
    const testProject = projects[0];
    console.log(`✅ Retrieved ${projects.length} projects.\n`);

    // 6. Test Job 1: Deadline Reminder (Task due tomorrow)
    console.log('[6/12] Testing Job 1 — Task Deadline Reminder...');
    const userSurya = await User.findOne({ email: 'surya@tasks.com' });
    const userRoja = await User.findOne({ email: adminEmail });

    const dueTomorrow = new Date(Date.now() + 20 * 60 * 60 * 1000); // 20 hours ahead
    const testDeadlineTask = await Task.create({
      key: 'TEST-DEADLINE-1',
      title: 'Automated Deadline Test Task',
      taskType: 'task',
      status: 'in_progress',
      priority: 'high',
      workspaceId,
      projectId: testProject._id,
      assigneeId: userSurya._id,
      reporterId: userRoja._id,
      dueDate: dueTomorrow,
    });

    const completedTask = await Task.create({
      key: 'TEST-DEADLINE-COMPLETED',
      title: 'Completed Deadline Task',
      taskType: 'task',
      status: 'completed',
      priority: 'medium',
      workspaceId,
      projectId: testProject._id,
      assigneeId: userSurya._id,
      reporterId: userRoja._id,
      dueDate: dueTomorrow,
    });

    // Run Job
    const deadlineStats1 = await runDeadlineReminderJob();
    if (deadlineStats1.notified < 1) {
      throw new Error('Deadline reminder failed to notify task due tomorrow');
    }

    // Verify Notification Created
    const deadlineNotif = await Notification.findOne({
      recipientId: userSurya._id,
      taskId: testDeadlineTask._id,
      type: 'deadline_approaching',
    });
    if (!deadlineNotif) {
      throw new Error('Deadline notification not found in database');
    }

    // Verify Completed Task was NOT notified
    const completedNotif = await Notification.findOne({
      recipientId: userSurya._id,
      taskId: completedTask._id,
      type: 'deadline_approaching',
    });
    if (completedNotif) {
      throw new Error('Completed task should not have generated a deadline notification');
    }

    // Test Duplicate Prevention (Run again immediately)
    const deadlineStats2 = await runDeadlineReminderJob();
    if (deadlineStats2.notified !== 0) {
      throw new Error(`Duplicate deadline notification was created! Notified count: ${deadlineStats2.notified}`);
    }
    console.log('✅ Job 1: Deadline Reminder & Duplicate Prevention verified.\n');

    // 7. Test Job 2: Overdue Task Detection
    console.log('[7/12] Testing Job 2 — Overdue Task Detection...');
    const overduePastDate = new Date(Date.now() - 48 * 60 * 60 * 1000); // 2 days ago
    const testOverdueTask = await Task.create({
      key: 'TEST-OVERDUE-1',
      title: 'Automated Overdue Test Task',
      taskType: 'bug',
      status: 'todo',
      priority: 'critical',
      workspaceId,
      projectId: testProject._id,
      assigneeId: userSurya._id,
      reporterId: userRoja._id,
      dueDate: overduePastDate,
      isOverdue: false,
    });

    const overdueStats1 = await runOverdueTasksJob();
    if (overdueStats1.markedOverdue < 1 || overdueStats1.notified < 1) {
      throw new Error('Overdue task was not detected or notified');
    }

    // Verify task flagged
    const updatedOverdueTask = await Task.findById(testOverdueTask._id);
    if (!updatedOverdueTask.isOverdue) {
      throw new Error('Task isOverdue flag was not updated to true');
    }

    // Test Duplicate Prevention
    const overdueStats2 = await runOverdueTasksJob();
    if (overdueStats2.notified !== 0) {
      throw new Error(`Duplicate overdue notification created! Notified count: ${overdueStats2.notified}`);
    }
    console.log('✅ Job 2: Overdue Task Detection & Idempotency verified.\n');

    // 8. Test Job 3: Sprint Ending Reminder
    console.log('[8/12] Testing Job 3 — Sprint Ending Reminder...');
    const sprintEndingTomorrow = await Sprint.create({
      name: 'Sprint Ending Soon Test',
      projectId: testProject._id,
      workspaceId,
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 18 * 60 * 60 * 1000), // 18 hours from now
      status: 'active',
    });

    const sprintStats1 = await runSprintReminderJob();
    if (sprintStats1.notified < 1) {
      throw new Error('Sprint ending reminder failed to notify members');
    }

    // Test Duplicate Prevention
    const sprintStats2 = await runSprintReminderJob();
    if (sprintStats2.notified !== 0) {
      throw new Error('Duplicate sprint reminder was created');
    }
    console.log('✅ Job 3: Sprint Ending Reminder & Duplicate Prevention verified.\n');

    // 9. Test Job 4: Recurring Tasks Generator
    console.log('[9/12] Testing Job 4 — Recurring Tasks...');
    const recurringTemplate = await Task.create({
      key: 'TEST-REC-TEMPLATE',
      title: 'Weekly Systems Checkup',
      description: 'Weekly automated maintenance checklist',
      taskType: 'task',
      status: 'todo',
      priority: 'medium',
      workspaceId,
      projectId: testProject._id,
      assigneeId: userSurya._id,
      reporterId: userRoja._id,
      estimatedHours: 2,
      recurrence: {
        enabled: true,
        frequency: 'weekly',
        interval: 1,
        nextDueDate: new Date(Date.now() - 1000), // Due now
        lastGeneratedDate: null,
      },
    });

    const recStats1 = await runRecurringTasksJob();
    if (recStats1.created < 1) {
      throw new Error('Recurring task job failed to spawn new task instance');
    }

    // Verify spawned instance
    const spawnedTask = await Task.findOne({
      'recurrence.templateTaskId': recurringTemplate._id,
    });
    if (!spawnedTask) {
      throw new Error('Spawned recurring task not found in database');
    }

    // Verify template nextDueDate was advanced
    const updatedTemplate = await Task.findById(recurringTemplate._id);
    if (!updatedTemplate.recurrence.nextDueDate || updatedTemplate.recurrence.nextDueDate <= new Date()) {
      throw new Error('Template nextDueDate was not properly calculated/advanced');
    }

    // Duplicate Prevention (Running again immediately should NOT create another task)
    const recStats2 = await runRecurringTasksJob();
    if (recStats2.created !== 0) {
      throw new Error('Duplicate recurring task was created');
    }
    console.log('✅ Job 4: Recurring Tasks Generation & Next Cycle calculation verified.\n');

    // 10. Test Job 5: Notification Cleanup
    console.log('[10/12] Testing Job 5 — Notification Cleanup...');
    const oldDate = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000); // 100 days old

    // Create old read notification (should be deleted)
    const oldReadNotif = await Notification.create({
      recipientId: userSurya._id,
      senderId: userRoja._id,
      workspaceId,
      type: 'task_assigned',
      title: 'Old Read Task',
      message: 'Old read message',
      isRead: true,
      createdAt: oldDate,
    });

    // Create old unread notification (should be PRESERVED)
    const oldUnreadNotif = await Notification.create({
      recipientId: userSurya._id,
      senderId: userRoja._id,
      workspaceId,
      type: 'task_assigned',
      title: 'Old Unread Important Task',
      message: 'Old unread message',
      isRead: false,
      createdAt: oldDate,
    });

    const cleanupStats = await runNotificationCleanupJob(90);
    if (cleanupStats.deleted < 1) {
      throw new Error('Notification cleanup failed to delete old read notification');
    }

    const checkOldRead = await Notification.findById(oldReadNotif._id);
    if (checkOldRead) {
      throw new Error('Old read notification was not deleted');
    }

    const checkOldUnread = await Notification.findById(oldUnreadNotif._id);
    if (!checkOldUnread) {
      throw new Error('Old UNREAD notification was incorrectly deleted! Unread items must be preserved.');
    }
    console.log('✅ Job 5: Notification Cleanup (deleted old read, preserved unread) verified.\n');

    // 11. Test Admin Job Endpoints & RBAC Protection
    console.log('[11/12] Testing Admin Cron Monitoring Endpoints & RBAC Security...');
    
    // Viewer should be FORBIDDEN (403) across admin and all CRUD mutations
    const viewerStatusRes = await apiCall('GET', '/api/admin/jobs/status', null, viewerToken);
    if (viewerStatusRes.status !== 403) {
      throw new Error(`Viewer should be forbidden from accessing admin jobs API. Got status: ${viewerStatusRes.status}`);
    }

    const viewerCrudChecks = [
      ['POST', '/api/tasks', { title: 'Blocked task', projectId: testProject._id }],
      ['PUT', `/api/tasks/${testDeadlineTask._id}`, { status: 'completed' }],
      ['DELETE', `/api/tasks/${testDeadlineTask._id}`, null],
      ['POST', '/api/projects', { name: 'Blocked Project', key: 'BLK' }],
      ['POST', '/api/workspaces', { name: 'Blocked Workspace' }],
      ['PUT', '/api/notifications/read-all', null],
      ['PUT', '/api/auth/profile', { name: 'Hacked Viewer' }],
    ];
    for (const [m, p, body] of viewerCrudChecks) {
      const r = await apiCall(m, p, body, viewerToken, workspaceId);
      if (r.status !== 403) {
        throw new Error(`Expected 403 for Viewer ${m} ${p}, got ${r.status}`);
      }
    }

    // Super Admin should SUCCEED (200)
    const adminStatusRes = await apiCall('GET', '/api/admin/jobs/status', null, rojaToken);
    if (adminStatusRes.status !== 200 || !adminStatusRes.data.data.jobs) {
      throw new Error('Admin failed to get job status');
    }

    // Test Manual Trigger endpoint
    const manualRunRes = await apiCall('POST', '/api/admin/jobs/run/deadlineReminder', null, rojaToken);
    if (manualRunRes.status !== 200 || !manualRunRes.data.success) {
      throw new Error(`Manual job trigger failed: ${JSON.stringify(manualRunRes.data)}`);
    }
    console.log('✅ Admin endpoints & RBAC security checks verified.\n');

    // 12. Test Excel Export
    console.log('[12/12] Testing Excel (.xlsx) Report generation...');
    const excelRes = await apiCall('GET', '/api/reports/export-excel', null, rojaToken, workspaceId);
    if (excelRes.status !== 200 || !excelRes.buffer) {
      throw new Error('Excel report export failed');
    }
    console.log(`✅ Excel report successfully generated (${excelRes.buffer.length} bytes).\n`);

    // 13. Test Part 2 Gen AI Endpoints (Hybrid Search, RAG, Agent HITL, RBAC, Structured Triage, Sprint Risk Digest)
    console.log('[13/13] Testing Gen AI Hybrid RAG, Tool Agent (HITL + RBAC), Structured Triage & Sprint Digest...');
    const aiSearchRes = await apiCall('GET', '/api/ai/search?q=login+authentication', null, rojaToken, workspaceId);
    if (aiSearchRes.status !== 200 || !aiSearchRes.data.data?.results?.length) {
      throw new Error(`Hybrid AI search failed: ${JSON.stringify(aiSearchRes.data)}`);
    }

    const aiAskRes = await apiCall(
      'POST',
      '/api/ai/ask',
      { question: 'What tasks are overdue?' },
      rojaToken,
      workspaceId
    );
    if (aiAskRes.status !== 200 || !aiAskRes.data.data?.answer || !aiAskRes.data.data?.citations?.length) {
      throw new Error(`Grounded RAG ask failed: ${JSON.stringify(aiAskRes.data)}`);
    }

    // Viewer should be able to query read-only AI, but blocked on mutating proposals & /agent/approve
    const viewerReadAgent = await apiCall(
      'POST',
      '/api/ai/agent',
      { message: 'Who has capacity?' },
      viewerToken,
      workspaceId
    );
    if (viewerReadAgent.status !== 200) {
      throw new Error(`Viewer read-only AI query failed: ${JSON.stringify(viewerReadAgent.data)}`);
    }

    const viewerMutateAgent = await apiCall(
      'POST',
      '/api/ai/agent',
      { message: 'Create a high priority bug for SSL timeout in WEB' },
      viewerToken,
      workspaceId
    );
    if (viewerMutateAgent.status !== 200 || viewerMutateAgent.data.data?.pendingAction !== null) {
      throw new Error('Viewer should not receive a mutating HITL proposal');
    }

    // Super Admin receives HITL proposal and executes via /api/ai/agent/approve
    const adminMutateAgent = await apiCall(
      'POST',
      '/api/ai/agent',
      { message: 'Create a high priority bug for SSL timeout in WEB' },
      rojaToken,
      workspaceId
    );
    const pendingAction = adminMutateAgent.data.data?.pendingAction;
    if (!pendingAction || pendingAction.toolName !== 'create_task') {
      throw new Error(`Expected create_task HITL proposal, got: ${JSON.stringify(adminMutateAgent.data)}`);
    }

    const viewerApproveRes = await apiCall(
      'POST',
      '/api/ai/agent/approve',
      { toolName: pendingAction.toolName, args: pendingAction.args },
      viewerToken,
      workspaceId
    );
    if (viewerApproveRes.status !== 403) {
      throw new Error(`Viewer approve endpoint should return 403, got ${viewerApproveRes.status}`);
    }

    const adminApproveRes = await apiCall(
      'POST',
      '/api/ai/agent/approve',
      { toolName: pendingAction.toolName, args: pendingAction.args },
      rojaToken,
      workspaceId
    );
    if (adminApproveRes.status !== 200 || !adminApproveRes.data.data?.task?.key) {
      throw new Error(`Admin HITL approval failed: ${JSON.stringify(adminApproveRes.data)}`);
    }

    // Structured meeting notes -> task + duplicate bug check + AI sprint digest
    const parseRes = await apiCall(
      'POST',
      '/api/ai/parse-tasks',
      { notes: 'Critical login crash on Safari mobile\n- Reproduce on iOS 18\n- Fix cookie SameSite handling' },
      rojaToken,
      workspaceId
    );
    if (parseRes.status !== 200 || parseRes.data.data?.taskType !== 'bug' || !parseRes.data.data?.subtasks?.length) {
      throw new Error(`Meeting-to-task structured parse failed: ${JSON.stringify(parseRes.data)}`);
    }

    const dupeRes = await apiCall(
      'POST',
      '/api/ai/check-duplicates',
      { title: 'Android push notification sound fix' },
      rojaToken,
      workspaceId
    );
    if (dupeRes.status !== 200 || !dupeRes.data.data?.matches?.length) {
      throw new Error(`Duplicate bug check failed: ${JSON.stringify(dupeRes.data)}`);
    }

    const digestRes = await apiCall('POST', '/api/ai/digest/generate', {}, rojaToken, workspaceId);
    if (digestRes.status !== 201 || !digestRes.data.data?.summary) {
      throw new Error(`AI sprint risk digest failed: ${JSON.stringify(digestRes.data)}`);
    }
    console.log('✅ All Gen AI capabilities (Hybrid RAG, HITL Agent, RBAC, Structured Triage & Sprint Digest) verified.\n');

    console.log('🎉 ========================================================');
    console.log('🎉 ALL 13 TEST SUITE MODULES PASSED WITH 100% SUCCESS!');
    console.log('🎉 Background Cron Automation, SaaS & Gen AI Engine verified.');
    console.log('🎉 ========================================================');
  } catch (err) {
    console.error('\n❌ TEST SUITE FAILED:');
    console.error(err);
    process.exit(1);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  }
};

runTestSuite();
