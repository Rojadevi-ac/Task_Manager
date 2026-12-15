import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Synthetic sound effects using Web Audio API (zero external asset dependency, works offline)
class SoundFX {
  constructor() {
    this.audioCtx = null;
  }

  init() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playXpGain() {
    try {
      this.init();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {}
  }

  playLevelUp() {
    try {
      this.init();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const notes = [440, 554.37, 659.25, 880, 1108.73]; // A major chord arpeggio
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

        gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.25);
      });
    } catch (e) {}
  }

  playTaskComplete() {
    try {
      this.init();
      if (!this.audioCtx) return;
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16); // G5
      osc.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.24); // C6

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {}
  }
}

const sfx = new SoundFX();

export const ACHIEVEMENTS_LIST = [
  {
    id: 'first_blood',
    title: 'First Milestone',
    description: 'Complete your first task in any project',
    icon: '🎯',
    xpReward: 50,
    rarity: 'Common',
    color: 'from-slate-500 to-slate-700',
  },
  {
    id: 'quest_slayer',
    title: 'Task Champion',
    description: 'Complete 10 tasks across the workspace',
    icon: '🏆',
    xpReward: 150,
    rarity: 'Rare',
    color: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'bug_hunter',
    title: 'Bug Squasher',
    description: 'Resolve 5 defect reports in Bug Tracker',
    icon: '🛡️',
    xpReward: 200,
    rarity: 'Epic',
    color: 'from-purple-500 to-fuchsia-600',
  },
  {
    id: 'boss_conqueror',
    title: 'Sprint Champion',
    description: 'Successfully complete and close an active Sprint',
    icon: '⚡',
    xpReward: 350,
    rarity: 'Legendary',
    color: 'from-amber-400 to-orange-600',
  },
  {
    id: 'streak_master',
    title: 'Streak Master',
    description: 'Maintain a 5-day active work streak',
    icon: '🔥',
    xpReward: 100,
    rarity: 'Rare',
    color: 'from-red-500 to-amber-500',
  },
  {
    id: 'time_wizard',
    title: 'Focus Master',
    description: 'Accumulate 10+ hours of tracked work time',
    icon: '⏳',
    xpReward: 250,
    rarity: 'Epic',
    color: 'from-cyan-500 to-blue-600',
  },
  {
    id: 'scroll_master',
    title: 'Collaboration Pro',
    description: 'Post 5 helpful comments in task discussions',
    icon: '💬',
    xpReward: 75,
    rarity: 'Common',
    color: 'from-emerald-500 to-teal-700',
  },
  {
    id: 'grandmaster',
    title: 'Master Contributor',
    description: 'Reach Contributor Level 10 or higher',
    icon: '💎',
    xpReward: 500,
    rarity: 'Mythic',
    color: 'from-pink-500 via-purple-500 to-cyan-500',
  },
];

export const getHeroClassTitle = (role, level) => {
  if (role === 'super_admin') {
    if (level >= 50) return 'Principal Executive';
    if (level >= 20) return 'Senior Administrator';
    return 'Lead Administrator';
  }
  if (role === 'workspace_admin' || role === 'team_manager' || role === 'project_manager') {
    if (level >= 30) return 'Director of Engineering';
    if (level >= 15) return 'Senior Project Manager';
    return 'Project Manager';
  }
  if (role === 'viewer') {
    return 'Read-Only Viewer';
  }
  if (level >= 25) return 'Staff Engineer';
  if (level >= 15) return 'Senior Contributor';
  if (level >= 8) return 'Core Specialist';
  return 'Associate Specialist';
};

export const getLevelProgress = (xp) => {
  const XP_PER_LEVEL = 400;
  const currentLevel = Math.floor(xp / XP_PER_LEVEL) + 1;
  const currentLevelBaseXP = (currentLevel - 1) * XP_PER_LEVEL;
  const nextLevelXP = currentLevel * XP_PER_LEVEL;
  const xpInCurrentLevel = xp - currentLevelBaseXP;
  const progressPercent = Math.min(100, Math.round((xpInCurrentLevel / XP_PER_LEVEL) * 100));

  return {
    currentLevel,
    xpInCurrentLevel,
    nextLevelXP,
    xpNeededForNext: XP_PER_LEVEL - xpInCurrentLevel,
    progressPercent,
    totalXP: xp,
  };
};

export const useGamifyStore = create(
  persist(
    (set, get) => ({
      xp: 1450,
      streakDays: 7,
      mana: 85,
      soundEnabled: true,
      unlockedAchievements: ['first_blood', 'streak_master', 'scroll_master'],
      isAchievementsModalOpen: false,
      floatingXpPills: [], // Array of { id, text, subtext, amount, timestamp }
      levelUpEvent: null, // { level, title }

      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      openAchievementsModal: () => set({ isAchievementsModalOpen: true }),
      closeAchievementsModal: () => set({ isAchievementsModalOpen: false }),

      addXp: (amount, reason = 'Task Completed', soundType = 'xp') => {
        const { xp, soundEnabled, unlockedAchievements } = get();
        const oldLevel = Math.floor(xp / 400) + 1;
        const newXp = xp + amount;
        const newLevel = Math.floor(newXp / 400) + 1;

        if (soundEnabled) {
          if (newLevel > oldLevel) {
            sfx.playLevelUp();
          } else if (soundType === 'task' || soundType === 'quest') {
            sfx.playTaskComplete();
          } else {
            sfx.playXpGain();
          }
        }

        const pillId = Date.now() + Math.random();
        const newPill = {
          id: pillId,
          text: `+${amount} XP`,
          subtext: reason,
          amount,
          timestamp: Date.now(),
        };

        let newUnlocked = [...unlockedAchievements];
        if (newLevel >= 10 && !newUnlocked.includes('grandmaster')) {
          newUnlocked.push('grandmaster');
        }

        set((state) => ({
          xp: newXp,
          floatingXpPills: [...state.floatingXpPills.slice(-4), newPill],
          unlockedAchievements: newUnlocked,
          levelUpEvent: newLevel > oldLevel ? { level: newLevel } : state.levelUpEvent,
        }));

        // Automatically clean up pill after 2.5 seconds
        setTimeout(() => {
          set((state) => ({
            floatingXpPills: state.floatingXpPills.filter((p) => p.id !== pillId),
          }));
        }, 2600);
      },

      dismissLevelUp: () => set({ levelUpEvent: null }),

      unlockAchievement: (achievementId) => {
        const { unlockedAchievements, addXp } = get();
        if (unlockedAchievements.includes(achievementId)) return;

        const ach = ACHIEVEMENTS_LIST.find((a) => a.id === achievementId);
        if (!ach) return;

        set((state) => ({
          unlockedAchievements: [...state.unlockedAchievements, achievementId],
        }));

        if (ach.xpReward) {
          addXp(ach.xpReward, `🏆 Achievement: ${ach.title}`, 'quest');
        }
      },
    }),
    {
      name: 'task-manager-gamify-storage',
      partialize: (state) => ({
        xp: state.xp,
        streakDays: state.streakDays,
        mana: state.mana,
        soundEnabled: state.soundEnabled,
        unlockedAchievements: state.unlockedAchievements,
      }),
    }
  )
);
