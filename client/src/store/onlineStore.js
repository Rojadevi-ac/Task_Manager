import { create } from 'zustand';

export const useOnlineStore = create((set, get) => ({
  onlineUserIds: new Set(),

  setOnlineUsers: (userIdList) => {
    set({
      onlineUserIds: new Set((userIdList || []).map((id) => id?.toString())),
    });
  },

  setUserStatus: (userId, isOnline) => {
    if (!userId) return;
    const uId = userId.toString();
    set((state) => {
      const nextSet = new Set(state.onlineUserIds);
      if (isOnline) {
        nextSet.add(uId);
      } else {
        nextSet.delete(uId);
      }
      return { onlineUserIds: nextSet };
    });
  },

  isUserOnline: (userId) => {
    if (!userId) return false;
    const uId = typeof userId === 'object' && userId._id ? userId._id.toString() : userId.toString();
    return get().onlineUserIds.has(uId);
  },
}));
