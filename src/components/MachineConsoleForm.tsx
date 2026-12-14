import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  History,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import {
  CONSOLE_BOUNDS,
  formatSecondsToTime,
  MACHINE_META,
  parseTimeDisplayToSeconds,
} from '../data/machineSpecs';
import {MachineLog, MachineLogInput, MachineType} from '../types/gym';
import {computeSessionEfficiency} from '../utils/gymStats';

interface MachineConsoleFormProps {
  selectedDate: string;
  logs: MachineLog[];
  editingLog?: MachineLog | null;
  prefillPreset?: Omit<MachineLogInput, 'sessionDate'> | null;
  requestedMachine?: MachineType | null;
  onCancelEdit?: () => void;
  onOpenConsolePhotos: () => void;
  onSubmit: (payload: MachineLogInput) => Promise<void>;
}

const RESISTANCE_PRESETS = ['P', '4', '8', '12', '16'];
const TURBUSTER_INCLINE_KEYS = [0, 3, 6, 9, 12, 15];
const TURBUSTER_SPEED_KEYS = [1.0, 3.0, 6.0, 9.0, 12.0, 15.0];

export const MachineConsoleForm: React.FC<MachineConsoleFormProps> = ({
  selectedDate,
  logs,
  editingLog,
  prefillPreset,
  requestedMachine,
  onCancelEdit,
  onOpenConsolePhotos,
  onSubmit,
}) => {
  const [machineType, setMachineType] = useState<MachineType>('elliptical');
  const [sessionDate, setSessionDate] = useState<string>(selectedDate);

  // Shared console metrics
  const [timeInput, setTimeInput] = useState<string>('');
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [caloriesInput, setCaloriesInput] = useState<string>('');
  const [speedInput, setSpeedInput] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Cross-Trainer (Elliptical) metrics
  const [rpmInput, setRpmInput] = useState<string>('0');
  const [resistanceInput, setResistanceInput] = useState<string>('P');
  const [wattInput, setWattInput] = useState<string>('0');
  const [pulseInput, setPulseInput] = useState<string>('');

  // Turbuster Treadmill metrics
  const [inclineInput, setInclineInput] = useState<string>('0');
  const [heartRateInput, setHeartRateInput] = useState<string>('');

  // Live Gym Timer helper
  const [showTimer, setShowTimer] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  useEffect(() => {
    if (!editingLog) {
      setSessionDate(selectedDate);
    }
  }, [selectedDate, editingLog]);

  useEffect(() => {
    if (requestedMachine && !editingLog) {
      setMachineType(requestedMachine);
    }
  }, [requestedMachine, editingLog]);

  useEffect(() => {
    if (!editingLog) return;
    setMachineType(editingLog.machineType);
    setSessionDate(editingLog.sessionDate);
    setTimeInput(editingLog.timeDisplay);
    setDistanceInput(String(editingLog.distanceKm));
    setCaloriesInput(String(editingLog.caloriesKcal));
    setSpeedInput(editingLog.speedKmh !== undefined ? String(editingLog.speedKmh) : '');
    setNotes(editingLog.notes || '');
    setRpmInput(editingLog.rpm !== undefined ? String(editingLog.rpm) : '0');
    setResistanceInput(editingLog.resistanceMode || 'P');
    setWattInput(editingLog.watt !== undefined ? String(editingLog.watt) : '0');
    setPulseInput(editingLog.pulseBpm !== undefined ? String(editingLog.pulseBpm) : '');
    setInclineInput(editingLog.inclinePct !== undefined ? String(editingLog.inclinePct) : '0');
    setHeartRateInput(
      editingLog.heartRateBpm !== undefined ? String(editingLog.heartRateBpm) : ''
    );
    setErrorMsg(null);
  }, [editingLog]);

  useEffect(() => {
    if (!prefillPreset) return;
    setMachineType(prefillPreset.machineType);
    setTimeInput(prefillPreset.timeDisplay);
    setDistanceInput(String(prefillPreset.distanceKm));
    setCaloriesInput(String(prefillPreset.caloriesKcal));
    setSpeedInput(prefillPreset.speedKmh !== undefined ? String(prefillPreset.speedKmh) : '');
    setNotes(prefillPreset.notes || '');
    setRpmInput(prefillPreset.rpm !== undefined ? String(prefillPreset.rpm) : '0');
    setResistanceInput(prefillPreset.resistanceMode || 'P');
    setWattInput(prefillPreset.watt !== undefined ? String(prefillPreset.watt) : '0');
    setPulseInput(prefillPreset.pulseBpm !== undefined ? String(prefillPreset.pulseBpm) : '');
    setInclineInput(
      prefillPreset.inclinePct !== undefined ? String(prefillPreset.inclinePct) : '0'
    );
    setHeartRateInput(
      prefillPreset.heartRateBpm !== undefined ? String(prefillPreset.heartRateBpm) : ''
    );
    setErrorMsg(null);
  }, [prefillPreset]);

  const lastSessionForMachine = useMemo(
    () => logs.find((l) => l.machineType === machineType) || null,
    [logs, machineType]
  );

  const handleLoadLastSession = () => {
    if (!lastSessionForMachine) return;
    setTimeInput(lastSessionForMachine.timeDisplay);
    setDistanceInput(String(lastSessionForMachine.distanceKm));
    setCaloriesInput(String(lastSessionForMachine.caloriesKcal));
    setSpeedInput(
      lastSessionForMachine.speedKmh !== undefined ? String(lastSessionForMachine.speedKmh) : ''
    );
    setRpmInput(lastSessionForMachine.rpm !== undefined ? String(lastSessionForMachine.rpm) : '0');
    setResistanceInput(lastSessionForMachine.resistanceMode || 'P');
    setWattInput(
      lastSessionForMachine.watt !== undefined ? String(lastSessionForMachine.watt) : '0'
    );
    setPulseInput(
      lastSessionForMachine.pulseBpm !== undefined ? String(lastSessionForMachine.pulseBpm) : ''
    );
    setInclineInput(
      lastSessionForMachine.inclinePct !== undefined
        ? String(lastSessionForMachine.inclinePct)
        : '0'
    );
    setHeartRateInput(
      lastSessionForMachine.heartRateBpm !== undefined
        ? String(lastSessionForMachine.heartRateBpm)
        : ''
    );
    setNotes('');
    setErrorMsg(null);
  };

  const resetForm = () => {
    setTimeInput('');
    setDistanceInput('');
    setCaloriesInput('');
    setSpeedInput('');
    setNotes('');
    setRpmInput('0');
    setResistanceInput('P');
    setWattInput('0');
    setPulseInput('');
    setInclineInput('0');
    setHeartRateInput('');
    setErrorMsg(null);
  };

  const handleBlurTime = () => {
    const parsed = parseTimeDisplayToSeconds(timeInput);
    if (parsed) {
      setTimeInput(parsed.normalized);
    }
  };

  const liveEfficiency = useMemo(() => {
    const parsed = parseTimeDisplayToSeconds(timeInput);
    const dist = Number(distanceInput);
    const cal = Number(caloriesInput);
    if (!parsed || !Number.isFinite(dist) || !Number.isFinite(cal)) {
      return null;
    }
    return computeSessionEfficiency(parsed.seconds, dist, cal);
  }, [timeInput, distanceInput, caloriesInput]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(null);

    const parsedTime = parseTimeDisplayToSeconds(timeInput);
    if (!parsedTime) {
      setErrorMsg('Enter console TIME as MM:SS (e.g., 48:43 or 20:23).');
      return;
    }

    const dist = Number(distanceInput);
    const cal = Number(caloriesInput);
    if (
      !distanceInput.trim() ||
      !Number.isFinite(dist) ||
      dist < 0 ||
      dist > CONSOLE_BOUNDS.maxDistanceKm
    ) {
      setErrorMsg(`Enter a valid DISTANCE between 0 and ${CONSOLE_BOUNDS.maxDistanceKm}.`);
      return;
    }
    if (
      !caloriesInput.trim() ||
      !Number.isFinite(cal) ||
      cal < 0 ||
      cal > CONSOLE_BOUNDS.maxCaloriesKcal
    ) {
      setErrorMsg(`Enter valid CALORIES between 0 and ${CONSOLE_BOUNDS.maxCaloriesKcal}.`);
      return;
    }

    const payload: MachineLogInput = {
      machineType,
      sessionDate,
      timeDisplay: parsedTime.normalized,
      distanceKm: dist,
      caloriesKcal: cal,
      notes: notes.trim() ? notes.trim().slice(0, CONSOLE_BOUNDS.maxNotesLength) : undefined,
      source: prefillPreset?.source || 'manual',
    };

    if (machineType === 'elliptical') {
      if (rpmInput.trim() !== '') {
        const rpmVal = Number(rpmInput);
        if (!Number.isFinite(rpmVal) || rpmVal < 0 || rpmVal > CONSOLE_BOUNDS.maxRpm) {
          setErrorMsg(`RPM must be between 0 and ${CONSOLE_BOUNDS.maxRpm}.`);
          return;
        }
        payload.rpm = rpmVal;
      }
      if (resistanceInput.trim() !== '') {
        payload.resistanceMode = resistanceInput
          .trim()
          .slice(0, CONSOLE_BOUNDS.maxResistanceLength);
      }
      if (wattInput.trim() !== '') {
        const wattVal = Number(wattInput);
        if (!Number.isFinite(wattVal) || wattVal < 0 || wattVal > CONSOLE_BOUNDS.maxWatt) {
          setErrorMsg(`Watt must be between 0 and ${CONSOLE_BOUNDS.maxWatt}.`);
          return;
        }
        payload.watt = wattVal;
      }
      if (speedInput.trim() !== '') {
        const spdVal = Number(speedInput);
        if (!Number.isFinite(spdVal) || spdVal < 0 || spdVal > CONSOLE_BOUNDS.maxSpeedKmh) {
          setErrorMsg(`Speed must be between 0 and ${CONSOLE_BOUNDS.maxSpeedKmh} km/h.`);
          return;
        }
        payload.speedKmh = spdVal;
      }
      if (pulseInput.trim() !== '') {
        const pulseVal = Number(pulseInput);
        if (
          !Number.isFinite(pulseVal) ||
          pulseVal < 0 ||
          pulseVal > CONSOLE_BOUNDS.maxHeartRate
        ) {
          setErrorMsg(`Pulse must be between 0 and ${CONSOLE_BOUNDS.maxHeartRate} bpm.`);
          return;
        }
        payload.pulseBpm = pulseVal;
      }
    } else {
      if (inclineInput.trim() !== '') {
        const incVal = Number(inclineInput);
        if (!Number.isFinite(incVal) || incVal < 0 || incVal > CONSOLE_BOUNDS.maxInclinePct) {
          setErrorMsg(`Incline % must be between 0 and ${CONSOLE_BOUNDS.maxInclinePct}.`);
          return;
        }
        payload.inclinePct = incVal;
      }
      if (speedInput.trim() !== '') {
        const spdVal = Number(speedInput);
        if (!Number.isFinite(spdVal) || spdVal < 0 || spdVal > CONSOLE_BOUNDS.maxSpeedKmh) {
          setErrorMsg(`Speed must be between 0 and ${CONSOLE_BOUNDS.maxSpeedKmh} km/h.`);
          return;
        }
        payload.speedKmh = spdVal;
      }
      if (heartRateInput.trim() !== '') {
        const hrVal = Number(heartRateInput);
        if (!Number.isFinite(hrVal) || hrVal < 0 || hrVal > CONSOLE_BOUNDS.maxHeartRate) {
          setErrorMsg(`Heart Rate must be between 0 and ${CONSOLE_BOUNDS.maxHeartRate} bpm.`);
          return;
        }
        payload.heartRateBpm = hrVal;
      }
    }

    setSaving(true);
    try {
      await onSubmit(payload);
      if (!editingLog) {
        resetForm();
        setSavedNotice(`${MACHINE_META[machineType].shortName} session saved.`);
        window.setTimeout(() => setSavedNotice(null), 3500);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save workout session.');
    } finally {
      setSaving(false);
    }
  };

  const ledTime = timeInput.trim() || '00:00';
  const ledDist = distanceInput.trim() ? Number(distanceInput).toFixed(2) : '0.00';
  const ledCal = caloriesInput.trim()
    ? machineType === 'treadmill'
      ? Number(caloriesInput).toFixed(1)
      : String(Math.round(Number(caloriesInput)))
    : machineType === 'treadmill'
      ? '0.0'
      : '0';

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {editingLog ? 'Edit Machine Session' : 'Log Gym Machine Session'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter readings directly from your machine’s LED calibration screen
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editingLog && lastSessionForMachine && (
            <button
              type="button"
              onClick={handleLoadLastSession}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <History className="h-3.5 w-3.5" />
              <span>Repeat Last</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTimer((prev) => !prev)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition whitespace-nowrap ${
              showTimer || timerRunning
                ? 'border-[#F94C10] bg-[#F94C10]/10 text-[#F94C10]'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{timerRunning ? formatSecondsToTime(timerSeconds) : 'Gym Timer'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenConsolePhotos}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Photos</span>
          </button>
        </div>
      </div>

      {/* Collapsible Live Workout Timer */}
      {showTimer && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Live Session Stopwatch
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatSecondsToTime(timerSeconds)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{timerRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              aria-label="Reset stopwatch"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {timerSeconds > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTimeInput(formatSecondsToTime(timerSeconds));
                  setTimerRunning(false);
                }}
                className="min-h-[40px] rounded-xl bg-[#F94C10] px-3 text-xs font-semibold text-white hover:bg-[#e1410b]"
              >
                Use Time
              </button>
            )}
          </div>
        </div>
      )}

      {/* Strictly Two Machines Switcher */}
      <div
        role="tablist"
        aria-label="Select gym machine"
        className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800/80"
      >
        {(['elliptical', 'treadmill'] as const).map((type) => {
          const active = machineType === type;
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMachineType(type);
                setErrorMsg(null);
              }}
              className={`min-h-[48px] rounded-xl px-3 py-2 text-left transition ${
                active
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <span className="block font-display text-xs font-bold sm:text-sm">
                {MACHINE_META[type].shortName}
              </span>
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                {MACHINE_META[type].subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Hardware-faithful LED Readout Preview */}
      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950 p-4 text-slate-100">
        {machineType === 'elliptical' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="font-mono text-xl font-semibold tracking-wider tabular-nums text-rose-500 sm:text-2xl">
                  {rpmInput || '0'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">RPM</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tracking-wider tabular-nums text-rose-500 sm:text-2xl">
                  {ledTime}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">TIME</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tracking-wider tabular-nums text-rose-500 sm:text-2xl">
                  {resistanceInput || 'P'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">
                  RESISTANCE / P
                </p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 border-t border-slate-800 pt-3 text-center">
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {ledDist}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">DISTANCE</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {ledCal}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">CALORIES</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {wattInput || '0'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">WATT</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {speedInput ? Number(speedInput).toFixed(1) : '0.0'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">SPEED</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-widest text-slate-400">
              <span>TURBUSTER CONSOLE</span>
              <span className="font-mono tabular-nums">{sessionDate}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-slate-800 pb-3 text-center">
              <div>
                <p className="font-mono text-2xl font-semibold tracking-wider tabular-nums text-rose-500">
                  {inclineInput || '0'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">INCLINE %</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold tracking-wider tabular-nums text-rose-500">
                  {speedInput ? Number(speedInput).toFixed(1) : '1.0'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">
                  SPEED km/h
                </p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {ledCal}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">CALORIES</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {ledDist}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">
                  DISTANCE km
                </p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {heartRateInput || 'Hr'}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">
                  HEART RATE
                </p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold tabular-nums text-rose-500">
                  {ledTime}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400">TIME</p>
              </div>
            </div>
          </div>
        )}

        {liveEfficiency && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-slate-800 pt-2.5 font-mono text-[11px] tabular-nums text-slate-300">
            <span>Avg speed {liveEfficiency.avgSpeedKmh.toFixed(1)} km/h</span>
            {liveEfficiency.paceFormatted && (
              <>
                <span aria-hidden="true">·</span>
                <span>Pace {liveEfficiency.paceFormatted}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Burn {liveEfficiency.kcalPerMin} kcal/min</span>
          </div>
        )}
      </div>

      {/* Console Input Form */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-date"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Workout Date
            </label>
            <input
              id="session-date"
              type="date"
              required
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="console-time"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Console TIME (MM:SS)
            </label>
            <input
              id="console-time"
              type="text"
              inputMode="numeric"
              required
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              onBlur={handleBlurTime}
              placeholder={machineType === 'elliptical' ? '48:43' : '20:23'}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="console-distance"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              DISTANCE (km)
            </label>
            <input
              id="console-distance"
              type="number"
              step="0.01"
              min="0"
              max={CONSOLE_BOUNDS.maxDistanceKm}
              required
              value={distanceInput}
              onChange={(e) => setDistanceInput(e.target.value)}
              placeholder={machineType === 'elliptical' ? '3.52' : '1.30'}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="console-calories"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              CALORIES (kcal)
            </label>
            <input
              id="console-calories"
              type="number"
              step={machineType === 'treadmill' ? '0.1' : '1'}
              min="0"
              max={CONSOLE_BOUNDS.maxCaloriesKcal}
              required
              value={caloriesInput}
              onChange={(e) => setCaloriesInput(e.target.value)}
              placeholder={machineType === 'elliptical' ? '74' : '84.0'}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {machineType === 'elliptical' ? (
          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="elliptical-rpm"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  RPM
                </label>
                <input
                  id="elliptical-rpm"
                  type="number"
                  min="0"
                  max={CONSOLE_BOUNDS.maxRpm}
                  value={rpmInput}
                  onChange={(e) => setRpmInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="elliptical-resistance"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  RES / MODE
                </label>
                <input
                  id="elliptical-resistance"
                  type="text"
                  maxLength={CONSOLE_BOUNDS.maxResistanceLength}
                  value={resistanceInput}
                  onChange={(e) => setResistanceInput(e.target.value)}
                  placeholder="P"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="elliptical-watt"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  WATT
                </label>
                <input
                  id="elliptical-watt"
                  type="number"
                  min="0"
                  max={CONSOLE_BOUNDS.maxWatt}
                  value={wattInput}
                  onChange={(e) => setWattInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="elliptical-speed"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  SPEED
                </label>
                <input
                  id="elliptical-speed"
                  type="number"
                  step="0.1"
                  min="0"
                  max={CONSOLE_BOUNDS.maxSpeedKmh}
                  value={speedInput}
                  onChange={(e) => setSpeedInput(e.target.value)}
                  placeholder="0.0"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Resistance quick set:
                </span>
                {RESISTANCE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setResistanceInput(preset)}
                    className={`min-h-[36px] min-w-[36px] rounded-lg px-2.5 font-mono text-xs font-semibold transition ${
                      resistanceInput === preset
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="elliptical-pulse"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  PULSE (opt):
                </label>
                <input
                  id="elliptical-pulse"
                  type="number"
                  min="0"
                  max={CONSOLE_BOUNDS.maxHeartRate}
                  value={pulseInput}
                  onChange={(e) => setPulseInput(e.target.value)}
                  placeholder="bpm"
                  className="min-h-[40px] w-24 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="treadmill-incline"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  INCLINE %
                </label>
                <input
                  id="treadmill-incline"
                  type="number"
                  step="0.5"
                  min="0"
                  max={CONSOLE_BOUNDS.maxInclinePct}
                  value={inclineInput}
                  onChange={(e) => setInclineInput(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="treadmill-speed"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  SPEED (km/h)
                </label>
                <input
                  id="treadmill-speed"
                  type="number"
                  step="0.1"
                  min="0"
                  max={CONSOLE_BOUNDS.maxSpeedKmh}
                  value={speedInput}
                  onChange={(e) => setSpeedInput(e.target.value)}
                  placeholder="1.0"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="treadmill-hr"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  HEART RATE (bpm, opt)
                </label>
                <input
                  id="treadmill-hr"
                  type="number"
                  min="0"
                  max={CONSOLE_BOUNDS.maxHeartRate}
                  value={heartRateInput}
                  onChange={(e) => setHeartRateInput(e.target.value)}
                  placeholder="Hr"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Incline keys:
                </span>
                {TURBUSTER_INCLINE_KEYS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setInclineInput(String(val))}
                    className={`min-h-[36px] min-w-[36px] rounded-lg px-2.5 font-mono text-xs font-semibold tabular-nums transition ${
                      Number(inclineInput) === val
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {val}%
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Speed keys:
                </span>
                {TURBUSTER_SPEED_KEYS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSpeedInput(val.toFixed(1))}
                    className={`min-h-[36px] min-w-[36px] rounded-lg px-2.5 font-mono text-xs font-semibold tabular-nums transition ${
                      Number(speedInput) === val
                        ? 'bg-teal-600 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {val.toFixed(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="session-notes"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
          >
            Session Note (optional)
          </label>
          <input
            id="session-notes"
            type="text"
            maxLength={CONSOLE_BOUNDS.maxNotesLength}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Steady warm-up or felt strong on level P"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {errorMsg}
          </p>
        )}

        {savedNotice && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-800 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-200"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F94C10] px-5 text-sm font-semibold text-white transition hover:bg-[#e1410b] active:scale-[0.98] disabled:opacity-60"
          >
            <span>
              {saving
                ? 'Saving...'
                : editingLog
                  ? 'Save Changes'
                  : `Save ${MACHINE_META[machineType].shortName} Log`}
            </span>
          </button>

          {editingLog ? (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={resetForm}
              aria-label="Reset console fields"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </section>
  );
};
