import React from 'react';
import { useGamifyStore } from '../../store/gamifyStore';
import { Trophy, Zap, X } from 'lucide-react';

export const GamifyFloatingEffects = () => {
  const { floatingXpPills, levelUpEvent, dismissLevelUp } = useGamifyStore();

  return (
    <>
      {/* Floating XP Gain Badges Container (Fixed Bottom-Right) */}
      <div className="fixed bottom-6 right-6 z-50 pointer-events-none flex flex-col items-end gap-2">
        {floatingXpPills.map((pill) => (
          <div
            key={pill.id}
            className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 bg-surface-900/95 dark:bg-surface-800/95 text-white rounded-xl shadow-xl border border-amber-400/40 backdrop-blur-md animate-slide-up-fade"
          >
            <div className="w-5 h-5 rounded-lg bg-gradient-to-tr from-amber-500 to-amber-400 flex items-center justify-center text-surface-950 font-bold shrink-0">
              <Zap className="w-3 h-3 fill-current text-surface-950" />
            </div>
            <div className="flex flex-col pr-1">
              <span className="text-xs font-bold font-mono text-amber-300">
                {pill.text}
              </span>
              {pill.subtext && (
                <span className="text-[10px] text-surface-300 font-medium">
                  {pill.subtext}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Level Up Celebration Modal */}
      {levelUpEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative max-w-sm w-full bg-white dark:bg-surface-900 border border-amber-400/50 dark:border-amber-500/40 rounded-2xl p-6 shadow-2xl text-center text-surface-900 dark:text-white overflow-hidden">
            {/* Close Button */}
            <button
              onClick={dismissLevelUp}
              className="absolute top-3.5 right-3.5 text-surface-400 hover:text-surface-600 dark:hover:text-surface-200 p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Minimalist Trophy Icon */}
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-amber-500 shadow-sm">
              <Trophy className="w-7 h-7 text-amber-500 animate-pulse-subtle" />
            </div>

            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold uppercase tracking-wider font-mono">
              Milestone Unlocked
            </div>

            <h3 className="text-lg font-bold text-surface-900 dark:text-white mt-2">
              Level {levelUpEvent.level} Reached
            </h3>

            <p className="text-xs text-surface-500 dark:text-surface-400 mt-1 mb-5 leading-relaxed">
              Your ongoing task completions and collaboration have elevated your rank in the workspace.
            </p>

            <button
              onClick={dismissLevelUp}
              className="w-full py-2 px-4 bg-gradient-to-r from-brand-600 to-blue-600 hover:from-brand-700 hover:to-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              Continue Working
            </button>
          </div>
        </div>
      )}
    </>
  );
};
