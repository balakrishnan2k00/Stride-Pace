import React, {useState} from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  Camera,
  Flame,
  ListChecks,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  CONSOLE_PHOTOS,
  formatLocalDateKey,
  MACHINE_META,
} from '../data/machineSpecs';
import {
  MachineLog,
  MachineLogInput,
  MachineType,
  OwnerTargets,
  ReminderSettings,
} from '../types/gym';
import {
  computeSessionEfficiency,
  formatMinutesLabel,
  getDailyTotals,
  getMachinePersonalRecords,
  parseTimeDisplayToSecondsSafe,
} from './logHelpers';
import {DateScroller} from './DateScroller';
import {HabitMilestoneCard} from './HabitMilestoneCard';
import {MachineConsoleForm} from './MachineConsoleForm';
import {ProgressRing} from './ProgressRing';

interface LogViewProps {
  logs: MachineLog[];
  loadingLogs: boolean;
  targets: OwnerTargets;
  selectedDate: string;
  weekOffset: number;
  streakDays: number;
  extraActiveDates?: string[];
  routineCompletedCount?: number;
  routineTotalCount?: number;
  reminderSettings: ReminderSettings;
  isPushActive: boolean;
  editingLog: MachineLog | null;
  prefillPreset: Omit<MachineLogInput, 'sessionDate'> | null;
  requestedMachine?: MachineType | null;
  onSelectDate: (dateKey: string) => void;
  onChangeWeek: (delta: number) => void;
  onCreateLog: (payload: MachineLogInput) => Promise<void>;
  onUpdateLog: (logId: string, payload: MachineLogInput) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onStartEditLog: (log: MachineLog) => void;
  onCancelEditLog: () => void;
  onOpenConsolePhotos: () => void;
  onImportPhotoSessions: () => Promise<number>;
  onOpenRemindersTab: () => void;
  onOpenRoutineTab: () => void;
}

export const LogView: React.FC<LogViewProps> = ({
  logs,
  loadingLogs,
  targets,
  selectedDate,
  weekOffset,
  streakDays,
  extraActiveDates = [],
  routineCompletedCount = 0,
  routineTotalCount = 0,
  reminderSettings,
  isPushActive,
  editingLog,
  prefillPreset,
  requestedMachine,
  onSelectDate,
  onChangeWeek,
  onCreateLog,
  onUpdateLog,
  onDeleteLog,
  onStartEditLog,
  onCancelEditLog,
  onOpenConsolePhotos,
  onImportPhotoSessions,
  onOpenRemindersTab,
  onOpenRoutineTab,
}) => {
  const [importingPhotos, setImportingPhotos] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [prBanner, setPrBanner] = useState<string | null>(null);

  const todayKey = formatLocalDateKey(new Date());
  const isToday = selectedDate === todayKey;
  const daily = getDailyTotals(logs, selectedDate, targets);
  const dayLogs = logs.filter((l) => l.sessionDate === selectedDate);
  const nextEnabledSlot = reminderSettings.slots.find((s) => s.enabled);

  const hasImportedAllPhotos = CONSOLE_PHOTOS.filter((p) => Boolean(p.preset)).every((ref) =>
    logs.some(
      (l) =>
        l.source === 'photo-import' &&
        l.machineType === ref.preset!.machineType &&
        l.timeDisplay === ref.preset!.timeDisplay &&
        l.distanceKm === ref.preset!.distanceKm
    )
  );

  const selectedDateLabel = (() => {
    if (isToday) return 'Today';
    const [y, m, d] = selectedDate.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(parsed);
  })();

  const handleImportPhotos = async () => {
    setImportingPhotos(true);
    setImportFeedback(null);
    try {
      const count = await onImportPhotoSessions();
      setImportFeedback(
        count > 0
          ? `Added ${count} session${count > 1 ? 's' : ''} from your console photos to today.`
          : 'All 3 console photo sessions are already in your log.'
      );
      onSelectDate(todayKey);
    } catch (err: unknown) {
      setImportFeedback(err instanceof Error ? err.message : 'Unable to import photo sessions.');
    } finally {
      setImportingPhotos(false);
    }
  };

  const handleFormSubmit = async (payload: MachineLogInput) => {
    if (editingLog) {
      await onUpdateLog(editingLog.id, payload);
      onCancelEditLog();
      return;
    }

    const prevPr = getMachinePersonalRecords(logs, payload.machineType);
    const newSeconds = parseTimeDisplayToSecondsSafe(payload.timeDisplay);
    await onCreateLog(payload);

    if (prevPr) {
      const beaten: string[] = [];
      if (newSeconds > prevPr.longestDurationSec) beaten.push('Longest Time');
      if (payload.distanceKm > prevPr.farthestDistanceKm) beaten.push('Farthest Distance');
      if (payload.caloriesKcal > prevPr.maxCaloriesKcal) beaten.push('Max Calories');
      if (beaten.length > 0) {
        setPrBanner(
          `New ${MACHINE_META[payload.machineType].shortName} Personal Best: ${beaten.join(' & ')}!`
        );
        window.setTimeout(() => setPrBanner(null), 6000);
      }
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left column: Daily Target Ring, 21-Day+ Habit Grid, Date Scroller, Console Photos */}
      <div className="space-y-4 lg:col-span-5">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {selectedDateLabel} · Cardio Summary
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {daily.sessionCount} {daily.sessionCount === 1 ? 'Session' : 'Sessions'}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                  <Flame className="h-4 w-4 text-[#F94C10]" />
                  {streakDays} day streak
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onOpenRemindersTab}
                  className="inline-flex items-center gap-1.5 font-medium text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
                >
                  <Bell className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  {reminderSettings.enabled && nextEnabledSlot
                    ? `${isPushActive ? 'Push' : 'Reminder'} ${nextEnabledSlot.time}`
                    : 'Set daily alert'}
                </button>
              </div>
            </div>

            <ProgressRing
              percent={daily.percent}
              size={94}
              strokeWidth={9}
              label={`${daily.percent}% daily cardio targets`}
            >
              <span className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {daily.percent}%
              </span>
            </ProgressRing>
          </div>

          <div className="mt-5 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-4 dark:divide-slate-800 dark:border-slate-800">
            <div className="pr-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Distance</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {daily.distanceKm.toFixed(2)} km
              </p>
              <p className="text-[11px] tabular-nums text-slate-400">
                of {targets.dailyDistanceTargetKm} km
              </p>
            </div>
            <div className="px-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Time</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatMinutesLabel(daily.durationSeconds)}
              </p>
              <p className="text-[11px] tabular-nums text-slate-400">
                of {targets.dailyMinutesTarget}m
              </p>
            </div>
            <div className="pl-3">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Calories</p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {daily.caloriesKcal} kcal
              </p>
              <p className="text-[11px] tabular-nums text-slate-400">
                of {targets.dailyCaloriesTarget}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <ListChecks className="h-4 w-4 shrink-0 text-[#F94C10]" />
              <span className="truncate font-semibold">
                {routineTotalCount > 0
                  ? `Gym Routine · ${routineCompletedCount}/${routineTotalCount} checked`
                  : 'Warm-up, Weightlifting, Cardio & Ending'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenRoutineTab}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-white dark:text-slate-900"
            >
              <span>Open Routine</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        <HabitMilestoneCard
          logs={logs}
          targets={targets}
          streakDays={streakDays}
          selectedDate={selectedDate}
          extraActiveDates={extraActiveDates}
          onSelectDate={onSelectDate}
        />

        <DateScroller
          selectedDate={selectedDate}
          weekOffset={weekOffset}
          onSelectDate={onSelectDate}
          onChangeWeek={onChangeWeek}
          logs={logs}
          targets={targets}
          extraActiveDates={extraActiveDates}
        />

        {/* Console Calibration Photo Reference & Quick Import */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Your 2 Gym Machine Consoles
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Cross-Trainer (Hand &amp; Leg) · Turbuster Treadmill
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenConsolePhotos}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Inspect</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenConsolePhotos}
              className="group overflow-hidden rounded-2xl border border-slate-200 text-left dark:border-slate-800"
            >
              <img
                src={CONSOLE_PHOTOS[0].imagePath}
                alt="Cross-Trainer Console"
                className="h-24 w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="bg-slate-50 px-2.5 py-2 dark:bg-slate-950">
                <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                  Cross-Trainer
                </p>
                <p className="truncate font-mono text-[10px] tabular-nums text-slate-500">
                  48:43 · 3.52 · 74 kcal
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenConsolePhotos}
              className="group overflow-hidden rounded-2xl border border-slate-200 text-left dark:border-slate-800"
            >
              <img
                src={CONSOLE_PHOTOS[2].imagePath}
                alt="Turbuster Treadmill Console"
                className="h-24 w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="bg-slate-50 px-2.5 py-2 dark:bg-slate-950">
                <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                  Turbuster Treadmill
                </p>
                <p className="truncate font-mono text-[10px] tabular-nums text-slate-500">
                  20:23 · 1.30 km · 84.0 kcal
                </p>
              </div>
            </button>
          </div>

          {!hasImportedAllPhotos && (
            <button
              type="button"
              onClick={handleImportPhotos}
              disabled={importingPhotos}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {importingPhotos
                ? 'Importing Photo Readings...'
                : 'Import 3 Sessions from Uploaded Photos'}
            </button>
          )}

          {importFeedback && (
            <p className="mt-2.5 text-xs font-medium text-teal-700 dark:text-teal-400">
              {importFeedback}
            </p>
          )}
        </section>
      </div>

      {/* Right column: Machine Console Entry Form + Selected Day Sessions */}
      <div className="space-y-4 lg:col-span-7">
        {prBanner && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/80 dark:text-amber-200"
          >
            <Award className="h-5 w-5 shrink-0 text-[#F94C10]" />
            <span>{prBanner}</span>
          </div>
        )}

        <MachineConsoleForm
          selectedDate={selectedDate}
          logs={logs}
          editingLog={editingLog}
          prefillPreset={prefillPreset}
          requestedMachine={requestedMachine}
          onCancelEdit={onCancelEditLog}
          onOpenConsolePhotos={onOpenConsolePhotos}
          onSubmit={handleFormSubmit}
        />

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Sessions on {selectedDateLabel}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {dayLogs.length === 0
                  ? 'No machine sessions recorded for this date yet'
                  : `${dayLogs.length} workout${dayLogs.length > 1 ? 's' : ''} synced to your private cloud log`}
              </p>
            </div>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>

          {loadingLogs ? (
            <div className="mt-4 space-y-2.5">
              <div className="h-14 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
              <div className="h-14 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            </div>
          ) : dayLogs.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Use the console form above to log your Cross-Trainer or Turbuster Treadmill readings.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {dayLogs.map((entry) => {
                const isConfirming = confirmDeleteId === entry.id;
                const eff = computeSessionEfficiency(
                  entry.durationSeconds,
                  entry.distanceKm,
                  entry.caloriesKcal
                );
                const detailParts =
                  entry.machineType === 'elliptical'
                    ? [
                        entry.resistanceMode ? `Mode ${entry.resistanceMode}` : null,
                        entry.rpm !== undefined ? `${entry.rpm} RPM` : null,
                        entry.watt !== undefined ? `${entry.watt} W` : null,
                        entry.speedKmh !== undefined ? `${entry.speedKmh.toFixed(1)} km/h` : null,
                        entry.pulseBpm !== undefined ? `${entry.pulseBpm} bpm` : null,
                        `${eff.kcalPerMin} kcal/min`,
                        eff.paceFormatted,
                      ]
                    : [
                        entry.inclinePct !== undefined ? `Incline ${entry.inclinePct}%` : null,
                        entry.speedKmh !== undefined ? `${entry.speedKmh.toFixed(1)} km/h` : null,
                        entry.heartRateBpm !== undefined ? `${entry.heartRateBpm} bpm` : null,
                        `${eff.kcalPerMin} kcal/min`,
                        eff.paceFormatted,
                      ];
                const filteredDetails = detailParts.filter(Boolean).join(' · ');

                return (
                  <li key={entry.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className={`text-xs font-bold ${
                              entry.machineType === 'elliptical'
                                ? 'text-[#F94C10]'
                                : 'text-teal-600 dark:text-teal-400'
                            }`}
                          >
                            {MACHINE_META[entry.machineType].shortName}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                            {entry.timeDisplay}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {entry.distanceKm.toFixed(2)} km
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {entry.caloriesKcal} kcal
                          </span>
                        </div>

                        {filteredDetails && (
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {filteredDetails}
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
                          onClick={() => onStartEditLog(entry)}
                          aria-label="Edit workout session"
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
                            aria-label="Delete workout session"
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
    </div>
  );
};
