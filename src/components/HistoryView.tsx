import React, {useMemo, useState} from 'react';
import {Download, Dumbbell, Flame, ListChecks, Pencil, Search, Trash2} from 'lucide-react';
import {getSplitPlanById, ROUTINE_PHASE_META} from '../data/gymRoutines';
import {addDays, formatLocalDateKey, MACHINE_META} from '../data/machineSpecs';
import {MachineLog, MachineType, RoutineCheckin, StrengthLog} from '../types/gym';
import {
  computeSessionEfficiency,
  formatMinutesLabel,
  getMachineAggregateStats,
} from '../utils/gymStats';
import {PersonalRecordsCard} from './PersonalRecordsCard';

interface HistoryViewProps {
  logs: MachineLog[];
  checkins?: RoutineCheckin[];
  strengthLogs?: StrengthLog[];
  streakDays: number;
  onEditLog: (log: MachineLog) => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onDeleteStrengthLog?: (logId: string) => Promise<void>;
  onExportCsv: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  logs,
  checkins = [],
  strengthLogs = [],
  streakDays,
  onEditLog,
  onDeleteLog,
  onDeleteStrengthLog,
  onExportCsv,
}) => {
  const [confirmDeleteStrengthId, setConfirmDeleteStrengthId] = useState<string | null>(null);
  const [machineFilter, setMachineFilter] = useState<'all' | MachineType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [rangeDays, setRangeDays] = useState<7 | 14>(14);
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(13);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((entry) => {
      if (machineFilter !== 'all' && entry.machineType !== machineFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.sessionDate.includes(q) ||
        entry.timeDisplay.toLowerCase().includes(q) ||
        (entry.notes || '').toLowerCase().includes(q) ||
        MACHINE_META[entry.machineType].shortName.toLowerCase().includes(q)
      );
    });
  }, [logs, machineFilter, searchTerm]);

  const totalStats = useMemo(
    () =>
      getMachineAggregateStats(
        logs,
        machineFilter === 'all' ? undefined : machineFilter
      ),
    [logs, machineFilter]
  );

  const ellipticalStats = useMemo(() => getMachineAggregateStats(logs, 'elliptical'), [logs]);
  const treadmillStats = useMemo(() => getMachineAggregateStats(logs, 'treadmill'), [logs]);

  const chartSeries = useMemo(() => {
    const today = new Date();
    const raw = Array.from({length: rangeDays}, (_, i) => {
      const d = addDays(today, i - (rangeDays - 1));
      const key = formatLocalDateKey(d);
      const dayItems = logs.filter(
        (l) =>
          l.sessionDate === key &&
          (machineFilter === 'all' || l.machineType === machineFilter)
      );
      const calories = dayItems.reduce((sum, l) => sum + l.caloriesKcal, 0);
      const distance = dayItems.reduce((sum, l) => sum + l.distanceKm, 0);
      return {
        dateKey: key,
        shortDay: new Intl.DateTimeFormat('en-US', {weekday: 'short'}).format(d),
        shortDate: new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric'}).format(d),
        calories: Math.round(calories * 10) / 10,
        distance: Math.round(distance * 100) / 100,
        sessions: dayItems.length,
      };
    });
    const maxCal = Math.max(100, ...raw.map((r) => r.calories));
    return {items: raw, maxCal};
  }, [logs, rangeDays, machineFilter]);

  const activePoint =
    chartSeries.items[Math.min(selectedBarIdx, chartSeries.items.length - 1)] ||
    chartSeries.items[chartSeries.items.length - 1];

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Logged Sessions</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalStats.totalSessions}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Distance</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalStats.totalDistanceKm.toFixed(2)}{' '}
            <span className="text-sm font-semibold text-slate-500">km</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Time</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMinutesLabel(totalStats.totalSeconds)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Calories</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalStats.totalCaloriesKcal}{' '}
            <span className="text-sm font-semibold text-slate-500">kcal</span>
          </p>
        </div>
      </section>

      <PersonalRecordsCard logs={logs} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Daily Energy Output
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                  Calories Burned
                </h2>
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {([7, 14] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setRangeDays(days);
                      setSelectedBarIdx(days - 1);
                    }}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                      rangeDays === days
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex h-44 items-end gap-1.5">
              {chartSeries.items.map((item, idx) => {
                const isSelected = idx === Math.min(selectedBarIdx, chartSeries.items.length - 1);
                const heightPct =
                  item.calories > 0
                    ? Math.max(12, Math.round((item.calories / chartSeries.maxCal) * 100))
                    : 6;
                return (
                  <button
                    key={item.dateKey}
                    type="button"
                    onClick={() => setSelectedBarIdx(idx)}
                    aria-label={`${item.shortDate}: ${item.calories} kcal`}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all ${
                          item.calories > 0
                            ? isSelected
                              ? 'bg-[#F94C10]'
                              : 'bg-teal-500/80 group-hover:bg-teal-600'
                            : isSelected
                              ? 'bg-slate-400 dark:bg-slate-600'
                              : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                        style={{height: `${heightPct}%`}}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-medium tabular-nums ${
                        isSelected
                          ? 'font-bold text-slate-900 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {rangeDays === 7 ? item.shortDay.slice(0, 2) : item.dateKey.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>

            {activePoint && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <span className="font-semibold">{activePoint.shortDate}</span>
                <span className="font-mono tabular-nums">
                  {activePoint.sessions} sess · {activePoint.distance.toFixed(2)} km ·{' '}
                  {activePoint.calories} kcal
                </span>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                By Machine
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                <Flame className="h-4 w-4 text-[#F94C10]" />
                {streakDays}d streak
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-bold text-[#F94C10]">Cross-Trainer (Elliptical)</p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {ellipticalStats.totalSessions} sessions ·{' '}
                    {formatMinutesLabel(ellipticalStats.totalSeconds)}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {ellipticalStats.totalDistanceKm.toFixed(2)} km
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {ellipticalStats.totalCaloriesKcal} kcal
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-bold text-teal-600 dark:text-teal-400">
                    Turbuster Treadmill
                  </p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {treadmillStats.totalSessions} sessions ·{' '}
                    {formatMinutesLabel(treadmillStats.totalSeconds)}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {treadmillStats.totalDistanceKm.toFixed(2)} km
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {treadmillStats.totalCaloriesKcal} kcal
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Workout Log History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filteredLogs.length} matching session{filteredLogs.length === 1 ? '' : 's'}
              </p>
            </div>

            <button
              type="button"
              onClick={onExportCsv}
              disabled={logs.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'elliptical', 'treadmill'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setMachineFilter(filter)}
                  className={`min-h-[38px] flex-1 rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                    machineFilter === filter
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {filter === 'all'
                    ? 'All'
                    : filter === 'elliptical'
                      ? 'Cross-Trainer'
                      : 'Treadmill'}
                </button>
              ))}
            </div>

            <div className="relative sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search date or note..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {logs.length === 0
                ? 'No sessions recorded yet. Log your first Cross-Trainer or Turbuster Treadmill workout on the Log tab.'
                : 'No workout sessions match this filter.'}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogs.map((entry) => {
                const isConfirming = confirmDeleteId === entry.id;
                const eff = computeSessionEfficiency(
                  entry.durationSeconds,
                  entry.distanceKm,
                  entry.caloriesKcal
                );
                const calibrationText =
                  entry.machineType === 'elliptical'
                    ? [
                        entry.resistanceMode ? `Mode ${entry.resistanceMode}` : null,
                        entry.rpm !== undefined ? `RPM ${entry.rpm}` : null,
                        entry.watt !== undefined ? `${entry.watt}W` : null,
                        entry.speedKmh !== undefined ? `${entry.speedKmh.toFixed(1)} km/h` : null,
                        entry.pulseBpm !== undefined ? `${entry.pulseBpm} bpm` : null,
                        `${eff.kcalPerMin} kcal/min`,
                        eff.paceFormatted,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : [
                        entry.inclinePct !== undefined ? `Incline ${entry.inclinePct}%` : null,
                        entry.speedKmh !== undefined ? `${entry.speedKmh.toFixed(1)} km/h` : null,
                        entry.heartRateBpm !== undefined ? `${entry.heartRateBpm} bpm` : null,
                        `${eff.kcalPerMin} kcal/min`,
                        eff.paceFormatted,
                      ]
                        .filter(Boolean)
                        .join(' · ');

                return (
                  <li key={entry.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                            {entry.sessionDate}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span
                            className={`font-bold ${
                              entry.machineType === 'elliptical'
                                ? 'text-[#F94C10]'
                                : 'text-teal-600 dark:text-teal-400'
                            }`}
                          >
                            {MACHINE_META[entry.machineType].shortName}
                          </span>
                        </div>

                        <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {entry.timeDisplay} · {entry.distanceKm.toFixed(2)} km ·{' '}
                          {entry.caloriesKcal} kcal
                        </p>

                        {calibrationText && (
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {calibrationText}
                          </p>
                        )}
                        {entry.notes && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {entry.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditLog(entry)}
                          aria-label="Edit session"
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {isConfirming ? (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteLog(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label="Delete session"
                            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Weightlifting, Extra Cardio & Routine Check-ins History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Routine Check-In Days
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Warm-up, strength, cardio &amp; cooldown checklist completion
              </p>
            </div>
            <ListChecks className="h-4 w-4 text-slate-400" />
          </div>

          {checkins.filter((c) => c.completedCount > 0).length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              No routine checklists checked off yet. Use the Routine tab to check off your daily gym items.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {checkins
                .filter((c) => c.completedCount > 0)
                .slice(0, 12)
                .map((c) => {
                  const pct = Math.min(100, Math.round((c.completedCount / c.totalCount) * 100));
                  const split = getSplitPlanById(c.splitId);
                  return (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {c.sessionDate}
                        </p>
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {split.shortName} Routine
                        </p>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        <p className="font-bold text-teal-600 dark:text-teal-400">
                          {c.completedCount}/{c.totalCount} done
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">{pct}%</p>
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Weightlifting &amp; Gym Exercise Logs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track progressive overload across sets, reps, weights &amp; cooldowns
              </p>
            </div>
            <Dumbbell className="h-4 w-4 text-[#F94C10]" />
          </div>

          {strengthLogs.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Tap Weight / Sets on any exercise inside the Routine tab to record your lifts.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {strengthLogs.slice(0, 20).map((item) => {
                const isConfirming = confirmDeleteStrengthId === item.id;
                const summaryParts = [
                  item.sets && item.reps ? `${item.sets} × ${item.reps}` : null,
                  item.weightKg !== undefined ? `${item.weightKg} kg` : null,
                  item.durationMin !== undefined ? `${item.durationMin} min` : null,
                ].filter(Boolean);

                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {item.sessionDate}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-semibold text-[#F94C10]">
                          {ROUTINE_PHASE_META[item.phase].label.replace(/^\d+\.\s*/, '')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {item.exerciseName}
                      </p>
                      {summaryParts.length > 0 && (
                        <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                          {summaryParts.join(' · ')}
                        </p>
                      )}
                      {item.notes && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    {onDeleteStrengthLog && (
                      <div className="shrink-0">
                        {isConfirming ? (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteStrengthLog(item.id);
                              setConfirmDeleteStrengthId(null);
                            }}
                            className="min-h-[36px] rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStrengthId(item.id)}
                            aria-label="Delete strength log"
                            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
