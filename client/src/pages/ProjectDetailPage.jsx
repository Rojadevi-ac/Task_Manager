import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Tabs } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Avatar, AvatarGroup } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { KanbanBoard } from '../features/board/KanbanBoard';
import { TaskTableView } from '../features/tasks/TaskTableView';
import { SprintView } from '../features/sprints/SprintView';
import { CalendarView } from '../features/calendar/CalendarView';
import { useAuthStore } from '../store/authStore';
import { useToast } from '../components/ui/Toast';
import {
  LayoutDashboard,
  Kanban,
  ListTodo,
  Zap,
  Calendar,
  Bug,
  Users,
  BarChart3,
  Activity,
  Plus,
  ArrowLeft,
  Settings,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

export const ProjectDetailPage = () => {
  const { projectId } = useParams();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  const [activeTab, setActiveTab] = useState('board');
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [memberRole, setMemberRole] = useState('member');

  const { data: projectData, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}`);
      return res.data.data;
    },
    enabled: !!projectId,
  });

  const { data: workspaceMembers = [] } = useQuery({
    queryKey: ['workspace-members'],
    queryFn: async () => {
      const res = await api.get('/workspaces/members');
      return res.data.data;
    },
  });

  const { data: projectActivities = [] } = useQuery({
    queryKey: ['activities', projectId],
    queryFn: async () => {
      const res = await api.get(`/activities?projectId=${projectId}&limit=30`);
      return res.data.data;
    },
    enabled: activeTab === 'activity',
  });

  const addMemberMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post(`/projects/${projectId}/members`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      toast.success('Member added to project');
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      setIsAddMemberModalOpen(false);
      setSelectedUserId('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to add member');
    },
  });

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    addMemberMutation.mutate({ userId: selectedUserId, role: memberRole });
  };

  if (isLoading || !projectData) {
    return <div className="py-12 text-center text-xs text-surface-400">Loading project deliverables...</div>;
  }

  const project = projectData;
  const stats = project.stats || {};
  const members = project.members || [];

  const tabs = [
    { id: 'board', label: 'Kanban Board', icon: <Kanban className="w-3.5 h-3.5" /> },
    { id: 'tasks', label: 'All Tasks', count: stats.totalTasks, icon: <ListTodo className="w-3.5 h-3.5" /> },
    { id: 'sprints', label: 'Sprints', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'bugs', label: 'Bug Tracker', count: stats.bugCount, icon: <Bug className="w-3.5 h-3.5" /> },
    { id: 'team', label: 'Team', count: members.length, icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'activity', label: 'Audit Activity', icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  const priorityBadges = {
    critical: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'default',
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Project Top Overview Header */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => navigate('/projects')}
              className="p-1 rounded hover:bg-surface-100 dark:hover:bg-surface-800 text-surface-400 hover:text-surface-600 transition-colors"
              title="Back to Projects"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 border border-surface-200 dark:border-surface-700">
              {project.key}
            </span>

            <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 truncate">
              {project.name}
            </h1>

            <Badge variant={priorityBadges[project.priority] || 'default'} size="xs">
              {project.priority}
            </Badge>

            <span className="text-xxs uppercase font-semibold text-surface-500 bg-surface-100 dark:bg-surface-800 px-2 py-0.5 rounded">
              {project.status.replace('_', ' ')}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Team Avatars */}
            <div className="flex items-center gap-1.5">
              <AvatarGroup users={members.map((m) => m.userId)} size="xs" max={4} />
              {!isViewer && (
                <button
                  onClick={() => setIsAddMemberModalOpen(true)}
                  className="p-1 rounded-full border border-dashed border-surface-300 dark:border-surface-700 text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer"
                  title="Add member to project"
                >
                  <Plus className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Progress Gauge */}
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-surface-200 dark:border-surface-800">
              <div className="text-right">
                <div className="text-[10px] text-surface-400">Completion</div>
                <div className="text-xs font-mono font-bold text-brand-600 dark:text-brand-400">
                  {stats.progress || 0}%
                </div>
              </div>
            </div>
          </div>
        </div>

        {project.description && (
          <p className="text-xs text-surface-500 dark:text-surface-400 max-w-3xl">
            {project.description}
          </p>
        )}
      </div>

      {/* Tabs Navigation */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={(id) => setActiveTab(id)} />

      {/* Tab Content Views */}
      <div className="pt-1">
        {activeTab === 'board' && <KanbanBoard projectId={projectId} />}
        {activeTab === 'tasks' && <TaskTableView projectId={projectId} />}
        {activeTab === 'sprints' && <SprintView projectId={projectId} />}
        {activeTab === 'calendar' && <CalendarView projectId={projectId} />}
        {activeTab === 'bugs' && <TaskTableView projectId={projectId} />}

        {/* Team Members Tab */}
        {activeTab === 'team' && (
          <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
                  Project Members & Roles
                </h3>
                <p className="text-xs text-surface-500">Collaborators assigned to deliverables in this project</p>
              </div>

              <Button
                size="xs"
                leftIcon={<Plus className="w-3 h-3" />}
                onClick={() => setIsAddMemberModalOpen(true)}
              >
                Add Member
              </Button>
            </div>

            <div className="divide-y divide-surface-100 dark:divide-surface-800">
              {members.map((member) => (
                <div key={member._id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={member.userId?.avatar} name={member.userId?.name} size="sm" />
                    <div>
                      <div className="font-semibold text-surface-900 dark:text-surface-100">
                        {member.userId?.name}
                      </div>
                      <div className="text-xxs text-surface-400">{member.userId?.email} • {member.userId?.title}</div>
                    </div>
                  </div>

                  <span className="font-mono text-xxs px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 capitalize">
                    {member.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Audit Activity Stream Tab */}
        {activeTab === 'activity' && (
          <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Project Audit Trail
            </h3>

            <div className="divide-y divide-surface-100 dark:divide-surface-800">
              {projectActivities.map((act) => (
                <div key={act._id} className="py-2.5 flex items-start gap-2.5 text-xs">
                  <Avatar src={act.userId?.avatar} name={act.userId?.name} size="xs" />
                  <div className="flex-1 min-w-0">
                    <div>
                      <span className="font-semibold text-surface-900 dark:text-surface-100">
                        {act.userId?.name}
                      </span>{' '}
                      <span className="text-surface-500">{act.action.replace('_', ' ')}</span>{' '}
                      <span className="font-medium text-brand-600 dark:text-brand-400">
                        {act.entityTitle}
                      </span>
                    </div>
                    <div className="text-[10px] text-surface-400 mt-0.5">
                      {formatDistanceToNow(new Date(act.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Project Member Modal */}
      <Modal
        isOpen={isAddMemberModalOpen}
        onClose={() => setIsAddMemberModalOpen(false)}
        title="Add Project Member"
        description="Grant workspace members access to this project"
        size="sm"
      >
        <form onSubmit={handleAddMember} className="space-y-3.5">
          <Select
            label="Select Member"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            required
          >
            <option value="">Choose a team member...</option>
            {workspaceMembers.map((m) => {
              const uId = m.userId?._id || m.userId || m._id;
              const uName = m.userId?.name || m.name || 'User';
              const uEmail = m.userId?.email || m.email || '';
              return (
                <option key={uId} value={uId}>
                  {uName} {uEmail ? `(${uEmail})` : ''}
                </option>
              );
            })}
          </Select>

          <Select
            label="Project Role"
            value={memberRole}
            onChange={(e) => setMemberRole(e.target.value)}
          >
            <option value="member">Member</option>
            <option value="manager">Manager</option>
            <option value="lead">Lead</option>
            <option value="viewer">Viewer</option>
          </Select>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsAddMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={addMemberMutation.isPending} disabled={!selectedUserId}>
              Add to Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
