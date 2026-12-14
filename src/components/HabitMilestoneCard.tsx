import React from 'react';
import {CalendarCheck, Flame, Trophy} from 'lucide-react';
import {MachineLog, OwnerTargets} from '../types/gym';
import {getHabitProgressStats} from '../utils/gymStats';

interface HabitMilestoneCardProps {
  logs: MachineLog[];
  targets: OwnerTargets;
  streakDays: number;
  selectedDate: string;
  extraActiveDates?: string[];
  onSelectDate: (dateKey: string) => void;
}

export const HabitMilestoneCard: React.FC<HabitMilestoneCardProps> = ({
  logs,
  targets,
  streakDays,
  selectedDate,
  extraActiveDates = [],
  onSelectDate,
}) => {
  const stats = getHabitProgressStats(logs, targets, extraActiveDates);
  const milestoneHit = stats.totalActiveDays >= stats.habitGoalDays;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {milestoneHit ? 'Habit Built · Continuing Beyond' : 'Habit Formation Challenge'}
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            Day {stats.totalActiveDays} of {stats.nextMilestoneDays}
          </h2>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F94C10]/10 text-[#F94C10]">
          {milestoneHit ? <Trophy className="h-5 w-5" /> : <CalendarCheck className="h-5 w-5" />}
        </div>
      </div>

      {/* Milestone progress bar */}
      <div className="mt-3">
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#F94C10] transition-all duration-300"
            style={{width: `${stats.habitPercent}%`}}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-mono font-semibold tabular-nums">
            This week: {stats.thisWeekDays}/{stats.weeklyGymDaysTarget} days
          </span>
          <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums">
            <Flame className="h-3.5 w-3.5 text-[#F94C10]" />
            Best streak: {Math.max(stats.bestStreak, streakDays)}d
          </span>
        </div>
      </div>

      {/* Interactive 21-Day+ Check-in Grid */}
      <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span>{stats.challengeGrid.length}-Day Check-in Map</span>
          <span>Tap a day to inspect</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {stats.challengeGrid.map((cell) => {
            const isSelected = cell.dateKey === selectedDate;
            return (
              <button
                key={cell.dayNumber}
                type="button"
                disabled={cell.isFuture}
                onClick={() => onSelectDate(cell.dateKey)}
                title={`Day ${cell.dayNumber} · ${cell.dateKey}`}
                aria-label={`Day ${cell.dayNumber}, ${cell.completed ? 'completed' : 'not logged'}`}
                className={`flex min-h-[34px] items-center justify-center rounded-lg font-mono text-[11px] font-bold tabular-nums transition ${
                  cell.completed
                    ? isSelected
                      ? 'bg-teal-700 text-white ring-2 ring-slate-900 dark:ring-white'
                      : 'bg-teal-600 text-white hover:bg-teal-700'
                    : cell.isToday
                      ? 'border border-[#F94C10] bg-[#F94C10]/10 text-[#F94C10]'
                      : cell.isFuture
                        ? 'bg-slate-50 text-slate-300 dark:bg-slate-950 dark:text-slate-700'
                        : isSelected
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {cell.dayNumber}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
