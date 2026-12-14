import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import {getSplitPlanById, ROUTINE_PHASE_META, WORKOUT_SPLITS} from '../data/gymRoutines';
import {formatLocalDateKey} from '../data/machineSpecs';
import {
  CustomRoutineItem,
  CustomRoutineItemInput,
  MachineType,
  RoutineCheckin,
  RoutineExerciseTemplate,
  RoutinePhase,
  StrengthLog,
  StrengthLogInput,
  WorkoutSplitId,
} from '../types/gym';
import {ProgressRing} from './ProgressRing';

interface RoutineViewProps {
  selectedDate: string;
  checkins: RoutineCheckin[];
  strengthLogs: StrengthLog[];
  customItems: CustomRoutineItem[];
  loadingRoutine: boolean;
  onSelectDate: (dateKey: string) => void;
  onToggleItem: (
    sessionDate: string,
    splitId: WorkoutSplitId,
    itemId: string,
    totalCount: number
  ) => Promise<boolean>;
  onChangeSplit: (
    sessionDate: string,
    splitId: WorkoutSplitId,
    totalCount: number
  ) => Promise<void>;
  onSaveDayCheckin: (
    sessionDate: string,
    splitId: WorkoutSplitId,
    completedIds: string[],
    totalCount: number
  ) => Promise<void>;
  onSaveStrengthLog: (input: StrengthLogInput) => Promise<void>;
  onAddCustomItem: (input: CustomRoutineItemInput) => Promise<void>;
  onDeleteCustomItem: (itemId: string) => Promise<void>;
  onOpenMachineConsole: (machine: MachineType) => void;
}

const PHASES_ORDER: RoutinePhase[] = ['warmup', 'weightlifting', 'cardio', 'ending'];
const REST_PRESETS = [30, 60, 90, 120];

function playRestChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context blocks
  }
}

export const RoutineView: React.FC<RoutineViewProps> = ({
  selectedDate,
  checkins,
  strengthLogs,
  customItems,
  loadingRoutine,
  onSelectDate,
  onToggleItem,
  onChangeSplit,
  onSaveDayCheckin,
  onSaveStrengthLog,
  onAddCustomItem,
  onDeleteCustomItem,
  onOpenMachineConsole,
}) => {
  const todayKey = formatLocalDateKey(new Date());
  const dayCheckin = checkins.find((c) => c.sessionDate === selectedDate);

  const [activeSplitId, setActiveSplitId] = useState<WorkoutSplitId>(
    () => dayCheckin?.splitId || checkins[0]?.splitId || 'full-body'
  );
  const [phaseFilter, setPhaseFilter] = useState<'all' | RoutinePhase>('all');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  // Per-item draft inputs when logging sets/reps/weight/minutes
  const [draftSets, setDraftSets] = useState('3');
  const [draftReps, setDraftReps] = useState('10');
  const [draftWeight, setDraftWeight] = useState('');
  const [draftMinutes, setDraftMinutes] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  // Custom item creator state
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customPhase, setCustomPhase] = useState<RoutinePhase>('weightlifting');
  const [customPrescription, setCustomPrescription] = useState('');
  const [customWeight, setCustomWeight] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);

  // Built-in gym rest timer
  const [restDuration, setRestDuration] = useState(60);
  const [restRemaining, setRestRemaining] = useState(60);
  const [restRunning, setRestRunning] = useState(false);
  const timerIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (dayCheckin?.splitId) {
      setActiveSplitId(dayCheckin.splitId);
    }
  }, [dayCheckin?.splitId, selectedDate]);

  useEffect(() => {
    if (!restRunning) {
      if (timerIntervalRef.current) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      return;
    }
    timerIntervalRef.current = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          playRestChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerIntervalRef.current) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [restRunning]);

  const splitPlan = useMemo(() => getSplitPlanById(activeSplitId), [activeSplitId]);

  const mergedItems = useMemo<RoutineExerciseTemplate[]>(() => {
    const customForSplit: RoutineExerciseTemplate[] = customItems
      .filter((c) => c.splitId === activeSplitId)
      .map((c) => ({
        id: `custom_${c.id}`,
        phase: c.phase,
        title: c.title,
        prescription: c.prescription,
        focus: 'Custom gym item',
        defaultSets: c.defaultSets,
        defaultReps: c.defaultReps,
        defaultWeightKg: c.defaultWeightKg,
        defaultMinutes: c.defaultMinutes,
        isCustom: true,
        customDocId: c.id,
      }));
    return [...splitPlan.items, ...customForSplit];
  }, [splitPlan, customItems, activeSplitId]);

  const completedSet = useMemo(
    () => new Set(dayCheckin?.completedIds || []),
    [dayCheckin?.completedIds]
  );

  const totalCount = mergedItems.length;
  const completedCount = mergedItems.filter((item) => completedSet.has(item.id)).length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const dayStrengthMap = useMemo(() => {
    const map = new Map<string, StrengthLog>();
    for (const log of strengthLogs) {
      if (log.sessionDate === selectedDate) {
        map.set(log.exerciseId, log);
      }
    }
    return map;
  }, [strengthLogs, selectedDate]);

  const latestExerciseMap = useMemo(() => {
    const map = new Map<string, StrengthLog>();
    for (const log of strengthLogs) {
      if (!map.has(log.exerciseId)) {
        map.set(log.exerciseId, log);
      }
    }
    return map;
  }, [strengthLogs]);

  const handleSelectSplit = async (nextSplitId: WorkoutSplitId) => {
    setActiveSplitId(nextSplitId);
    setExpandedItemId(null);
    const nextPlan = getSplitPlanById(nextSplitId);
    const customCount = customItems.filter((c) => c.splitId === nextSplitId).length;
    await onChangeSplit(selectedDate, nextSplitId, nextPlan.items.length + customCount);
  };

  const handleOpenEditor = (item: RoutineExerciseTemplate) => {
    if (expandedItemId === item.id) {
      setExpandedItemId(null);
      return;
    }
    const todayLog = dayStrengthMap.get(item.id);
    const prevLog = latestExerciseMap.get(item.id);
    const ref = todayLog || prevLog;

    setDraftSets(String(ref?.sets ?? item.defaultSets ?? 3));
    setDraftReps(String(ref?.reps ?? item.defaultReps ?? 10));
    setDraftWeight(
      ref?.weightKg !== undefined
        ? String(ref.weightKg)
        : item.defaultWeightKg !== undefined
          ? String(item.defaultWeightKg)
          : ''
    );
    setDraftMinutes(
      ref?.durationMin !== undefined
        ? String(ref.durationMin)
        : item.defaultMinutes !== undefined
          ? String(item.defaultMinutes)
          : ''
    );
    setDraftNotes(todayLog?.notes || '');
    setExpandedItemId(item.id);
  };

  const handleSaveExerciseLog = async (item: RoutineExerciseTemplate) => {
    setSavingItemId(item.id);
    try {
      const isWeightPhase = item.phase === 'weightlifting';
      await onSaveStrengthLog({
        sessionDate: selectedDate,
        phase: item.phase,
        exerciseId: item.id,
        exerciseName: item.title,
        sets: isWeightPhase && draftSets ? Number(draftSets) : undefined,
        reps: isWeightPhase && draftReps ? Number(draftReps) : undefined,
        weightKg:
          isWeightPhase && draftWeight !== '' ? Number(draftWeight) : undefined,
        durationMin:
          !isWeightPhase && draftMinutes !== '' ? Number(draftMinutes) : undefined,
        notes: draftNotes.trim() || undefined,
      });

      if (!completedSet.has(item.id)) {
        await onToggleItem(selectedDate, activeSplitId, item.id, totalCount);
      }
      setExpandedItemId(null);
    } finally {
      setSavingItemId(null);
    }
  };

  const handleAddCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    setAddingCustom(true);
    try {
      const cleanWeight = customWeight.trim() !== '' ? Number(customWeight) : undefined;
      const defaultPrescription =
        customPrescription.trim() ||
        (customPhase === 'weightlifting'
          ? cleanWeight !== undefined
            ? `3 × 10 · ${cleanWeight} kg`
            : '3 × 10 reps'
          : '10 min');

      await onAddCustomItem({
        splitId: activeSplitId,
        phase: customPhase,
        title: customTitle.trim(),
        prescription: defaultPrescription,
        defaultSets: customPhase === 'weightlifting' ? 3 : undefined,
        defaultReps: customPhase === 'weightlifting' ? 10 : undefined,
        defaultWeightKg: cleanWeight,
        defaultMinutes: customPhase !== 'weightlifting' ? 10 : undefined,
      });
      setCustomTitle('');
      setCustomPrescription('');
      setCustomWeight('');
      setShowAddCustom(false);
    } finally {
      setAddingCustom(false);
    }
  };

  const startRestTimer = (seconds: number) => {
    setRestDuration(seconds);
    setRestRemaining(seconds);
    setRestRunning(true);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const selectedDateLabel = (() => {
    if (selectedDate === todayKey) return 'Today';
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date(y, m - 1, d));
  })();

  const visiblePhases = phaseFilter === 'all' ? PHASES_ORDER : [phaseFilter];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left column: Daily Checklist Summary, Split Picker, Rest Timer, Custom Add */}
      <div className="space-y-4 lg:col-span-5">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {selectedDateLabel} · Full Gym Checklist
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                {completedCount} of {totalCount} Done
              </h1>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {completedCount === 0
                  ? 'Tap checkboxes as you finish warm-up, lifts, cardio & ending'
                  : completedCount === totalCount
                    ? 'Complete workout checked off — recovery starts now!'
                    : `${totalCount - completedCount} item${totalCount - completedCount === 1 ? '' : 's'} remaining in today’s routine`}
              </p>
            </div>

            <ProgressRing
              percent={completionPct}
              size={92}
              strokeWidth={9}
              label={`${completionPct}% routine completed`}
            >
              <span className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {completionPct}%
              </span>
            </ProgressRing>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <label htmlFor="routine-date-pick" className="text-xs font-medium text-slate-500">
                Date:
              </label>
              <input
                id="routine-date-pick"
                type="date"
                max={todayKey}
                value={selectedDate}
                onChange={(e) => e.target.value && onSelectDate(e.target.value)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => void onSaveDayCheckin(selectedDate, activeSplitId, [], totalCount)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Day</span>
              </button>
            )}
          </div>
        </section>

        {/* Workout Split Picker */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Choose Today’s Gym Split
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {splitPlan.subtitle}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {WORKOUT_SPLITS.map((split) => {
              const active = split.id === activeSplitId;
              return (
                <button
                  key={split.id}
                  type="button"
                  onClick={() => void handleSelectSplit(split.id)}
                  className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#F94C10] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {split.shortName}
                </button>
              );
            })}
          </div>
        </section>

        {/* Set Rest Timer */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Between-Sets Rest Timer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quick recovery countdown for weightlifting sets
              </p>
            </div>
            <Timer className="h-4 w-4 text-slate-400" />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                restRemaining === 0
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatTimer(restRemaining)}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (restRemaining === 0) setRestRemaining(restDuration);
                  setRestRunning((prev) => !prev);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              >
                {restRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{restRunning ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestRunning(false);
                  setRestRemaining(restDuration);
                }}
                aria-label="Reset rest timer"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {REST_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRestTimer(sec)}
                className={`min-h-[36px] rounded-xl font-mono text-xs font-semibold tabular-nums transition ${
                  restDuration === sec && restRunning
                    ? 'bg-[#F94C10] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
              </button>
            ))}
          </div>
        </section>

        {/* Add Custom Exercise / Ending Item */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Customize This Routine
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add extra lifts, cardio finishers, or ending stretches
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddCustom((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-white dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Item</span>
            </button>
          </div>

          {showAddCustom && (
            <form
              onSubmit={handleAddCustomSubmit}
              className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
            >
              <div>
                <label
                  htmlFor="custom-item-title"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Exercise / Activity Name
                </label>
                <input
                  id="custom-item-title"
                  type="text"
                  required
                  maxLength={80}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Smith Machine Squat or Foam Rolling"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-item-phase"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Gym Phase
                  </label>
                  <select
                    id="custom-item-phase"
                    value={customPhase}
                    onChange={(e) => setCustomPhase(e.target.value as RoutinePhase)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="warmup">Warm-Up</option>
                    <option value="weightlifting">Weightlifting</option>
                    <option value="cardio">Cardio</option>
                    <option value="ending">Ending / Cooldown</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="custom-item-weight"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Starting Weight (kg, optional)
                  </label>
                  <input
                    id="custom-item-weight"
                    type="number"
                    step="0.5"
                    min="0"
                    max="500"
                    value={customWeight}
                    onChange={(e) => setCustomWeight(e.target.value)}
                    placeholder="e.g., 12.5"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-item-rx"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Target Sets / Time (optional)
                </label>
                <input
                  id="custom-item-rx"
                  type="text"
                  maxLength={60}
                  value={customPrescription}
                  onChange={(e) => setCustomPrescription(e.target.value)}
                  placeholder="e.g., 3 × 12 reps or 10 min steady"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  className="min-h-[40px] rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingCustom}
                  className="min-h-[40px] rounded-xl bg-[#F94C10] px-4 text-xs font-semibold text-white hover:bg-[#e1410b] disabled:opacity-60"
                >
                  {addingCustom ? 'Saving...' : 'Add to Routine'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Right column: Interactive 4-Phase Check-It-Off Workout Checklist */}
      <div className="space-y-4 lg:col-span-7">
        {/* Phase segmented filter */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-900">
          {(
            [
              {id: 'all', label: 'All Phases'},
              {id: 'warmup', label: 'Warm-Up'},
              {id: 'weightlifting', label: 'Weightlifting'},
              {id: 'cardio', label: 'Cardio'},
              {id: 'ending', label: 'Ending'},
            ] as const
          ).map((tab) => {
            const active = phaseFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPhaseFilter(tab.id)}
                className={`min-h-[40px] flex-1 rounded-xl px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loadingRoutine ? (
          <div className="space-y-3">
            <div className="h-32 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
            <div className="h-44 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        ) : (
          visiblePhases.map((phase) => {
            const phaseItems = mergedItems.filter((item) => item.phase === phase);
            if (phaseItems.length === 0) return null;
            const phaseDone = phaseItems.filter((item) => completedSet.has(item.id)).length;
            const meta = ROUTINE_PHASE_META[phase];

            return (
              <section
                key={phase}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {meta.label}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {meta.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {phase === 'weightlifting' ? (
                      <Dumbbell className="h-4 w-4 text-[#F94C10]" />
                    ) : phase === 'cardio' ? (
                      <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    ) : phase === 'ending' ? (
                      <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <Flame className="h-4 w-4 text-[#F94C10]" />
                    )}
                    <span>
                      {phaseDone}/{phaseItems.length}
                    </span>
                  </div>
                </div>

                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {phaseItems.map((item) => {
                    const checked = completedSet.has(item.id);
                    const isExpanded = expandedItemId === item.id;
                    const todayLift = dayStrengthMap.get(item.id);
                    const lastLift = latestExerciseMap.get(item.id);

                    const loggedSummary = todayLift
                      ? todayLift.sets && todayLift.reps
                        ? `Logged today: ${todayLift.sets}×${todayLift.reps}${
                            todayLift.weightKg !== undefined ? ` · ${todayLift.weightKg} kg` : ''
                          }`
                        : todayLift.durationMin
                          ? `Logged today: ${todayLift.durationMin} min`
                          : 'Logged today'
                      : lastLift
                        ? lastLift.sets && lastLift.reps
                          ? `Last: ${lastLift.sets}×${lastLift.reps}${
                              lastLift.weightKg !== undefined ? ` · ${lastLift.weightKg} kg` : ''
                            }`
                          : lastLift.durationMin
                            ? `Last: ${lastLift.durationMin} min`
                            : null
                        : null;

                    return (
                      <li key={item.id} className="py-3 first:pt-1 last:pb-1">
                        <div className="flex items-start gap-3">
                          {/* Tactile 44x44px Check-It-Off Button */}
                          <button
                            type="button"
                            onClick={() =>
                              void onToggleItem(selectedDate, activeSplitId, item.id, totalCount)
                            }
                            aria-pressed={checked}
                            aria-label={`${checked ? 'Uncheck' : 'Check off'} ${item.title}`}
                            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition active:scale-95"
                          >
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 transition ${
                                checked
                                  ? 'border-[#F94C10] bg-[#F94C10] text-white'
                                  : 'border-slate-300 bg-white text-transparent hover:border-slate-500 dark:border-slate-600 dark:bg-slate-950'
                              }`}
                            >
                              <Check className="h-4 w-4 stroke-[3]" />
                            </span>
                          </button>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void onToggleItem(selectedDate, activeSplitId, item.id, totalCount)
                                }
                                className={`text-left text-sm font-bold transition ${
                                  checked
                                    ? 'text-slate-400 line-through dark:text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {item.title}
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {item.linkedMachine && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenMachineConsole(item.linkedMachine!)}
                                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-teal-600 px-2.5 text-[11px] font-semibold text-white transition hover:bg-teal-700 whitespace-nowrap"
                                  >
                                    <span>Log Console</span>
                                    <ArrowRight className="h-3 w-3" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditor(item)}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <span>
                                    {item.phase === 'weightlifting' ? 'Weight / Sets' : 'Log Time'}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                </button>

                                {item.isCustom && item.customDocId && (
                                  <button
                                    type="button"
                                    onClick={() => void onDeleteCustomItem(item.customDocId!)}
                                    aria-label={`Remove custom item ${item.title}`}
                                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span>{item.focus}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{item.prescription}</span>
                              {loggedSummary && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono font-semibold tabular-nums text-teal-600 dark:text-teal-400">
                                    {loggedSummary}
                                  </span>
                                </>
                              )}
                            </div>

                            {isExpanded && (
                              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                                {item.phase === 'weightlifting' ? (
                                  <div className="grid grid-cols-3 gap-2.5">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                        Sets
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        max="30"
                                        value={draftSets}
                                        onChange={(e) => setDraftSets(e.target.value)}
                                        className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                        Reps
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        max="200"
                                        value={draftReps}
                                        onChange={(e) => setDraftReps(e.target.value)}
                                        className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                        Weight (kg)
                                      </label>
                                      <input
                                        type="number"
                                        step="0.5"
                                        min="0"
                                        max="500"
                                        value={draftWeight}
                                        onChange={(e) => setDraftWeight(e.target.value)}
                                        placeholder="0"
                                        className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                      Minutes Completed
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="300"
                                      value={draftMinutes}
                                      onChange={(e) => setDraftMinutes(e.target.value)}
                                      placeholder="10"
                                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                    />
                                  </div>
                                )}

                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    maxLength={200}
                                    value={draftNotes}
                                    onChange={(e) => setDraftNotes(e.target.value)}
                                    placeholder="Quick form note (optional)"
                                    className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingItemId === item.id}
                                    onClick={() => void handleSaveExerciseLog(item)}
                                    className="min-h-[40px] rounded-xl bg-[#F94C10] px-4 text-xs font-semibold text-white transition hover:bg-[#e1410b] disabled:opacity-60 whitespace-nowrap"
                                  >
                                    {savingItemId === item.id ? 'Saving...' : 'Save & Check Off'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};
