import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useOnlineStore } from '../store/onlineStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Avatar, AvatarGroup } from '../components/ui/Avatar';
import { useToast } from '../components/ui/Toast';
import {
  Users,
  Plus,
  Trash2,
  ArrowRight,
  Circle,
  MessageSquare,
  Mail,
  Send,
  Shield,
} from 'lucide-react';
import { cn } from '../utils/cn';

export const TeamManagementPage = () => {
  const { activeWorkspace, user } = useAuthStore();
  const { isUserOnline } = useOnlineStore();
  const queryClient = useQueryClient();
  const toast = useToast();

  const isViewer = user?.role === 'viewer' || user?.email?.toLowerCase().startsWith('viewer@');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamLeadId, setTeamLeadId] = useState('');

  // Quick Direct Notification / Message Modal
  const [selectedMemberForMsg, setSelectedMemberForMsg] = useState(null);
  const [msgTitle, setMsgTitle] = useState('');
  const [msgContent, setMsgContent] = useState('');

  const { data: teams = [], isLoading } = useQuery({
    queryKey: ['teams', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get('/teams');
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

  const createTeamMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/teams', payload);
      return res.data.data;
    },
    onSuccess: (newTeam) => {
      toast.success(`Team '${newTeam.name}' created`);
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      setIsCreateModalOpen(false);
      setTeamName('');
      setTeamDesc('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create team');
    },
  });

  const deleteTeamMutation = useMutation({
    mutationFn: async (id) => {
      await api.delete(`/teams/${id}`);
    },
    onSuccess: () => {
      toast.success('Team deleted');
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
  });

  // Send Direct Notification / Message to member
  const sendMessageMutation = useMutation({
    mutationFn: async ({ recipientId, title, message }) => {
      if (isViewer) throw new Error('Read-only mode: Viewers cannot send messages.');
      const res = await api.post('/notifications/direct', {
        recipientId,
        title,
        message,
      });
      return res.data;
    },
    onSuccess: (data, variables) => {
      toast.success(`Message sent! Real-time notification delivered to ${selectedMemberForMsg?.name || 'team member'}.`);
      setSelectedMemberForMsg(null);
      setMsgTitle('');
      setMsgContent('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || err.message || 'Failed to deliver message');
    },
  });

  const handleCreateTeam = (e) => {
    e.preventDefault();
    if (!teamName.trim() || isViewer) return;
    createTeamMutation.mutate({
      name: teamName,
      description: teamDesc,
      leadId: teamLeadId || undefined,
    });
  };

  const handleSendDirectMessage = async (e) => {
    e.preventDefault();
    if (!msgContent.trim() || !selectedMemberForMsg || isViewer) return;

    sendMessageMutation.mutate({
      recipientId: selectedMemberForMsg._id,
      title: msgTitle || `Note from ${user?.name}`,
      message: msgContent,
    });
  };


  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" /> Team Members & Functional Squads
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time presence, multi-location online status, and cross-functional teams
          </p>
        </div>

        {!isViewer && (
          <Button
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            Create Team
          </Button>
        )}
      </div>

      {/* 1. All Workspace Members with Live Presence Indicator */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Workspace Members Presence ({members.length})
            </h2>
            <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {members.filter((m) => isUserOnline(m.userId?._id) || m.userId?._id === user?._id).length} Online Now
              </span>
            </span>
          </div>
          <span className="text-xxs text-slate-400">
            Live presence syncs across different IPs and devices
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {members.map((m) => {
            const memberUser = m.userId || {};
            const isOnline = isUserOnline(memberUser._id) || memberUser._id === user?._id;

            return (
              <div
                key={memberUser._id || m._id}
                className={cn(
                  'p-3 rounded-xl border transition-all flex items-center justify-between gap-3',
                  isOnline
                    ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/10'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    src={memberUser.avatar}
                    name={memberUser.name || 'Member'}
                    size="md"
                    showStatus={true}
                    isOnline={isOnline}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {memberUser.name}
                      </span>
                      {memberUser._id === user?._id && (
                        <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-300 font-bold">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-xxs text-slate-500 dark:text-slate-400 truncate">
                      {memberUser.title || memberUser.role?.replace('_', ' ')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={cn(
                      'text-[10px] font-medium px-2 py-0.5 rounded-full flex items-center gap-1 font-mono',
                      isOnline
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    )}
                  >
                    <span
                      className={cn(
                        'w-1.5 h-1.5 rounded-full',
                        isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                      )}
                    />
                    {isOnline ? 'Online' : 'Offline'}
                  </span>

                  {!isViewer && memberUser._id !== user?._id && (
                    <button
                      onClick={() => {
                        setSelectedMemberForMsg(memberUser);
                        setMsgTitle(`Quick note for ${memberUser.name}`);
                      }}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                      title={`Send direct message to ${memberUser.name}`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Functional Teams Grid */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Configured Teams ({teams.length})
        </h2>

        {teams.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900/40">
            <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <h3 className="text-sm font-semibold">No teams configured yet</h3>
            <p className="text-xs text-slate-500 mt-1">Group members into functional squads for project assignment.</p>
            {!isViewer && (
              <div className="mt-4">
                <Button size="sm" onClick={() => setIsCreateModalOpen(true)}>Create Team</Button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((team) => (
              <div
                key={team._id}
                className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-blue-500" />
                    {team.name}
                  </h3>
                  {!isViewer && (
                    <button
                      onClick={() => deleteTeamMutation.mutate(team._id)}
                      className="p-1 text-slate-400 hover:text-red-500 transition-colors cursor-pointer rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete team"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 min-h-[32px]">
                  {team.description || 'No description specified.'}
                </p>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Lead:</span>
                    <div className="flex items-center gap-1.5 font-medium">
                      <Avatar
                        src={team.leadId?.avatar}
                        name={team.leadId?.name}
                        size="xs"
                        showStatus={true}
                        isOnline={isUserOnline(team.leadId?._id) || team.leadId?._id === user?._id}
                      />
                      <span className="text-slate-800 dark:text-slate-200">{team.leadId?.name}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <AvatarGroup users={team.members || []} size="xs" max={4} />
                    <span className="text-xxs font-mono text-slate-400">
                      {team.members?.length || 0} members
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Message / Notification Modal */}
      <Modal
        isOpen={!!selectedMemberForMsg}
        onClose={() => setSelectedMemberForMsg(null)}
        title={`Message to ${selectedMemberForMsg?.name}`}
        description="Deliver an instant real-time notification alert to this team member"
        size="sm"
      >
        <form onSubmit={handleSendDirectMessage} className="space-y-3.5">
          <Input
            label="Subject"
            value={msgTitle}
            onChange={(e) => setMsgTitle(e.target.value)}
            placeholder="Notification subject..."
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Message Content
            </label>
            <textarea
              rows={3}
              required
              value={msgContent}
              onChange={(e) => setMsgContent(e.target.value)}
              placeholder="Write your note or project update..."
              className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedMemberForMsg(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!msgContent.trim()}
              rightIcon={<Send className="w-3.5 h-3.5" />}
            >
              Send Notification
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Team Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Functional Team"
        description="Set up a team squad for project assignment and workload monitoring"
        size="sm"
      >
        <form onSubmit={handleCreateTeam} className="space-y-3.5">
          <Input
            label="Team Name"
            placeholder="e.g. Platform Core, Security & Compliance"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Description"
            placeholder="Focus area of this team squad..."
            value={teamDesc}
            onChange={(e) => setTeamDesc(e.target.value)}
          />

          <Select
            label="Team Lead"
            value={teamLeadId}
            onChange={(e) => setTeamLeadId(e.target.value)}
          >
            <option value="">Select a team lead...</option>
            {members.map((m) => {
              const uId = m.userId?._id || m.userId || m._id;
              const uName = m.userId?.name || m.name || 'User';
              const uTitle = m.userId?.title || m.title || '';
              return (
                <option key={uId} value={uId}>
                  {uName} {uTitle ? `(${uTitle})` : ''}
                </option>
              );
            })}
          </Select>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createTeamMutation.isPending} disabled={!teamName.trim()}>
              Create Team
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

