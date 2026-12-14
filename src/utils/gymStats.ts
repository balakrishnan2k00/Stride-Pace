import {addDays, formatLocalDateKey, HABIT_MILESTONE_TIERS} from '../data/machineSpecs';
import {MachineLog, MachineType, OwnerTargets} from '../types/gym';

export interface DailyTotals {
  sessionCount: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  caloriesKcal: number;
  ellipticalCount: number;
  treadmillCount: number;
  percent: number;
  completedTargets: number;
}

export function getDailyTotals(
  logs: MachineLog[],
  dateKey: string,
  targets: OwnerTargets
): DailyTotals {
  const dayLogs = logs.filter((l) => l.sessionDate === dateKey);
  const distanceKm =
    Math.round(dayLogs.reduce((sum, l) => sum + l.distanceKm, 0) * 100) / 100;
  const durationSeconds = dayLogs.reduce((sum, l) => sum + l.durationSeconds, 0);
  const durationMinutes = Math.round((durationSeconds / 60) * 10) / 10;
  const caloriesKcal =
    Math.round(dayLogs.reduce((sum, l) => sum + l.caloriesKcal, 0) * 10) / 10;

  const distRatio =
    targets.dailyDistanceTargetKm > 0
      ? Math.min(1, distanceKm / targets.dailyDistanceTargetKm)
      : 0;
  const minRatio =
    targets.dailyMinutesTarget > 0
      ? Math.min(1, durationMinutes / targets.dailyMinutesTarget)
      : 0;
  const calRatio =
    targets.dailyCaloriesTarget > 0
      ? Math.min(1, caloriesKcal / targets.dailyCaloriesTarget)
      : 0;

  const completedTargets =
    (distanceKm >= targets.dailyDistanceTargetKm ? 1 : 0) +
    (durationMinutes >= targets.dailyMinutesTarget ? 1 : 0) +
    (caloriesKcal >= targets.dailyCaloriesTarget ? 1 : 0);

  return {
    sessionCount: dayLogs.length,
    distanceKm,
    durationSeconds,
    durationMinutes,
    caloriesKcal,
    ellipticalCount: dayLogs.filter((l) => l.machineType === 'elliptical').length,
    treadmillCount: dayLogs.filter((l) => l.machineType === 'treadmill').length,
    percent: dayLogs.length === 0 ? 0 : Math.round(((distRatio + minRatio + calRatio) / 3) * 100),
    completedTargets,
  };
}

export function calculateActiveStreak(
  logs: MachineLog[],
  extraActiveDates: string[] = []
): number {
  const today = new Date();
  const todayKey = formatLocalDateKey(today);
  const activeSet = new Set([
    ...logs.map((l) => l.sessionDate),
    ...extraActiveDates,
  ]);
  const hasSessionOnDate = (key: string) => activeSet.has(key);

  const startOffset = hasSessionOnDate(todayKey) ? 0 : 1;
  let streak = 0;

  for (let i = startOffset; i < 365; i++) {
    const key = formatLocalDateKey(addDays(today, -i));
    if (hasSessionOnDate(key)) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

export function calculateBestStreak(
  logs: MachineLog[],
  extraActiveDates: string[] = []
): number {
  const uniqueDates = Array.from(
    new Set([...logs.map((l) => l.sessionDate), ...extraActiveDates])
  ).sort();
  if (uniqueDates.length === 0) return 0;

  let best = 1;
  let current = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(`${uniqueDates[i - 1]}T00:00:00`);
    const curr = new Date(`${uniqueDates[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export interface HabitProgressStats {
  totalActiveDays: number;
  habitGoalDays: number;
  nextMilestoneDays: number;
  habitPercent: number;
  bestStreak: number;
  thisWeekDays: number;
  weeklyGymDaysTarget: number;
  startDate: string | null;
  challengeGrid: {
    dayNumber: number;
    dateKey: string;
    completed: boolean;
    isToday: boolean;
    isFuture: boolean;
  }[];
}

export function getHabitProgressStats(
  logs: MachineLog[],
  targets: OwnerTargets,
  extraActiveDates: string[] = []
): HabitProgressStats {
  const uniqueDates = Array.from(
    new Set([...logs.map((l) => l.sessionDate), ...extraActiveDates])
  ).sort();
  const activeSet = new Set(uniqueDates);
  const totalActiveDays = uniqueDates.length;
  const baseGoal = Math.max(7, targets.habitGoalDays || 21);

  // If user surpasses their current goal (e.g., past Day 21), automatically show the next milestone tier
  const nextMilestoneDays =
    totalActiveDays < baseGoal
      ? baseGoal
      : HABIT_MILESTONE_TIERS.find((tier) => tier > totalActiveDays) ||
        Math.ceil((totalActiveDays + 1) / 30) * 30;

  const today = new Date();
  const todayKey = formatLocalDateKey(today);

  // Compute Monday..Sunday active days this week
  const jsDay = today.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  let thisWeekDays = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, mondayOffset + i);
    if (activeSet.has(formatLocalDateKey(d))) {
      thisWeekDays += 1;
    }
  }

  // Build N-day visual grid anchored from first logged day (or today if no logs yet)
  const gridLength = Math.min(35, baseGoal);
  const startDateStr = uniqueDates[0] || todayKey;
  const startDateObj = new Date(`${startDateStr}T00:00:00`);

  const challengeGrid = Array.from({length: gridLength}, (_, i) => {
    const cellDate = addDays(startDateObj, i);
    const cellKey = formatLocalDateKey(cellDate);
    return {
      dayNumber: i + 1,
      dateKey: cellKey,
      completed: activeSet.has(cellKey),
      isToday: cellKey === todayKey,
      isFuture: cellKey > todayKey,
    };
  });

  return {
    totalActiveDays,
    habitGoalDays: baseGoal,
    nextMilestoneDays,
    habitPercent: Math.min(100, Math.round((totalActiveDays / nextMilestoneDays) * 100)),
    bestStreak: calculateBestStreak(logs, extraActiveDates),
    thisWeekDays,
    weeklyGymDaysTarget: targets.weeklyGymDaysTarget || 5,
    startDate: uniqueDates[0] || null,
    challengeGrid,
  };
}

export function getMachineAggregateStats(logs: MachineLog[], machineType?: MachineType) {
  const scoped = machineType ? logs.filter((l) => l.machineType === machineType) : logs;
  const totalSessions = scoped.length;
  const totalSeconds = scoped.reduce((sum, l) => sum + l.durationSeconds, 0);
  const totalDistanceKm =
    Math.round(scoped.reduce((sum, l) => sum + l.distanceKm, 0) * 100) / 100;
  const totalCaloriesKcal =
    Math.round(scoped.reduce((sum, l) => sum + l.caloriesKcal, 0) * 10) / 10;

  return {
    totalSessions,
    totalSeconds,
    totalDistanceKm,
    totalCaloriesKcal,
  };
}

export interface MachinePersonalRecords {
  longestDurationSec: number;
  longestTimeDisplay: string;
  farthestDistanceKm: number;
  maxCaloriesKcal: number;
  bestBurnRateKcalPerMin: number;
  peakSpeedKmh: number;
  peakInclinePct?: number;
  peakWatt?: number;
}

export function getMachinePersonalRecords(
  logs: MachineLog[],
  machineType: MachineType
): MachinePersonalRecords | null {
  const scoped = logs.filter((l) => l.machineType === machineType);
  if (scoped.length === 0) return null;

  let longest = scoped[0];
  let farthest = scoped[0];
  let highestCal = scoped[0];
  let bestBurnRate = 0;
  let peakSpeed = 0;
  let peakIncline = 0;
  let peakWatt = 0;

  for (const item of scoped) {
    if (item.durationSeconds > longest.durationSeconds) longest = item;
    if (item.distanceKm > farthest.distanceKm) farthest = item;
    if (item.caloriesKcal > highestCal.caloriesKcal) highestCal = item;

    const mins = item.durationSeconds / 60;
    if (mins > 0) {
      const rate = item.caloriesKcal / mins;
      if (rate > bestBurnRate) bestBurnRate = rate;
    }

    const effectiveSpeed =
      item.speedKmh && item.speedKmh > 0
        ? item.speedKmh
        : item.durationSeconds > 0
          ? item.distanceKm / (item.durationSeconds / 3600)
          : 0;
    if (effectiveSpeed > peakSpeed) peakSpeed = effectiveSpeed;

    if (item.inclinePct !== undefined && item.inclinePct > peakIncline) {
      peakIncline = item.inclinePct;
    }
    if (item.watt !== undefined && item.watt > peakWatt) {
      peakWatt = item.watt;
    }
  }

  return {
    longestDurationSec: longest.durationSeconds,
    longestTimeDisplay: longest.timeDisplay,
    farthestDistanceKm: farthest.distanceKm,
    maxCaloriesKcal: highestCal.caloriesKcal,
    bestBurnRateKcalPerMin: Math.round(bestBurnRate * 10) / 10,
    peakSpeedKmh: Math.round(peakSpeed * 10) / 10,
    peakInclinePct: machineType === 'treadmill' ? peakIncline : undefined,
    peakWatt: machineType === 'elliptical' ? peakWatt : undefined,
  };
}

export function computeSessionEfficiency(durationSeconds: number, distanceKm: number, caloriesKcal: number) {
  const mins = durationSeconds / 60;
  const kcalPerMin = mins > 0 ? Math.round((caloriesKcal / mins) * 10) / 10 : 0;
  const avgSpeedKmh =
    durationSeconds > 0 ? Math.round((distanceKm / (durationSeconds / 3600)) * 10) / 10 : 0;
  const paceMinPerKm = distanceKm > 0.05 && mins > 0 ? mins / distanceKm : null;

  let paceFormatted: string | null = null;
  if (paceMinPerKm !== null && Number.isFinite(paceMinPerKm) && paceMinPerKm < 120) {
    const wholeMins = Math.floor(paceMinPerKm);
    const secs = Math.round((paceMinPerKm - wholeMins) * 60);
    paceFormatted =
      secs === 60
        ? `${wholeMins + 1}:00 /km`
        : `${wholeMins}:${String(secs).padStart(2, '0')} /km`;
  }

  return {
    kcalPerMin,
    avgSpeedKmh,
    paceFormatted,
  };
}

export function formatMinutesLabel(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
