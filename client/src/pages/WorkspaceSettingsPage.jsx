import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import {
  Settings,
  Users,
  UserPlus,
  Trash2,
  Shield,
  Building,
} from 'lucide-react';
import { format } from 'date-fns';

export const WorkspaceSettingsPage = () => {
  const { activeWorkspace, setActiveWorkspace, user } = useAuthStore();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [wsName, setWsName] = useState(activeWorkspace?.name || '');
  const [wsDesc, setWsDesc] = useState(activeWorkspace?.description || '');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');

  const [memberToRemove, setMemberToRemove] = useState(null);

  const { data: members = [], isLoading: isMembersLoading } = useQuery({
    queryKey: ['workspace-members', activeWorkspace?._id],
    queryFn: async () => {
      const res = await api.get(`/workspaces/${activeWorkspace?._id}/members`);
      return res.data.data;
    },
    enabled: !!activeWorkspace?._id,
  });

  const updateWsMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put(`/workspaces/${activeWorkspace?._id}`, payload);
      return res.data.data;
    },
    onSuccess: (updated) => {
      toast.success('Workspace settings updated');
      setActiveWorkspace(updated);
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update workspace');
    },
  });

  const inviteMemberMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post(`/workspaces/${activeWorkspace?._id}/members`, payload);
      return res.data.data;
    },
    onSuccess: () => {
      toast.success('Member invited successfully');
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      setIsInviteModalOpen(false);
      setInviteEmail('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to invite member');
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }) => {
      const res = await api.put(`/workspaces/${activeWorkspace?._id}/members/${memberId}`, { role });
      return res.data.data;
    },
    onSuccess: () => {
      toast.success('Member role updated');
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId) => {
      await api.delete(`/workspaces/${activeWorkspace?._id}/members/${memberId}`);
    },
    onSuccess: () => {
      toast.success('Member removed');
      queryClient.invalidateQueries({ queryKey: ['workspace-members'] });
      setMemberToRemove(null);
    },
  });

  const handleUpdateGeneral = (e) => {
    e.preventDefault();
    updateWsMutation.mutate({ name: wsName, description: wsDesc });
  };

  const handleInvite = (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    inviteMemberMutation.mutate({ email: inviteEmail, role: inviteRole });
  };

  const isViewer = user?.role === 'viewer' || user?.email?.startsWith('viewer@');

  if (isViewer) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-surface-900 dark:text-surface-100">Workspace Settings Disabled</h2>
        <p className="text-xs text-surface-500">
          You are currently in <strong>Read-Only Viewer</strong> mode. Workspace administrative controls and member management are restricted to Workspace Admins.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="pb-2 border-b border-surface-200 dark:border-surface-800">
        <h1 className="text-base font-bold text-surface-900 dark:text-surface-100 flex items-center gap-2">
          <Settings className="w-4 h-4 text-brand-500" /> Workspace Settings & Members
        </h1>
        <p className="text-xs text-surface-500">
          Manage workspace configuration, user access controls, and administrative roles
        </p>
      </div>

      {/* General Settings Card */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
          General Information
        </h3>

        <form onSubmit={handleUpdateGeneral} className="space-y-3 max-w-lg">
          <Input
            label="Workspace Name"
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
            required
          />

          <Input
            label="Description"
            value={wsDesc}
            onChange={(e) => setWsDesc(e.target.value)}
          />

          <Button type="submit" size="xs" isLoading={updateWsMutation.isPending}>
            Save Changes
          </Button>
        </form>
      </div>

      {/* Members & Permissions Card */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Workspace Members ({members.length})
            </h3>
            <p className="text-xs text-surface-500">Users with access to projects and tasks within this workspace</p>
          </div>

          <Button
            size="xs"
            leftIcon={<UserPlus className="w-3.5 h-3.5" />}
            onClick={() => setIsInviteModalOpen(true)}
          >
            Invite Member
          </Button>
        </div>

        <Table>
          <TableHeader>
            <tr>
              <TableHead>User</TableHead>
              <TableHead>Title & Department</TableHead>
              <TableHead className="w-40">Workspace Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-12 text-right"></TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member._id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Avatar src={member.userId?.avatar} name={member.userId?.name} size="sm" />
                    <div>
                      <div className="font-semibold text-surface-900 dark:text-surface-100">
                        {member.userId?.name}
                      </div>
                      <div className="text-[10px] text-surface-400">{member.userId?.email}</div>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                  <span className="text-xxs text-surface-600 dark:text-surface-300">
                    {member.userId?.title || 'Engineer'} • {member.userId?.department || 'Engineering'}
                  </span>
                </TableCell>

                <TableCell>
                  <select
                    value={member.role}
                    onChange={(e) => updateRoleMutation.mutate({ memberId: member._id, role: e.target.value })}
                    className="text-xs bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded px-2 py-1 font-medium capitalize"
                  >
                    <option value="workspace_admin">Admin</option>
                    <option value="project_manager">Project Manager</option>
                    <option value="member">Member</option>
                    <option value="guest">Guest</option>
                  </select>
                </TableCell>

                <TableCell>
                  <span className="text-xxs font-mono text-surface-400">
                    {member.joinedAt ? format(new Date(member.joinedAt), 'MMM dd, yyyy') : '—'}
                  </span>
                </TableCell>

                <TableCell className="text-right">
                  {member.userId?._id !== user?._id && (
                    <button
                      onClick={() => setMemberToRemove(member)}
                      className="p-1 text-surface-400 hover:text-red-500 transition-colors"
                      title="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Invite Member Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite Member to Workspace"
        description="Add collaborators by email address with assigned permissions"
        size="sm"
      >
        <form onSubmit={handleInvite} className="space-y-3.5">
          <Input
            label="Email Address"
            type="email"
            placeholder="colleague@company.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
            autoFocus
          />

          <Select
            label="Workspace Role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
          >
            <option value="member">Member (Can view, create and complete assigned tasks)</option>
            <option value="project_manager">Project Manager (Can manage sprints and projects)</option>
            <option value="workspace_admin">Workspace Admin (Full workspace permissions)</option>
          </Select>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-200 dark:border-surface-800">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={inviteMemberMutation.isPending}>
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Remove Dialog */}
      {memberToRemove && (
        <ConfirmDialog
          isOpen={!!memberToRemove}
          onClose={() => setMemberToRemove(null)}
          onConfirm={() => removeMemberMutation.mutate(memberToRemove._id)}
          title={`Remove ${memberToRemove.userId?.name}?`}
          message="They will lose access to this workspace and its associated projects."
          confirmText="Remove Member"
          danger
          isLoading={removeMemberMutation.isPending}
        />
      )}
    </div>
  );
};
