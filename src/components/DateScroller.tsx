import React from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {addDays, formatLocalDateKey} from '../data/machineSpecs';
import {MachineLog, OwnerTargets} from '../types/gym';
import {getDailyTotals} from '../utils/gymStats';

interface DateScrollerProps {
  selectedDate: string;
  weekOffset: number;
  onSelectDate: (dateKey: string) => void;
  onChangeWeek: (delta: number) => void;
  logs: MachineLog[];
  targets: OwnerTargets;
  extraActiveDates?: string[];
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const DateScroller: React.FC<DateScrollerProps> = ({
  selectedDate,
  weekOffset,
  onSelectDate,
  onChangeWeek,
  logs,
  targets,
  extraActiveDates = [],
}) => {
  const today = new Date();
  const todayKey = formatLocalDateKey(today);

  const extraSet = new Set(extraActiveDates);
  const anchor = addDays(today, weekOffset * 7);
  const days = Array.from({length: 7}, (_, idx) => {
    const d = addDays(anchor, idx - 6);
    const key = formatLocalDateKey(d);
    const totals = getDailyTotals(logs, key, targets);
    return {
      dateKey: key,
      letter: WEEKDAY_LETTERS[d.getDay()],
      dayNumber: d.getDate(),
      isToday: key === todayKey,
      hasSessions: totals.sessionCount > 0 || extraSet.has(key),
      percent: totals.percent,
      allDone: totals.completedTargets === 3 && totals.sessionCount > 0,
    };
  });

  const rangeLabel = (() => {
    const first = addDays(anchor, -6);
    const fmt = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric'});
    return `${fmt.format(first)} – ${fmt.format(anchor)}`;
  })();

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>{weekOffset === 0 ? 'Past 7 Days' : 'Week View'}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{rangeLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeWeek(-1)}
            aria-label="Previous week"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeWeek(1)}
            disabled={weekOffset >= 0}
            aria-label="Next week"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDate(day.dateKey)}
              aria-pressed={isSelected}
              aria-label={`Select ${day.dateKey}, ${day.percent}% daily target`}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 transition-all active:scale-95 ${
                isSelected
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected
                    ? 'text-slate-300 dark:text-slate-600'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {day.letter}
              </span>
              <span className="font-display text-sm font-bold tabular-nums">
                {day.dayNumber}
              </span>
              <span
                className={`h-1 w-4 rounded-full transition-colors ${
                  day.allDone
                    ? 'bg-teal-500'
                    : day.hasSessions
                      ? 'bg-[#F94C10]'
                      : isSelected
                        ? 'bg-slate-700 dark:bg-slate-300'
                        : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
