import React, { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import {
  Lock,
  Camera,
  Upload,
  Shield,
  Activity,
  User,
  Mail,
  Building,
  Briefcase,
} from 'lucide-react';

export const ProfilePage = () => {
  const { user, updateUser } = useAuthStore();
  const fileInputRef = useRef(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState(user?.name || '');
  const [title, setTitle] = useState(user?.title || '');
  const [department, setDepartment] = useState(user?.department || '');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Profile update mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put('/auth/profile', payload);
      return res.data.data;
    },
    onSuccess: (updatedUser) => {
      updateUser(updatedUser);
      toast.success('Account details updated successfully');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    },
  });

  // Avatar upload mutation
  const uploadAvatarMutation = useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await api.post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data.data;
    },
    onSuccess: (updatedUser) => {
      updateUser(updatedUser);
      toast.success('Profile picture updated successfully');
      queryClient.invalidateQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to upload profile picture');
    },
  });

  // Password change mutation
  const changePasswordMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put('/auth/password', payload);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to change password');
    },
  });

  const handleAvatarFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be under 5MB');
        return;
      }
      uploadAvatarMutation.mutate(file);
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateProfileMutation.mutate({ name, title, department });
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    changePasswordMutation.mutate({ currentPassword, newPassword });
  };

  const isGuestViewer = user?.role === 'viewer' || user?.email?.startsWith('viewer@');

  if (isGuestViewer) {
    return (
      <div className="max-w-md mx-auto py-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-surface-900 dark:text-surface-100">Profile Management Disabled</h2>
        <p className="text-xs text-surface-500">
          You are currently logged in with a <strong>Read-Only Viewer</strong> account. Profile modifications are disabled in demo mode.
        </p>
      </div>
    );
  }

  const roleBadgeVariants = {
    super_admin: 'primary',
    workspace_admin: 'primary',
    project_manager: 'warning',
    team_member: 'default',
    viewer: 'default',
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-xl p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Avatar
                src={user?.avatar}
                name={user?.name || 'User'}
                size="xl"
                className="w-16 h-16 text-lg border border-surface-200 dark:border-surface-700 shadow-xs"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadAvatarMutation.isPending}
                className="absolute inset-0 bg-surface-950/60 rounded-full flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                title="Upload new profile picture"
              >
                <Camera className="w-4 h-4" />
                <span className="text-[8px] font-medium mt-0.5">Edit</span>
              </button>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold text-surface-900 dark:text-surface-100">{user?.name}</h1>
                <Badge variant={roleBadgeVariants[user?.role] || 'default'} size="xs">
                  {user?.role?.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5 flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1">
                  <Mail className="w-3 h-3 text-surface-400" />
                  {user?.email}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Briefcase className="w-3 h-3 text-surface-400" />
                  {user?.title || 'Team Member'}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3 h-3 text-surface-400" />
                  {user?.department || 'Product Engineering'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarFileSelect}
              accept="image/*"
              className="hidden"
            />
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => fileInputRef.current?.click()}
              isLoading={uploadAvatarMutation.isPending}
            >
              Change Photo
            </Button>
          </div>
        </div>
      </div>

      {/* Personal Info Card */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
            Account Information
          </h3>
          <Badge variant={user?.role === 'super_admin' ? 'primary' : user?.role === 'project_manager' ? 'warning' : 'default'} size="xs">
            {user?.role?.replace('_', ' ').toUpperCase()}
          </Badge>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="Email Address (Login Identity)"
              value={user?.email || ''}
              disabled
              helperText="Contact administrator to change registered email"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Job Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Senior Software Engineer"
            />

            <Input
              label="Department / Team"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Engineering, Design, QA"
            />
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              size="sm"
              isLoading={updateProfileMutation.isPending}
              disabled={!name.trim()}
            >
              Save Details
            </Button>
          </div>
        </form>
      </div>

      {/* Password Change Card */}
      <div className="bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-lg p-5 shadow-xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" /> Security & Password
        </h3>

        <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md">
          <Input
            label="Current Password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            placeholder="••••••••"
          />

          <Input
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            placeholder="At least 6 characters"
          />

          <Input
            label="Confirm New Password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            placeholder="••••••••"
          />

          <div className="pt-2">
            <Button
              type="submit"
              size="sm"
              variant="outline"
              isLoading={changePasswordMutation.isPending}
              disabled={!currentPassword || !newPassword}
            >
              Update Password
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
