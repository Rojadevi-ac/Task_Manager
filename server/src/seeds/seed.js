const mongoose = require('mongoose');
require('../config/env');
const User = require('../models/User');
const Organization = require('../models/Organization');
const Workspace = require('../models/Workspace');
const WorkspaceMember = require('../models/WorkspaceMember');
const Team = require('../models/Team');
const Project = require('../models/Project');
const ProjectMember = require('../models/ProjectMember');
const Sprint = require('../models/Sprint');
const Task = require('../models/Task');
const Subtask = require('../models/Subtask');
const Comment = require('../models/Comment');
const TimeEntry = require('../models/TimeEntry');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');

const seedData = async () => {
  console.log('🌱 [Seed] Clearing existing collections...');
  await Promise.all([
    User.deleteMany({}),
    Organization.deleteMany({}),
    Workspace.deleteMany({}),
    WorkspaceMember.deleteMany({}),
    Team.deleteMany({}),
    Project.deleteMany({}),
    ProjectMember.deleteMany({}),
    Sprint.deleteMany({}),
    Task.deleteMany({}),
    Subtask.deleteMany({}),
    Comment.deleteMany({}),
    TimeEntry.deleteMany({}),
    Activity.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  console.log('🌱 [Seed] Creating Users (Roja, Sunil, Surya, Beula, Priya, Savitha, Naveen, Syed, Viewer)...');
  const users = await User.create([
    {
      name: 'Roja',
      email: (process.env.SEED_ADMIN_EMAIL || 'roja@tasks.com').trim().toLowerCase(),
      password: process.env.SEED_ADMIN_PASSWORD || 'Password@123',
      role: 'super_admin',
      title: 'Super Admin & VP',
      department: 'Leadership',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Sunil',
      email: 'sunil@tasks.com',
      password: 'Password@123',
      role: 'project_manager',
      title: 'Team Manager',
      department: 'Product & Engineering',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Surya',
      email: 'surya@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'Senior Software Engineer',
      department: 'Engineering',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Beula',
      email: 'beula@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'Frontend Developer',
      department: 'Engineering',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Priya',
      email: 'priya@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'UI/UX Designer',
      department: 'Design',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Savitha',
      email: 'savitha@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'QA & Test Engineer',
      department: 'Quality',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Naveen',
      email: 'naveen@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'Backend Developer',
      department: 'Engineering',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Syed',
      email: 'syed@tasks.com',
      password: 'Password@123',
      role: 'member',
      title: 'DevOps Engineer',
      department: 'Infrastructure',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    },
    {
      name: 'Viewer',
      email: 'viewer@tasks.com',
      password: 'Password@123',
      role: 'viewer',
      title: 'Read-Only Viewer',
      department: 'Guest / Auditor',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    },
  ]);

  const [roja, sunil, surya, beula, priya, savitha, naveen, syed, viewer] = users;

  console.log('🌱 [Seed] Creating Organization & Workspaces...');
  const org = await Organization.create({
    name: 'Task Manager Organization',
    slug: 'task-manager-org',
    owner: roja._id,
    plan: 'enterprise',
  });

  const mainWorkspace = await Workspace.create({
    name: 'Product Development',
    slug: 'product-dev',
    description: 'Main workspace for software engineering, design sprints, and app releases.',
    organizationId: org._id,
    owner: roja._id,
    icon: 'Layers',
    color: '#3b82f6',
  });

  const mktWorkspace = await Workspace.create({
    name: 'Marketing & Operations',
    slug: 'marketing-ops',
    description: 'Growth campaigns, customer support, and outreach.',
    organizationId: org._id,
    owner: roja._id,
    icon: 'TrendingUp',
    color: '#10b981',
  });

  const infraWorkspace = await Workspace.create({
    name: 'Cloud & Infrastructure',
    slug: 'cloud-infra',
    description: 'Cloud architecture, Kubernetes clusters, and security policies.',
    organizationId: org._id,
    owner: roja._id,
    icon: 'Shield',
    color: '#8b5cf6',
  });

  console.log('🌱 [Seed] Adding Workspace Memberships...');
  for (const user of users) {
    await WorkspaceMember.create({
      workspaceId: mainWorkspace._id,
      userId: user._id,
      role: user._id.equals(roja._id)
        ? 'workspace_admin'
        : user._id.equals(sunil._id)
        ? 'project_manager'
        : user.role === 'viewer'
        ? 'guest'
        : 'member',
    });
  }

  await WorkspaceMember.create([
    { workspaceId: mktWorkspace._id, userId: roja._id, role: 'workspace_admin' },
    { workspaceId: mktWorkspace._id, userId: sunil._id, role: 'project_manager' },
    { workspaceId: mktWorkspace._id, userId: priya._id, role: 'member' },
    { workspaceId: mktWorkspace._id, userId: savitha._id, role: 'member' },
    { workspaceId: mktWorkspace._id, userId: viewer._id, role: 'guest' },
  ]);

  await WorkspaceMember.create([
    { workspaceId: infraWorkspace._id, userId: roja._id, role: 'workspace_admin' },
    { workspaceId: infraWorkspace._id, userId: syed._id, role: 'project_manager' },
    { workspaceId: infraWorkspace._id, userId: naveen._id, role: 'member' },
    { workspaceId: infraWorkspace._id, userId: surya._id, role: 'member' },
    { workspaceId: infraWorkspace._id, userId: viewer._id, role: 'guest' },
  ]);

  console.log('🌱 [Seed] Creating Teams...');
  const teamEngineering = await Team.create({
    name: 'Engineering Squad',
    description: 'Frontend, backend, and full-stack software development',
    workspaceId: mainWorkspace._id,
    leadId: sunil._id,
    members: [sunil._id, surya._id, beula._id, naveen._id, syed._id],
  });

  const teamDesign = await Team.create({
    name: 'Design & UX',
    description: 'UI prototyping, graphics, and user experience design',
    workspaceId: mainWorkspace._id,
    leadId: priya._id,
    members: [priya._id, beula._id, savitha._id],
  });

  const teamQA = await Team.create({
    name: 'Quality & DevOps',
    description: 'Automated testing, bug validation, and cloud deployments',
    workspaceId: mainWorkspace._id,
    leadId: syed._id,
    members: [syed._id, savitha._id, naveen._id],
  });

  const teamGrowth = await Team.create({
    name: 'Product & Marketing',
    description: 'Product roadmap, release growth, and community management',
    workspaceId: mainWorkspace._id,
    leadId: roja._id,
    members: [roja._id, sunil._id, priya._id, viewer._id],
  });

  console.log('🌱 [Seed] Creating Projects...');
  const projWeb = await Project.create({
    name: 'Website Redesign',
    key: 'WEB',
    description: 'Revamp company website with responsive design, modern hero section, and contact forms.',
    workspaceId: mainWorkspace._id,
    leadId: sunil._id,
    priority: 'high',
    status: 'active',
    startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    teams: [teamEngineering._id, teamDesign._id],
    taskCounter: 6,
  });

  const projApp = await Project.create({
    name: 'Mobile App Launch',
    key: 'APP',
    description: 'iOS and Android application build, push notifications, and store release.',
    workspaceId: mainWorkspace._id,
    leadId: sunil._id,
    priority: 'critical',
    status: 'active',
    startDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    teams: [teamEngineering._id, teamQA._id],
    taskCounter: 6,
  });

  const projMkt = await Project.create({
    name: 'Marketing Campaign',
    key: 'MKT',
    description: 'Product launch announcements, social media graphics, and newsletter campaign.',
    workspaceId: mainWorkspace._id,
    leadId: roja._id,
    priority: 'medium',
    status: 'active',
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
    teams: [teamDesign._id, teamGrowth._id],
    taskCounter: 4,
  });

  const projHelp = await Project.create({
    name: 'Customer Support Portal',
    key: 'HELP',
    description: 'Knowledge base, FAQ section, and live chat widget for user support.',
    workspaceId: mainWorkspace._id,
    leadId: sunil._id,
    priority: 'high',
    status: 'active',
    startDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
    teams: [teamEngineering._id, teamQA._id],
    taskCounter: 5,
  });

  const projOps = await Project.create({
    name: 'Cloud Infrastructure & Security',
    key: 'OPS',
    description: 'Kubernetes cluster hardening, SSL auto-renewals, and automated backups.',
    workspaceId: mainWorkspace._id,
    leadId: syed._id,
    priority: 'critical',
    status: 'active',
    startDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 40 * 24 * 60 * 60 * 1000),
    teams: [teamQA._id, teamEngineering._id],
    taskCounter: 4,
  });

  const projDsn = await Project.create({
    name: 'Design System & UI Kit',
    key: 'DSN',
    description: 'Reusable Figma component tokens, color palette, and accessible UI widgets.',
    workspaceId: mainWorkspace._id,
    leadId: priya._id,
    priority: 'medium',
    status: 'active',
    startDate: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000),
    teams: [teamDesign._id],
    taskCounter: 4,
  });

  // Planning Projects
  const projPlanAI = await Project.create({
    name: 'AI Workflow Automation',
    key: 'AIW',
    description: 'Automated backlog triage, pull request auto-labeling, and intelligent task assignments.',
    workspaceId: mainWorkspace._id,
    leadId: roja._id,
    priority: 'high',
    status: 'planning',
    startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    teams: [teamGrowth._id, teamEngineering._id],
    taskCounter: 2,
  });

  const projPlanLoyal = await Project.create({
    name: 'Customer Loyalty Engine',
    key: 'LOYAL',
    description: 'Milestone tracking and customer rewards system for enterprise accounts.',
    workspaceId: mainWorkspace._id,
    leadId: priya._id,
    priority: 'medium',
    status: 'planning',
    startDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 75 * 24 * 60 * 60 * 1000),
    teams: [teamDesign._id, teamGrowth._id],
    taskCounter: 2,
  });

  // Completed Projects
  const projSecDone = await Project.create({
    name: 'Q2 Security Infrastructure Audit',
    key: 'SEC',
    description: 'SOC2 Type II certification audit, external penetration tests, and access review.',
    workspaceId: mainWorkspace._id,
    leadId: syed._id,
    priority: 'critical',
    status: 'completed',
    startDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    teams: [teamQA._id, teamEngineering._id],
    taskCounter: 2,
  });

  const projMigDone = await Project.create({
    name: 'Legacy Database Cloud Migration',
    key: 'MIG',
    description: 'Migrated on-prem MongoDB instances to MongoDB Atlas with 0 downtime and optimized indexes.',
    workspaceId: mainWorkspace._id,
    leadId: sunil._id,
    priority: 'high',
    status: 'completed',
    startDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    teams: [teamEngineering._id],
    taskCounter: 2,
  });

  // On Hold Project
  const projHoldWear = await Project.create({
    name: 'Smart Watch Wearable Prototype',
    key: 'WEAR',
    description: 'Companion wearable smartwatch app for quick voice task logging, on hold pending OS API update.',
    workspaceId: mainWorkspace._id,
    leadId: naveen._id,
    priority: 'low',
    status: 'on_hold',
    startDate: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    teams: [teamEngineering._id, teamDesign._id],
    taskCounter: 2,
  });

  const allProjects = [
    projWeb, projApp, projMkt, projHelp, projOps, projDsn,
    projPlanAI, projPlanLoyal, projSecDone, projMigDone, projHoldWear,
  ];

  // Assign project memberships
  for (const proj of allProjects) {
    for (const user of users) {
      await ProjectMember.create({
        projectId: proj._id,
        userId: user._id,
        role: user._id.equals(proj.leadId) ? 'lead' : 'member',
      });
    }
  }

  console.log('🌱 [Seed] Creating Sprints...');
  const sprintWebActive = await Sprint.create({
    name: 'WEB Sprint 1 (Homepage & Core Pages)',
    projectId: projWeb._id,
    workspaceId: mainWorkspace._id,
    goal: 'Complete homepage hero section, navigation menu, and contact form validation.',
    startDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    status: 'active',
  });

  const sprintWebFuture = await Sprint.create({
    name: 'WEB Sprint 2 (SEO & Launch Prep)',
    projectId: projWeb._id,
    workspaceId: mainWorkspace._id,
    goal: 'Add meta tags, lazy load images, and setup SSL certificates.',
    startDate: new Date(Date.now() + 11 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
    status: 'future',
  });

  const sprintAppActive = await Sprint.create({
    name: 'APP Sprint 1 (Release Candidate 1.0)',
    projectId: projApp._id,
    workspaceId: mainWorkspace._id,
    goal: 'Fix push notification sounds, test user onboarding, and finalize store banners.',
    startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 11 * 24 * 60 * 60 * 1000),
    status: 'active',
  });

  const sprintAppFuture = await Sprint.create({
    name: 'APP Sprint 2 (Biometrics & Analytics)',
    projectId: projApp._id,
    workspaceId: mainWorkspace._id,
    goal: 'Integrate FaceID/Fingerprint authentication and Firebase Analytics.',
    startDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 26 * 24 * 60 * 60 * 1000),
    status: 'future',
  });

  const sprintOpsActive = await Sprint.create({
    name: 'OPS Sprint 1 (Cluster Scaling & CI/CD)',
    projectId: projOps._id,
    workspaceId: mainWorkspace._id,
    goal: 'Deploy Redis caching cluster and configure automated GitHub Actions pipelines.',
    startDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
    status: 'active',
  });

  console.log('🌱 [Seed] Creating Tasks, Subtasks & Comments across all users...');
  const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const rawTasks = [
    // === WEBSITE REDESIGN TASKS ===
    {
      key: 'WEB-101',
      title: 'Design modern homepage hero section and header navigation',
      description: 'Create an engaging hero banner with clear call-to-action buttons and a sticky header menu.',
      taskType: 'feature',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebActive._id,
      assigneeId: priya._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(3),
      startDate: daysAgo(2),
      estimatedHours: 8,
      loggedHours: 4.5,
      labels: ['design', 'ui', 'homepage'],
      order: 0,
      subtasks: [
        { title: 'Create Figma wireframe prototype', isCompleted: true },
        { title: 'Select clean icons and font sizes', isCompleted: true },
        { title: 'Review layout draft with Sunil', isCompleted: false },
      ],
      comments: [
        { authorId: sunil._id, content: 'Priya, keep the hero text compact and highlight the Get Started button.' },
        { authorId: priya._id, content: 'Done! Updated the Figma prototype with high contrast buttons.' },
      ],
    },
    {
      key: 'WEB-102',
      title: 'Fix contact form submit validation on mobile devices',
      description: 'When users submit the contact form on mobile screens, the error message gets cut off.',
      taskType: 'bug',
      status: 'in_progress',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebActive._id,
      assigneeId: beula._id,
      reporterId: savitha._id,
      dueDate: daysFromNow(2),
      startDate: daysAgo(1),
      estimatedHours: 4,
      loggedHours: 2.0,
      labels: ['bug', 'forms', 'mobile'],
      order: 1,
      subtasks: [
        { title: 'Test on iPhone and Android mobile viewport', isCompleted: true },
        { title: 'Add email regex format validation', isCompleted: true },
        { title: 'Display clean toast message on success', isCompleted: false },
      ],
      comments: [
        { authorId: savitha._id, content: 'Happens mostly when submitting with an empty phone number.' },
        { authorId: beula._id, content: 'Working on it, will wrap form fields in a responsive grid.' },
      ],
    },
    {
      key: 'WEB-103',
      title: 'Implement responsive footer with social links and newsletter signup',
      description: 'Add copyright info, social media icons, and a simple email input for newsletter subscribers.',
      taskType: 'feature',
      status: 'review',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebActive._id,
      assigneeId: surya._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(4),
      startDate: daysAgo(3),
      estimatedHours: 6,
      loggedHours: 5.5,
      labels: ['frontend', 'footer'],
      order: 0,
      subtasks: [
        { title: 'Add Twitter, LinkedIn and GitHub icon links', isCompleted: true },
        { title: 'Connect email box to newsletter endpoint', isCompleted: true },
        { title: 'Verify dark mode footer contrast', isCompleted: true },
      ],
      comments: [
        { authorId: surya._id, content: 'Footer is ready for code review.' },
        { authorId: sunil._id, content: 'Looks clean and well aligned.' },
      ],
    },
    {
      key: 'WEB-104',
      title: 'Optimize image assets and add lazy loading for faster page speed',
      description: 'Convert PNG/JPG banners to WebP format and enable native lazy loading on images.',
      taskType: 'improvement',
      status: 'todo',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebFuture._id,
      assigneeId: naveen._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(12),
      estimatedHours: 5,
      loggedHours: 0,
      labels: ['performance', 'images'],
      order: 0,
      subtasks: [
        { title: 'Compress homepage banner graphics', isCompleted: false },
        { title: 'Test performance score on Google Lighthouse', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'WEB-105',
      title: 'Write SEO meta tags and open graph preview images for all pages',
      description: 'Add page title, description, and social share preview tags.',
      taskType: 'task',
      status: 'completed',
      priority: 'low',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebActive._id,
      assigneeId: priya._id,
      reporterId: roja._id,
      dueDate: daysAgo(1),
      startDate: daysAgo(4),
      estimatedHours: 4,
      loggedHours: 3.5,
      labels: ['seo', 'content'],
      order: 0,
      subtasks: [
        { title: 'Generate 1200x630 share banners', isCompleted: true },
        { title: 'Add meta description tags', isCompleted: true },
      ],
      comments: [],
    },
    {
      key: 'WEB-106',
      title: 'Setup SSL certificate and automated domain renewal',
      description: 'Configure HTTPS certificate and enable auto-renew.',
      taskType: 'task',
      status: 'completed',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      sprintId: sprintWebActive._id,
      assigneeId: syed._id,
      reporterId: sunil._id,
      dueDate: daysAgo(2),
      startDate: daysAgo(5),
      estimatedHours: 3,
      loggedHours: 2.5,
      labels: ['devops', 'ssl'],
      order: 1,
      subtasks: [
        { title: 'Generate Let\'s Encrypt SSL certificate', isCompleted: true },
        { title: 'Verify automatic redirect from HTTP to HTTPS', isCompleted: true },
      ],
      comments: [],
    },

    // === MOBILE APP LAUNCH TASKS ===
    {
      key: 'APP-201',
      title: 'Build user onboarding walkthrough and permission prompts',
      description: 'Create a 3-step slide walkthrough introducing features and asking for notification access.',
      taskType: 'feature',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppActive._id,
      assigneeId: beula._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(5),
      startDate: daysAgo(2),
      estimatedHours: 10,
      loggedHours: 6.0,
      labels: ['mobile', 'onboarding', 'ui'],
      order: 0,
      subtasks: [
        { title: 'Design swipe cards with smooth dot indicators', isCompleted: true },
        { title: 'Add Skip button on top right corner', isCompleted: true },
        { title: 'Prompt notification permission on last slide', isCompleted: false },
      ],
      comments: [
        { authorId: beula._id, content: 'Onboarding slides are implemented with smooth swipe transitions.' },
      ],
    },
    {
      key: 'APP-202',
      title: 'Fix push notification sound not playing in background on Android',
      description: 'When the app is in background, notifications arrive silently without sound channel trigger.',
      taskType: 'bug',
      status: 'review',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppActive._id,
      assigneeId: surya._id,
      reporterId: savitha._id,
      dueDate: daysFromNow(1),
      startDate: daysAgo(2),
      estimatedHours: 6,
      loggedHours: 5.0,
      labels: ['bug', 'android', 'notifications'],
      order: 0,
      subtasks: [
        { title: 'Create default NotificationChannel with HIGH importance', isCompleted: true },
        { title: 'Verify sound plays on Android 14 test device', isCompleted: true },
      ],
      comments: [
        { authorId: surya._id, content: 'Fixed by assigning the correct notification channel ID in Android manifest.' },
      ],
    },
    {
      key: 'APP-203',
      title: 'Design app store preview screenshots and promotional banner',
      description: 'Prepare high-resolution 6.7-inch and 5.5-inch screenshot mockups for App Store and Google Play.',
      taskType: 'task',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppActive._id,
      assigneeId: priya._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(4),
      startDate: daysAgo(1),
      estimatedHours: 8,
      loggedHours: 4.0,
      labels: ['design', 'appstore'],
      order: 1,
      subtasks: [
        { title: 'Create device frame mockups in Figma', isCompleted: true },
        { title: 'Add feature headline captions above frames', isCompleted: false },
        { title: 'Export in 2x and 3x retina resolution', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'APP-204',
      title: 'Perform automated load test on user signup API endpoint',
      description: 'Verify login and registration endpoints handle 1,000 requests per minute with < 200ms latency.',
      taskType: 'task',
      status: 'todo',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppFuture._id,
      assigneeId: naveen._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(14),
      estimatedHours: 6,
      loggedHours: 0,
      labels: ['testing', 'backend'],
      order: 0,
      subtasks: [],
      comments: [],
    },
    {
      key: 'APP-205',
      title: 'Prepare App Store and Google Play release metadata checklist',
      description: 'Write release notes, privacy policy URL, and support email details.',
      taskType: 'task',
      status: 'completed',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppActive._id,
      assigneeId: sunil._id,
      reporterId: roja._id,
      dueDate: daysAgo(3),
      startDate: daysAgo(6),
      estimatedHours: 4,
      loggedHours: 3.5,
      labels: ['release', 'documentation'],
      order: 0,
      subtasks: [
        { title: 'Write 1.0 release changelog notes', isCompleted: true },
        { title: 'Verify terms of service and privacy links', isCompleted: true },
      ],
      comments: [],
    },
    {
      key: 'APP-206',
      title: 'Integrate offline SQLite caching for task viewing without internet',
      description: 'Cache recently opened tasks locally so users can browse in offline mode.',
      taskType: 'feature',
      status: 'todo',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      sprintId: sprintAppFuture._id,
      assigneeId: surya._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(18),
      estimatedHours: 12,
      loggedHours: 0,
      labels: ['offline', 'mobile', 'sqlite'],
      order: 1,
      subtasks: [],
      comments: [],
    },

    // === MARKETING CAMPAIGN TASKS ===
    {
      key: 'MKT-301',
      title: 'Draft monthly email newsletter announcement for product launch',
      description: 'Write a friendly 300-word announcement newsletter with screenshots and launch date.',
      taskType: 'task',
      status: 'in_progress',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projMkt._id,
      sprintId: null,
      assigneeId: savitha._id,
      reporterId: roja._id,
      dueDate: daysFromNow(6),
      startDate: daysAgo(1),
      estimatedHours: 6,
      loggedHours: 3.0,
      labels: ['marketing', 'newsletter'],
      order: 0,
      subtasks: [
        { title: 'Draft headline and product highlights', isCompleted: true },
        { title: 'Proofread and check spelling', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'MKT-302',
      title: 'Create social media promotional graphics for LinkedIn and Twitter',
      description: 'Design clean square and landscape announcement banners.',
      taskType: 'feature',
      status: 'todo',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projMkt._id,
      sprintId: null,
      assigneeId: priya._id,
      reporterId: roja._id,
      dueDate: daysFromNow(8),
      estimatedHours: 8,
      loggedHours: 0,
      labels: ['design', 'social-media'],
      order: 1,
      subtasks: [],
      comments: [],
    },
    {
      key: 'MKT-303',
      title: 'Track website referral traffic and conversion rate in Google Analytics',
      description: 'Set up campaign UTM parameters and goal tracking dashboard.',
      taskType: 'task',
      status: 'completed',
      priority: 'low',
      workspaceId: mainWorkspace._id,
      projectId: projMkt._id,
      sprintId: null,
      assigneeId: sunil._id,
      reporterId: roja._id,
      dueDate: daysAgo(2),
      startDate: daysAgo(5),
      estimatedHours: 4,
      loggedHours: 3.5,
      labels: ['analytics'],
      order: 0,
      subtasks: [
        { title: 'Create UTM link generator template', isCompleted: true },
        { title: 'Test conversion goal triggers', isCompleted: true },
      ],
      comments: [],
    },
    {
      key: 'MKT-304',
      title: 'Coordinate executive roadmap presentation and stakeholder review',
      description: 'Summarize Q3 milestones, team velocity metrics, and delivery goals for executive leadership.',
      taskType: 'task',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projMkt._id,
      sprintId: null,
      assigneeId: roja._id,
      reporterId: roja._id,
      dueDate: daysFromNow(4),
      startDate: daysAgo(1),
      estimatedHours: 5,
      loggedHours: 2.5,
      labels: ['executive', 'strategy'],
      order: 0,
      subtasks: [
        { title: 'Assemble progress charts from Reports module', isCompleted: true },
        { title: 'Draft slide deck summary', isCompleted: false },
      ],
      comments: [],
    },

    // === CUSTOMER SUPPORT PORTAL TASKS ===
    {
      key: 'HELP-401',
      title: 'Build searchable FAQ and knowledge base article viewer',
      description: 'Allow users to filter frequent questions by category with quick keyword search.',
      taskType: 'feature',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      sprintId: null,
      assigneeId: naveen._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(7),
      startDate: daysAgo(2),
      estimatedHours: 12,
      loggedHours: 5.5,
      labels: ['frontend', 'faq', 'support'],
      order: 0,
      subtasks: [
        { title: 'Create FAQ categories (Account, Billing, App Usage)', isCompleted: true },
        { title: 'Add instant debounced search filter bar', isCompleted: true },
        { title: 'Add accordion expand/collapse for answers', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'HELP-402',
      title: 'Fix ticket attachment upload button not showing error on large files',
      description: 'When uploading files over 15MB, the spinner keeps rotating instead of showing a file size warning.',
      taskType: 'bug',
      status: 'in_progress',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      sprintId: null,
      assigneeId: savitha._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(3),
      startDate: daysAgo(1),
      estimatedHours: 4,
      loggedHours: 2.0,
      labels: ['bug', 'uploads'],
      order: 1,
      subtasks: [
        { title: 'Add client-side file size check before upload', isCompleted: true },
        { title: 'Display toast alert: Maximum file size is 10MB', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'HELP-403',
      title: 'Integrate live chat widget in bottom right corner of web portal',
      description: 'Add floating chat bubble allowing users to message support agents in real-time.',
      taskType: 'feature',
      status: 'todo',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      sprintId: null,
      assigneeId: beula._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(10),
      estimatedHours: 10,
      loggedHours: 0,
      labels: ['chat', 'support'],
      order: 2,
      subtasks: [],
      comments: [],
    },
    {
      key: 'HELP-404',
      title: 'Add customer satisfaction feedback rating after ticket resolution',
      description: 'Prompt users with 5-star rating and feedback note when a support ticket is resolved.',
      taskType: 'feature',
      status: 'completed',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      sprintId: null,
      assigneeId: surya._id,
      reporterId: sunil._id,
      dueDate: daysAgo(1),
      startDate: daysAgo(4),
      estimatedHours: 6,
      loggedHours: 5.5,
      labels: ['feedback', 'rating'],
      order: 0,
      subtasks: [
        { title: 'Star rating UI component with hover effects', isCompleted: true },
        { title: 'Save rating in database', isCompleted: true },
      ],
      comments: [],
    },

    // === CLOUD INFRASTRUCTURE & SECURITY TASKS ===
    {
      key: 'OPS-501',
      title: 'Automate daily MongoDB backups to encrypted cloud bucket',
      description: 'Set up automated snapshot schedule with 30-day retention and Slack alert notifications.',
      taskType: 'task',
      status: 'in_progress',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projOps._id,
      sprintId: sprintOpsActive._id,
      assigneeId: syed._id,
      reporterId: roja._id,
      dueDate: daysFromNow(3),
      startDate: daysAgo(2),
      estimatedHours: 8,
      loggedHours: 4.5,
      labels: ['devops', 'backup', 'security'],
      order: 0,
      subtasks: [
        { title: 'Write mongodump backup cron script', isCompleted: true },
        { title: 'Configure KMS encryption keys', isCompleted: true },
        { title: 'Test restore drill on staging database', isCompleted: false },
      ],
      comments: [
        { authorId: roja._id, content: 'Syed, ensure backup validation test is documented.' },
        { authorId: syed._id, content: 'Confirmed. Automated checksum verification is enabled.' },
      ],
    },
    {
      key: 'OPS-502',
      title: 'Fix Docker container restart loop during memory spikes',
      description: 'Node.js memory limit caused OOM crash when processing bulk analytics reports.',
      taskType: 'bug',
      status: 'review',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projOps._id,
      sprintId: sprintOpsActive._id,
      assigneeId: syed._id,
      reporterId: naveen._id,
      dueDate: daysFromNow(1),
      startDate: daysAgo(2),
      estimatedHours: 5,
      loggedHours: 4.0,
      labels: ['bug', 'docker', 'memory'],
      order: 0,
      subtasks: [
        { title: 'Increase container RAM threshold to 2GB', isCompleted: true },
        { title: 'Stream large JSON exports via chunked pipe', isCompleted: true },
      ],
      comments: [],
    },
    {
      key: 'OPS-503',
      title: 'Configure Prometheus and Grafana cluster health dashboards',
      description: 'Monitor CPU utilization, active WebSocket connections, and API response percentiles.',
      taskType: 'feature',
      status: 'todo',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projOps._id,
      sprintId: sprintOpsActive._id,
      assigneeId: naveen._id,
      reporterId: syed._id,
      dueDate: daysFromNow(9),
      estimatedHours: 8,
      loggedHours: 0,
      labels: ['monitoring', 'grafana'],
      order: 1,
      subtasks: [],
      comments: [],
    },

    // === DESIGN SYSTEM 2.0 TASKS ===
    {
      key: 'DSN-601',
      title: 'Establish accessible high-contrast color tokens and dark theme standards',
      description: 'Audit all UI components against WCAG AA 4.5:1 color contrast standards in light and dark modes.',
      taskType: 'feature',
      status: 'in_progress',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projDsn._id,
      sprintId: null,
      assigneeId: priya._id,
      reporterId: roja._id,
      dueDate: daysFromNow(5),
      startDate: daysAgo(3),
      estimatedHours: 10,
      loggedHours: 6.0,
      labels: ['design-system', 'accessibility'],
      order: 0,
      subtasks: [
        { title: 'Define slate/surface neutral ramp', isCompleted: true },
        { title: 'Test button focus rings in dark mode', isCompleted: true },
        { title: 'Document design tokens in Figma library', isCompleted: false },
      ],
      comments: [],
    },
    {
      key: 'DSN-602',
      title: 'Fix tooltip clipping when sidebar is collapsed in compact viewport',
      description: 'Ensure tooltip overlays have higher z-index and stay fully visible over main panel content.',
      taskType: 'bug',
      status: 'completed',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projDsn._id,
      sprintId: null,
      assigneeId: beula._id,
      reporterId: priya._id,
      dueDate: daysAgo(1),
      startDate: daysAgo(3),
      estimatedHours: 3,
      loggedHours: 2.5,
      labels: ['bug', 'ui', 'tooltip'],
      order: 0,
      subtasks: [
        { title: 'Fix fixed portal positioning', isCompleted: true },
        { title: 'Add collision detection boundary', isCompleted: true },
      ],
      comments: [],
    },
    {
      key: 'DSN-603',
      title: 'Create interactive icon and badge library documentation',
      description: 'Catalog Lucide icon set and provide quick copy-paste code snippets for engineering team.',
      taskType: 'task',
      status: 'todo',
      priority: 'low',
      workspaceId: mainWorkspace._id,
      projectId: projDsn._id,
      sprintId: null,
      assigneeId: savitha._id,
      reporterId: priya._id,
      dueDate: daysFromNow(12),
      estimatedHours: 4,
      loggedHours: 0,
      labels: ['documentation', 'icons'],
      order: 1,
      subtasks: [],
      comments: [],
    },

    // === PLANNING: AI WORKFLOW AUTOMATION ===
    {
      key: 'AIW-101',
      title: 'Benchmark OpenAI & Anthropic latency for automated code review bots',
      description: 'Run benchmark evaluation scripts measuring time-to-first-token and response accuracy for git diff parsing.',
      taskType: 'improvement',
      status: 'todo',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projPlanAI._id,
      sprintId: null,
      assigneeId: roja._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(10),
      startDate: daysFromNow(1),
      estimatedHours: 8,
      loggedHours: 0,
      labels: ['ai', 'benchmarks', 'automation'],
      order: 0,
      subtasks: [
        { title: 'Compare GPT-4o and Claude 3.5 Sonnet latency on large diffs', isCompleted: false },
        { title: 'Evaluate cost per pull request review', isCompleted: false },
      ],
      comments: [
        { authorId: sunil._id, content: 'Ensure rate limits and retry exponential backoffs are accounted for.' },
      ],
    },
    {
      key: 'AIW-102',
      title: 'Design PR auto-labeling and assignee routing schema',
      description: 'Define YAML rule engine for automatic component and label tagging based on modified directory paths.',
      taskType: 'feature',
      status: 'todo',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projPlanAI._id,
      sprintId: null,
      assigneeId: surya._id,
      reporterId: roja._id,
      dueDate: daysFromNow(14),
      estimatedHours: 6,
      loggedHours: 0,
      labels: ['ai', 'github-actions'],
      order: 1,
      subtasks: [],
      comments: [],
    },

    // === PLANNING: CUSTOMER LOYALTY ENGINE ===
    {
      key: 'LOYAL-101',
      title: 'Design milestone achievement badge tiers and reward points schema',
      description: 'Create tier hierarchy (Bronze, Silver, Gold, Platinum) with accompanying visual badge illustrations.',
      taskType: 'feature',
      status: 'todo',
      priority: 'medium',
      workspaceId: mainWorkspace._id,
      projectId: projPlanLoyal._id,
      sprintId: null,
      assigneeId: priya._id,
      reporterId: roja._id,
      dueDate: daysFromNow(18),
      estimatedHours: 12,
      loggedHours: 0,
      labels: ['rewards', 'loyalty', 'ui'],
      order: 0,
      subtasks: [
        { title: 'Figma mockups for badge unlock modals', isCompleted: false },
        { title: 'Define point multiplier per tier', isCompleted: false },
      ],
      comments: [],
    },

    // === COMPLETED: Q2 SECURITY AUDIT ===
    {
      key: 'SEC-101',
      title: 'Conduct third-party penetration test on authentication endpoints',
      description: 'Full white-box and black-box penetration test against JWT refresh, OAuth callbacks, and session invalidation.',
      taskType: 'task',
      status: 'completed',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projSecDone._id,
      sprintId: null,
      assigneeId: syed._id,
      reporterId: roja._id,
      dueDate: daysAgo(10),
      startDate: daysAgo(25),
      estimatedHours: 20,
      loggedHours: 18.5,
      labels: ['security', 'audit', 'pentest'],
      order: 0,
      subtasks: [
        { title: 'Test brute-force rate limiter', isCompleted: true },
        { title: 'Verify token rotation on logout', isCompleted: true },
        { title: 'Generate SOC2 compliance report', isCompleted: true },
      ],
      comments: [
        { authorId: roja._id, content: 'Excellent work. Zero critical vulnerabilities found during external audit.' },
      ],
    },
    {
      key: 'SEC-102',
      title: 'Enforce multi-factor authentication (MFA) for workspace administrators',
      description: 'Require TOTP authenticator setup for all accounts with workspace_admin and super_admin privileges.',
      taskType: 'feature',
      status: 'completed',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projSecDone._id,
      sprintId: null,
      assigneeId: naveen._id,
      reporterId: syed._id,
      dueDate: daysAgo(15),
      startDate: daysAgo(30),
      estimatedHours: 14,
      loggedHours: 13.0,
      labels: ['security', 'mfa', 'auth'],
      order: 1,
      subtasks: [
        { title: 'Integrate QR code generator for TOTP apps', isCompleted: true },
        { title: 'Implement emergency backup recovery codes', isCompleted: true },
      ],
      comments: [],
    },

    // === COMPLETED: LEGACY DATABASE CLOUD MIGRATION ===
    {
      key: 'MIG-101',
      title: 'Provision MongoDB Atlas cluster and setup continuous live replication',
      description: 'Configured cluster across 3 availability zones with automated continuous snapshots and zero downtime cutover.',
      taskType: 'improvement',
      status: 'completed',
      priority: 'critical',
      workspaceId: mainWorkspace._id,
      projectId: projMigDone._id,
      sprintId: null,
      assigneeId: sunil._id,
      reporterId: syed._id,
      dueDate: daysAgo(20),
      startDate: daysAgo(40),
      estimatedHours: 24,
      loggedHours: 22.0,
      labels: ['database', 'migration', 'mongodb'],
      order: 0,
      subtasks: [
        { title: 'Setup Atlas VPC peering and firewall rules', isCompleted: true },
        { title: 'Sync legacy collections with Mongomirror', isCompleted: true },
        { title: 'Run DNS cutover with zero downtime', isCompleted: true },
      ],
      comments: [
        { authorId: syed._id, content: 'Cutover succeeded cleanly. Query latency dropped by 38%.' },
      ],
    },
    {
      key: 'MIG-102',
      title: 'Optimize compound indexes on tasks and time_entries collections',
      description: 'Analyzed slow query logs and created optimal compound indexes for workspaceId, status, and createdAt.',
      taskType: 'improvement',
      status: 'completed',
      priority: 'high',
      workspaceId: mainWorkspace._id,
      projectId: projMigDone._id,
      sprintId: null,
      assigneeId: beula._id,
      reporterId: sunil._id,
      dueDate: daysAgo(12),
      startDate: daysAgo(20),
      estimatedHours: 10,
      loggedHours: 9.5,
      labels: ['performance', 'indexes', 'database'],
      order: 1,
      subtasks: [
        { title: 'Review explain plan on table queries', isCompleted: true },
        { title: 'Drop unused single-field indexes', isCompleted: true },
      ],
      comments: [],
    },

    // === ON HOLD: SMART WATCH WEARABLE PROTOTYPE ===
    {
      key: 'WEAR-101',
      title: 'Evaluate watchOS Bluetooth background sync limitations',
      description: 'Tested background sync cadence on Apple Watch series 9. On hold pending Apple WWDC background API update.',
      taskType: 'task',
      status: 'in_progress',
      priority: 'low',
      workspaceId: mainWorkspace._id,
      projectId: projHoldWear._id,
      sprintId: null,
      assigneeId: naveen._id,
      reporterId: sunil._id,
      dueDate: daysFromNow(45),
      startDate: daysAgo(15),
      estimatedHours: 16,
      loggedHours: 6.0,
      labels: ['wearable', 'watchos', 'prototype'],
      order: 0,
      subtasks: [
        { title: 'Build standalone watchOS companion app shell', isCompleted: true },
        { title: 'Test battery drain during active socket sync', isCompleted: false },
      ],
      comments: [
        { authorId: naveen._id, content: 'Putting on hold until the next OS release clarifies background execution limits.' },
      ],
    },
    {
      key: 'WEAR-102',
      title: 'Design compact complications for quick 1-tap task completion',
      description: 'Circular and rectangular complications showing current active task and 1-tap finish action.',
      taskType: 'feature',
      status: 'todo',
      priority: 'low',
      workspaceId: mainWorkspace._id,
      projectId: projHoldWear._id,
      sprintId: null,
      assigneeId: priya._id,
      reporterId: naveen._id,
      dueDate: daysFromNow(60),
      estimatedHours: 8,
      loggedHours: 0,
      labels: ['design', 'watchos', 'complications'],
      order: 1,
      subtasks: [],
      comments: [],
    },
  ];

  const createdTasks = [];
  for (const raw of rawTasks) {
    const { subtasks, comments, ...taskData } = raw;
    const task = await Task.create(taskData);
    createdTasks.push(task);

    // Create subtasks
    if (subtasks && subtasks.length > 0) {
      for (let i = 0; i < subtasks.length; i++) {
        await Subtask.create({
          taskId: task._id,
          title: subtasks[i].title,
          isCompleted: subtasks[i].isCompleted,
          completedAt: subtasks[i].isCompleted ? daysAgo(1) : null,
          completedBy: subtasks[i].isCompleted ? task.assigneeId || roja._id : null,
          order: i,
        });
      }
    }

    // Create comments
    if (comments && comments.length > 0) {
      for (const c of comments) {
        await Comment.create({
          taskId: task._id,
          authorId: c.authorId,
          content: c.content,
        });
      }
    }

    // Log Activity
    await Activity.create({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      userId: task.reporterId,
      action: 'created_task',
      entityType: 'task',
      entityTitle: task.title,
      details: { key: task.key, status: task.status, priority: task.priority },
      createdAt: task.startDate || daysAgo(3),
    });

    if (task.status === 'completed') {
      await Activity.create({
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        userId: task.assigneeId || roja._id,
        action: 'changed_status',
        entityType: 'task',
        entityTitle: task.title,
        details: { from: 'in_progress', to: 'completed', key: task.key },
        createdAt: daysAgo(1),
      });
    }

    // Create Time Entries for in-progress / completed tasks
    if (task.loggedHours > 0) {
      await TimeEntry.create({
        taskId: task._id,
        projectId: task.projectId,
        workspaceId: task.workspaceId,
        userId: task.assigneeId || roja._id,
        description: `Worked on ${task.title}`,
        startTime: daysAgo(1),
        endTime: daysAgo(1),
        duration: Math.round(task.loggedHours * 3600),
        isRunning: false,
      });
    }
  }

  // Add additional time logs across all users for rich time tracking charts
  console.log('🌱 [Seed] Creating additional Timesheet logs for team members...');
  const additionalTimeLogs = [
    { user: roja, taskIndex: 0, hrs: 3.5, daysBack: 0 },
    { user: roja, taskIndex: 12, hrs: 2.0, daysBack: 1 },
    { user: sunil, taskIndex: 0, hrs: 4.0, daysBack: 0 },
    { user: sunil, taskIndex: 4, hrs: 3.0, daysBack: 2 },
    { user: surya, taskIndex: 2, hrs: 5.0, daysBack: 0 },
    { user: surya, taskIndex: 7, hrs: 4.5, daysBack: 1 },
    { user: beula, taskIndex: 1, hrs: 4.0, daysBack: 0 },
    { user: beula, taskIndex: 14, hrs: 3.5, daysBack: 2 },
    { user: priya, taskIndex: 0, hrs: 6.0, daysBack: 0 },
    { user: priya, taskIndex: 13, hrs: 4.5, daysBack: 1 },
    { user: savitha, taskIndex: 8, hrs: 5.0, daysBack: 0 },
    { user: savitha, taskIndex: 6, hrs: 3.0, daysBack: 1 },
    { user: naveen, taskIndex: 9, hrs: 5.5, daysBack: 0 },
    { user: naveen, taskIndex: 3, hrs: 3.5, daysBack: 2 },
    { user: syed, taskIndex: 11, hrs: 6.0, daysBack: 0 },
    { user: syed, taskIndex: 12, hrs: 4.0, daysBack: 1 },
  ];

  for (const log of additionalTimeLogs) {
    const targetTask = createdTasks[log.taskIndex % createdTasks.length];
    await TimeEntry.create({
      taskId: targetTask._id,
      projectId: targetTask.projectId,
      workspaceId: mainWorkspace._id,
      userId: log.user._id,
      description: `Collaborated on ${targetTask.title}`,
      startTime: daysAgo(log.daysBack),
      endTime: daysAgo(log.daysBack),
      duration: Math.round(log.hrs * 3600),
      isRunning: false,
    });
  }

  console.log('🌱 [Seed] Creating Notifications for all users...');
  const sampleNotifications = [
    {
      recipientId: roja._id,
      senderId: sunil._id,
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      type: 'sprint_started',
      title: 'Sprint Started',
      message: 'Sunil started WEB Sprint 1 (Homepage & Core Pages)',
      link: `/projects/${projWeb._id}`,
      isRead: true,
      readAt: daysAgo(1),
    },
    {
      recipientId: roja._id,
      senderId: syed._id,
      workspaceId: mainWorkspace._id,
      projectId: projOps._id,
      type: 'task_assigned',
      title: 'Review Requested',
      message: 'Syed requested review on [OPS-501] Automate daily MongoDB backups',
      link: `/projects/${projOps._id}`,
      isRead: false,
    },
    {
      recipientId: sunil._id,
      senderId: roja._id,
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      type: 'task_assigned',
      title: 'Release Milestone',
      message: 'Roja assigned you [APP-205] Release metadata checklist',
      link: `/projects/${projApp._id}`,
      isRead: true,
      readAt: daysAgo(2),
    },
    {
      recipientId: surya._id,
      senderId: savitha._id,
      workspaceId: mainWorkspace._id,
      projectId: projApp._id,
      type: 'mentioned',
      title: 'Bug Verification',
      message: 'Savitha verified fix on [APP-202] Push notification sound on Android',
      link: `/projects/${projApp._id}`,
      isRead: false,
    },
    {
      recipientId: beula._id,
      senderId: sunil._id,
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      type: 'task_assigned',
      title: 'Task Assigned',
      message: 'Sunil assigned you task [WEB-102] Fix contact form submit validation on mobile devices',
      link: `/projects/${projWeb._id}`,
      isRead: false,
    },
    {
      recipientId: priya._id,
      senderId: sunil._id,
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      type: 'mentioned',
      title: 'You were mentioned',
      message: 'Sunil mentioned you in [WEB-101] Design modern homepage hero section',
      link: `/projects/${projWeb._id}`,
      isRead: false,
    },
    {
      recipientId: savitha._id,
      senderId: sunil._id,
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      type: 'task_assigned',
      title: 'QA Task Assigned',
      message: 'Sunil assigned you [HELP-402] Ticket attachment upload button validation',
      link: `/projects/${projHelp._id}`,
      isRead: false,
    },
    {
      recipientId: naveen._id,
      senderId: sunil._id,
      workspaceId: mainWorkspace._id,
      projectId: projHelp._id,
      type: 'task_assigned',
      title: 'Backend Task Assigned',
      message: 'Sunil assigned you [HELP-401] Build searchable FAQ article viewer',
      link: `/projects/${projHelp._id}`,
      isRead: false,
    },
    {
      recipientId: syed._id,
      senderId: roja._id,
      workspaceId: mainWorkspace._id,
      projectId: projOps._id,
      type: 'task_assigned',
      title: 'Critical Task Assigned',
      message: 'Roja assigned you [OPS-501] Automate daily MongoDB backups to encrypted cloud bucket',
      link: `/projects/${projOps._id}`,
      isRead: false,
    },
    {
      recipientId: viewer._id,
      senderId: roja._id,
      workspaceId: mainWorkspace._id,
      projectId: projWeb._id,
      type: 'sprint_started',
      title: 'Welcome to Task Manager',
      message: 'You have read-only access to browse projects, sprints, tasks, and reports.',
      link: `/projects/${projWeb._id}`,
      isRead: false,
    },
  ];

  await Notification.create(sampleNotifications);

  console.log('✅ [Seed] Database seeding completed successfully with all 9 team accounts, projects, sprints, tasks, timesheets, and notifications!');
};

const seedDatabaseIfEmpty = async () => {
  const count = await User.countDocuments();

  if (count === 0) {
    console.log('⚡ [Seed] Database is empty. Running seedData automatically...');
    await seedData();
  } else {
    console.log(`ℹ️ [Seed] Database contains ${count} users. Ready.`);
  }
};

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  (async () => {
    await connectDB();
    await seedData();
    await disconnectDB();
    process.exit(0);
  })();
}

module.exports = { seedData, seedDatabaseIfEmpty };
