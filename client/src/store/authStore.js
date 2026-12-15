import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      activeWorkspace: null,
      workspaces: [],
      isAuthenticated: false,

      setAuth: ({ user, accessToken, refreshToken, activeWorkspace }) => {
        set({
          user,
          accessToken,
          refreshToken,
          activeWorkspace: activeWorkspace || get().activeWorkspace,
          isAuthenticated: true,
        });
      },

      setTokens: ({ accessToken, refreshToken }) => {
        set({
          accessToken,
          ...(refreshToken ? { refreshToken } : {}),
        });
      },

      setActiveWorkspace: (workspace) => {
        set({ activeWorkspace: workspace });
      },

      setWorkspaces: (workspaces) => {
        set({ workspaces });
      },

      updateUser: (updatedFields) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...updatedFields } : null,
        }));
      },

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          activeWorkspace: null,
          workspaces: [],
          isAuthenticated: false,
        });
      },
    }),
    {
      name: 'teamflow_auth_state',
    }
  )
);
