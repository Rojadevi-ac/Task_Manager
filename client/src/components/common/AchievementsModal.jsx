import React from 'react';
import { useGamifyStore, ACHIEVEMENTS_LIST, getLevelProgress, getHeroClassTitle } from '../../store/gamifyStore';
import { useAuthStore } from '../../store/authStore';
import { Modal } from '../ui/Modal';
import { Trophy, Award, Lock, Flame, Zap } from 'lucide-react';
import { cn } from '../../utils/cn';

export const AchievementsModal = () => {
  const { user } = useAuthStore();
  const { isAchievementsModalOpen, closeAchievementsModal, xp, streakDays, mana, unlockedAchievements } = useGamifyStore();

  const levelProgress = getLevelProgress(xp);
  const heroTitle = getHeroClassTitle(user?.role, levelProgress.currentLevel);

  return (
    <Modal
      isOpen={isAchievementsModalOpen}
      onClose={closeAchievementsModal}
      title={
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          <span>Achievements & Badges</span>
        </div>
      }
      size="lg"
    >
      <div className="space-y-5">
        {/* User Profile Banner */}
        <div className="relative overflow-hidden p-4 rounded-xl bg-gradient-to-r from-surface-900 via-surface-900 to-brand-950 text-white border border-surface-800 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* Level Crest */}
              <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-600 flex flex-col items-center justify-center text-surface-950 font-black shadow-md border-2 border-amber-200">
                <span className="text-[9px] uppercase tracking-wider font-bold">LVL</span>
                <span className="text-xl leading-none">{levelProgress.currentLevel}</span>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">{user?.name}</h3>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                    {heroTitle}
                  </span>
                </div>
                <p className="text-xs text-surface-300 mt-0.5">{user?.title || 'Team Member'} • {user?.department || 'Product'}</p>
              </div>
            </div>

            {/* Badges and Streak counters */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-800/80 border border-surface-700 text-xs">
                <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
                <span className="font-bold text-white">{streakDays}</span>
                <span className="text-surface-400 text-[11px]">Day Streak</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-800/80 border border-surface-700 text-xs">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-white">{mana}</span>
                <span className="text-surface-400 text-[11px]">Focus</span>
              </div>
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="mt-4 pt-3 border-t border-surface-800">
            <div className="flex items-center justify-between text-xs text-surface-300 mb-1">
              <span>Experience Points (XP)</span>
              <span className="font-mono font-bold text-amber-300">
                {levelProgress.xpInCurrentLevel} / {levelProgress.nextLevelXP} XP ({levelProgress.progressPercent}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-surface-800 rounded-full overflow-hidden p-0.5 border border-surface-700">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500 shadow-xs"
                style={{ width: `${levelProgress.progressPercent}%` }}
              />
            </div>
            <div className="text-[10px] text-surface-400 mt-1 text-right">
              {levelProgress.xpNeededForNext} XP needed for Level {levelProgress.currentLevel + 1}
            </div>
          </div>
        </div>

        {/* Achievements Grid */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-surface-700 dark:text-surface-300">
              Workspace Achievements ({unlockedAchievements.length}/{ACHIEVEMENTS_LIST.length} Unlocked)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ACHIEVEMENTS_LIST.map((ach) => {
              const isUnlocked = unlockedAchievements.includes(ach.id);

              return (
                <div
                  key={ach.id}
                  className={cn(
                    'p-3 rounded-xl border transition-all flex items-start gap-3',
                    isUnlocked
                      ? 'bg-white dark:bg-surface-900 border-amber-400/40 dark:border-amber-500/30 shadow-xs hover:border-amber-400'
                      : 'bg-surface-50 dark:bg-surface-950/60 border-surface-200 dark:border-surface-800 opacity-60'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0 shadow-xs border',
                      isUnlocked
                        ? 'bg-gradient-to-br border-amber-300 dark:border-amber-500/50 ' + ach.color
                        : 'bg-surface-200 dark:bg-surface-800 border-surface-300 dark:border-surface-700 text-surface-400'
                    )}
                  >
                    {isUnlocked ? ach.icon : <Lock className="w-4 h-4 text-surface-400" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className={cn('text-xs font-bold truncate', isUnlocked ? 'text-surface-900 dark:text-surface-100' : 'text-surface-500')}>
                        {ach.title}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">
                        +{ach.xpReward} XP
                      </span>
                    </div>
                    <p className="text-[11px] text-surface-500 line-clamp-2 leading-tight">
                      {ach.description}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={cn(
                          'text-[9px] font-bold px-1.5 py-0.2 rounded font-mono uppercase',
                          isUnlocked ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' : 'bg-surface-200 dark:bg-surface-800 text-surface-500'
                        )}
                      >
                        {ach.rarity}
                      </span>
                      {isUnlocked && (
                        <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
                          ✓ UNLOCKED
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
};
