import { create } from 'zustand';

export const useTimerStore = create((set, get) => ({
  activeTimer: null,
  elapsedSeconds: 0,
  intervalId: null,

  setActiveTimer: (timer) => {
    // Clear any existing timer tick
    if (get().intervalId) {
      clearInterval(get().intervalId);
    }

    if (!timer) {
      set({ activeTimer: null, elapsedSeconds: 0, intervalId: null });
      return;
    }

    const start = new Date(timer.startTime).getTime();
    const currentElapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));

    const id = setInterval(() => {
      set((state) => ({ elapsedSeconds: state.elapsedSeconds + 1 }));
    }, 1000);

    set({
      activeTimer: timer,
      elapsedSeconds: currentElapsed,
      intervalId: id,
    });
  },

  stopTimerState: () => {
    if (get().intervalId) {
      clearInterval(get().intervalId);
    }
    set({ activeTimer: null, elapsedSeconds: 0, intervalId: null });
  },
}));
