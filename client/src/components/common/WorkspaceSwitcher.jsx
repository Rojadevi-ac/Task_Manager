import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Dropdown, DropdownItem, DropdownDivider } from '../ui/Dropdown';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { ChevronDown, Check, Plus, Layers, Building2 } from 'lucide-react';

export const WorkspaceSwitcher = () => {
  const { user, activeWorkspace, setActiveWorkspace } = useAuthStore();
  const isViewer = user?.role === 'viewer';
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');

  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: workspaces = [] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: async () => {
      const res = await api.get('/workspaces');
      return res.data.data;
    },
  });

  const createWsMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/workspaces', payload);
      return res.data.data;
    },
    onSuccess: (newWorkspace) => {
      toast.success(`Created workspace '${newWorkspace.name}'`);
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspace(newWorkspace);
      setIsCreateModalOpen(false);
      setNewWsName('');
      setNewWsDesc('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create workspace');
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    createWsMutation.mutate({ name: newWsName, description: newWsDesc });
  };

  const handleSelectWorkspace = (ws) => {
    setActiveWorkspace(ws);
    queryClient.invalidateQueries(); // Refresh everything for newly selected workspace
  };

  return (
    <>
      <Dropdown
        width="w-56"
        align="left"
        trigger={
          <button className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-left group">
            <div className="w-5 h-5 rounded bg-brand-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0 shadow-xs">
              {activeWorkspace?.name?.charAt(0) || 'W'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-surface-900 dark:text-surface-100 truncate">
                {activeWorkspace?.name || 'Select Workspace'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-surface-400 group-hover:text-surface-600 transition-colors shrink-0" />
          </button>
        }
      >
        <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-surface-400">
          Workspaces
        </div>

        <div className="max-h-56 overflow-y-auto">
          {workspaces.map((ws) => {
            const isSelected = activeWorkspace?._id === ws._id;
            return (
              <button
                key={ws._id}
                onClick={() => handleSelectWorkspace(ws)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs text-surface-700 dark:text-surface-200 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-4 h-4 rounded bg-surface-200 dark:bg-surface-700 flex items-center justify-center text-[9px] font-bold shrink-0">
                    {ws.name.charAt(0)}
                  </div>
                  <span className="truncate">{ws.name}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-brand-500 shrink-0" />}
              </button>
            );
          })}
        </div>

        {!isViewer && (
          <>
            <DropdownDivider />

            <DropdownItem
              icon={<Plus className="w-3.5 h-3.5 text-brand-500" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              Create Workspace
            </DropdownItem>
          </>
        )}
      </Dropdown>

      {/* Create Workspace Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Workspace"
        description="Workspaces isolate projects, teams, sprints, and task boards."
        size="sm"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input
            label="Workspace Name"
            placeholder="e.g. Core Engineering"
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Description (Optional)"
            placeholder="What is this workspace focused on?"
            value={newWsDesc}
            onChange={(e) => setNewWsDesc(e.target.value)}
          />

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
              isLoading={createWsMutation.isPending}
              disabled={!newWsName.trim()}
            >
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
