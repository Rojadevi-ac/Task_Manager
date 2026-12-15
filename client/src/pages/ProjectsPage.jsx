import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Avatar, AvatarGroup } from '../components/ui/Avatar';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import {
  Plus,
  Search,
  FolderKanban,
  CheckCircle2,
  Clock,
  Calendar,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { format } from 'date-fns';

export const ProjectsPage = () => {
  const { activeWorkspace, user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form state
  const [projectName, setProjectName] = useState('');
  const [projectKey, setProjectKey] = useState('');
  const [description, setDescription] = useState('');
  const [leadId, setLeadId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', activeWorkspace?._id, statusFilter, search],
    queryFn: async () => {
      const res = await api.get(`/projects?status=${statusFilter}&search=${encodeURIComponent(search)}`);
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members'],
    queryFn: async () => {
      const res = await api.get('/workspaces/members');
      return res.data.data;
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/projects', payload);
      return res.data.data;
    },
    onSuccess: (newProj) => {
      toast.success(`Project ${newProj.name} created!`);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsCreateModalOpen(false);
      setProjectName('');
      setProjectKey('');
      setDescription('');
      navigate(`/projects/${newProj._id}`);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create project');
    },
  });

  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!projectName.trim() || !projectKey.trim()) return;

    createProjectMutation.mutate({
      name: projectName,
      key: projectKey.toUpperCase().trim(),
      description,
      leadId: leadId || user?._id,
      priority,
      startDate: startDate || new Date(),
      endDate: endDate || null,
    });
  };

  const priorityBadges = {
    low: 'default',
    medium: 'primary',
    high: 'warning',
    critical: 'danger',
  };

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-surface-200 dark:border-surface-800">
        <div>
          <h1 className="text-base font-bold text-surface-900 dark:text-surface-100">
            Projects Hub
          </h1>
          <p className="text-xs text-surface-500 dark:text-surface-400">
            Track roadmaps, sprint performance, and cross-functional deliverables
          </p>
        </div>

        {!isViewer && (
          <Button
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              setLeadId(user?._id || '');
              setIsCreateModalOpen(true);
            }}
          >
            New Project
          </Button>
        )}
      </div>

      {/* Filter & Search Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 bg-surface-100 dark:bg-surface-900 p-0.5 rounded-md border border-surface-200 dark:border-surface-800">
          {['all', 'active', 'planning', 'completed', 'on_hold'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-2.5 py-1 text-xs rounded font-medium capitalize transition-colors ${
                statusFilter === status
                  ? 'bg-white dark:bg-surface-800 text-surface-900 dark:text-surface-100 shadow-xs'
                  : 'text-surface-500 hover:text-surface-800 dark:hover:text-surface-200'
              }`}
            >
              {status.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="w-full sm:w-64">
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
        </div>
      </div>

      {/* Projects Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="p-4 border border-surface-200 dark:border-surface-800 rounded-lg bg-white dark:bg-surface-900 space-y-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-surface-200 dark:border-surface-800 rounded-lg">
          <FolderKanban className="w-8 h-8 text-surface-400 mx-auto mb-2" />
          <h3 className="text-sm font-semibold text-surface-900 dark:text-surface-100">No projects found</h3>
          <p className="text-xs text-surface-500 mt-1">Create your first project to start organizing team deliverables.</p>
          <div className="mt-4">
            <Button size="sm" onClick={() => setIsCreateModalOpen(true)}>Create Project</Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => (
            <div
              key={proj._id}
              onClick={() => navigate(`/projects/${proj._id}`)}
              className="p-4 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg shadow-xs hover:border-brand-500/80 dark:hover:border-brand-500 transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xxs font-bold px-1.5 py-0.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 border border-surface-200 dark:border-surface-700">
                      {proj.key}
                    </span>
                    <Badge variant={priorityBadges[proj.priority] || 'default'} size="xs">
                      {proj.priority}
                    </Badge>
                  </div>
                  <span className="text-[10px] uppercase font-semibold text-surface-400">
                    {proj.status.replace('_', ' ')}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-surface-900 dark:text-surface-100 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                  {proj.name}
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400 mt-1 line-clamp-2 min-h-[32px]">
                  {proj.description || 'No description provided.'}
                </p>
              </div>

              <div className="pt-4 mt-3 border-t border-surface-100 dark:border-surface-800/80 space-y-2">
                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xxs">
                    <span className="text-surface-500">Progress</span>
                    <span className="font-mono font-semibold text-surface-900 dark:text-surface-100">
                      {proj.stats?.completedTasks || 0}/{proj.stats?.totalTasks || 0} tasks ({proj.stats?.progress || 0}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-100 dark:bg-surface-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-500 rounded-full transition-all duration-300"
                      style={{ width: `${proj.stats?.progress || 0}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xxs text-surface-400 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Avatar src={proj.leadId?.avatar} name={proj.leadId?.name} size="xs" />
                    <span className="truncate">{proj.leadId?.name}</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-surface-400 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Project"
        description="Set up a project key, lead, and team alignment."
        size="md"
      >
        <form onSubmit={handleCreateProject} className="space-y-3.5">
          <Input
            label="Project Name"
            required
            placeholder="e.g. Enterprise Security Compliance"
            value={projectName}
            onChange={(e) => {
              setProjectName(e.target.value);
              if (!projectKey) {
                // Auto generate key candidate
                const candidate = e.target.value
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 5);
                setProjectKey(candidate);
              }
            }}
            autoFocus
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Project Key (Prefix for tasks)"
              required
              placeholder="e.g. SOC, BILL, INFRA"
              value={projectKey}
              onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
            />

            <Select
              label="Project Lead"
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
            >
              {members.map((m) => {
                const uId = m.userId?._id || m.userId || m._id;
                const uName = m.userId?.name || m.name || 'User';
                return (
                  <option key={uId} value={uId}>
                    {uName}
                  </option>
                );
              })}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-surface-700 dark:text-surface-300 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are the goals and core architecture of this project?"
              className="w-full p-2.5 text-xs bg-white dark:bg-surface-900 border border-surface-300 dark:border-surface-700 rounded-md focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </Select>

            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />

            <Input
              label="Target End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={createProjectMutation.isPending}
              disabled={!projectName.trim() || !projectKey.trim()}
            >
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
