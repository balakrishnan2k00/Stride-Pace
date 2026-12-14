import React from 'react';
import {User} from 'firebase/auth';
import {Download, LogOut, Moon, ShieldCheck, Smartphone, Sun} from 'lucide-react';
import {OwnerTargets} from '../types/gym';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  user: User;
  theme: 'light' | 'dark';
  targets: OwnerTargets;
  onSaveTargets: (next: OwnerTargets) => Promise<void>;
  onToggleTheme: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onSignOut: () => void;
}

const HABIT_GOAL_PRESETS = [21, 30, 60, 90];

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  theme,
  targets,
  onSaveTargets,
  onToggleTheme,
  onExportJson,
  onExportCsv,
  onSignOut,
}) => {
  const {isInstalled, isInstallable, isIOS} = usePWAInstall();
  const [distInput, setDistInput] = React.useState(String(targets.dailyDistanceTargetKm));
  const [minInput, setMinInput] = React.useState(String(targets.dailyMinutesTarget));
  const [calInput, setCalInput] = React.useState(String(targets.dailyCaloriesTarget));
  const [weeklyDaysInput, setWeeklyDaysInput] = React.useState(String(targets.weeklyGymDaysTarget));
  const [habitDaysInput, setHabitDaysInput] = React.useState(String(targets.habitGoalDays));
  const [savingTargets, setSavingTargets] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDistInput(String(targets.dailyDistanceTargetKm));
    setMinInput(String(targets.dailyMinutesTarget));
    setCalInput(String(targets.dailyCaloriesTarget));
    setWeeklyDaysInput(String(targets.weeklyGymDaysTarget));
    setHabitDaysInput(String(targets.habitGoalDays));
  }, [targets]);

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    setSavedNotice(null);
    try {
      await onSaveTargets({
        dailyDistanceTargetKm: Number(distInput) || targets.dailyDistanceTargetKm,
        dailyMinutesTarget: Number(minInput) || targets.dailyMinutesTarget,
        dailyCaloriesTarget: Number(calInput) || targets.dailyCaloriesTarget,
        weeklyGymDaysTarget: Number(weeklyDaysInput) || targets.weeklyGymDaysTarget,
        habitGoalDays: Number(habitDaysInput) || targets.habitGoalDays,
      });
      setSavedNotice('Targets and habit milestones saved to your private cloud profile.');
      window.setTimeout(() => setSavedNotice(null), 3500);
    } finally {
      setSavingTargets(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="space-y-4 lg:col-span-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Owner avatar'}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 shrink-0 rounded-2xl object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 font-display text-sm font-bold text-white dark:bg-white dark:text-slate-900">
                  {(user.displayName || user.email || 'G')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                  {user.displayName || 'Gym Log Owner'}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-teal-700 dark:border-slate-800 dark:text-teal-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Private Google-authenticated log · Locked exclusively to this account</span>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Daily Targets &amp; 21-Day Habit Goal
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Customize your daily machine targets and multi-week habit challenge goal
          </p>

          <form onSubmit={handleSaveTargets} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="target-dist"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Distance (km)
                </label>
                <input
                  id="target-dist"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  value={distInput}
                  onChange={(e) => setDistInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="target-min"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Time (min)
                </label>
                <input
                  id="target-min"
                  type="number"
                  min="5"
                  max="600"
                  value={minInput}
                  onChange={(e) => setMinInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="target-cal"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Calories (kcal)
                </label>
                <input
                  id="target-cal"
                  type="number"
                  min="10"
                  max="10000"
                  value={calInput}
                  onChange={(e) => setCalInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
              <div>
                <label
                  htmlFor="target-weekly-days"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Weekly Gym Days Goal (1–7)
                </label>
                <input
                  id="target-weekly-days"
                  type="number"
                  min="1"
                  max="7"
                  value={weeklyDaysInput}
                  onChange={(e) => setWeeklyDaysInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="target-habit-days"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Habit Milestone (Days)
                </label>
                <input
                  id="target-habit-days"
                  type="number"
                  min="7"
                  max="365"
                  value={habitDaysInput}
                  onChange={(e) => setHabitDaysInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {HABIT_GOAL_PRESETS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setHabitDaysInput(String(days))}
                      className={`min-h-[32px] rounded-lg px-2.5 font-mono text-xs font-semibold tabular-nums transition ${
                        Number(habitDaysInput) === days
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {savedNotice && (
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                {savedNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={savingTargets}
              className="min-h-[44px] rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {savingTargets ? 'Saving...' : 'Save Targets & Habit Goal'}
            </button>
          </form>
        </section>
      </div>

      <div className="space-y-4 lg:col-span-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Install Mobile Web App
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Install Stride &amp; Pace to your phone for one-tap gym logging and daily reminders.
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Smartphone className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4">
            {isInstalled ? (
              <p className="rounded-xl bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                Running in installed standalone PWA mode.
              </p>
            ) : isInstallable || isIOS ? (
              <PWAInstallButton />
            ) : (
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                Use your mobile browser menu and choose Install App or Add to Home Screen.
              </p>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Appearance Theme
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between daylight and dark gym mode
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-4 w-4" />
                  <span>Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4" />
                  <span>Light Mode</span>
                </>
              )}
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Export Your Gym Logs
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Download a personal copy of all Cross-Trainer and Turbuster Treadmill workouts.
          </p>

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={onExportCsv}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>Download Spreadsheet (CSV)</span>
              <Download className="h-4 w-4 text-slate-500" />
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>Download Full Backup (JSON)</span>
              <Download className="h-4 w-4 text-slate-500" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
