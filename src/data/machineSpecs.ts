import {
  MachineLogInput,
  MachineType,
  OwnerTargets,
  ReminderSettings,
  ReminderSlot,
} from '../types/gym';

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(base: Date, offset: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + offset);
  return next;
}

export const MACHINE_META: Record<
  MachineType,
  {
    name: string;
    shortName: string;
    subtitle: string;
    consoleLabel: string;
  }
> = {
  elliptical: {
    name: 'Cross-Trainer (Elliptical)',
    shortName: 'Cross-Trainer',
    subtitle: 'Hand & leg running machine',
    consoleLabel: 'RPM · TIME · RESISTANCE/P · DISTANCE · CALORIES · WATT · SPEED',
  },
  treadmill: {
    name: 'Turbuster Treadmill',
    shortName: 'Turbuster Treadmill',
    subtitle: 'Motorized incline & speed deck',
    consoleLabel: 'INCLINE% · SPEED km/h · CALORIES kcal · DISTANCE km · HEART RATE · TIME',
  },
};

export interface ConsolePhotoReference {
  id: string;
  machineType: MachineType;
  title: string;
  caption: string;
  imagePath: string;
  preset?: Omit<MachineLogInput, 'sessionDate'>;
}

export const CONSOLE_PHOTOS: ConsolePhotoReference[] = [
  {
    id: 'photo-elliptical-4843',
    machineType: 'elliptical',
    title: 'Cross-Trainer Session · 48:43',
    caption: 'TIME 48:43 · DIST 3.52 · CAL 74 · RPM 0 · MODE P · WATT 0 · SPD 0.0',
    imagePath: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__3__2268541d.jpeg',
    preset: {
      machineType: 'elliptical',
      timeDisplay: '48:43',
      distanceKm: 3.52,
      caloriesKcal: 74,
      rpm: 0,
      resistanceMode: 'P',
      watt: 0,
      speedKmh: 0,
      notes: 'Imported from Cross-Trainer console photo (48:43)',
      source: 'photo-import',
    },
  },
  {
    id: 'photo-elliptical-3154',
    machineType: 'elliptical',
    title: 'Cross-Trainer Session · 31:54',
    caption: 'TIME 31:54 · DIST 3.22 · CAL 64 · RPM 0 · MODE P · WATT 0 · SPD 0.0',
    imagePath: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__1__f72c84a2.jpeg',
    preset: {
      machineType: 'elliptical',
      timeDisplay: '31:54',
      distanceKm: 3.22,
      caloriesKcal: 64,
      rpm: 0,
      resistanceMode: 'P',
      watt: 0,
      speedKmh: 0,
      notes: 'Imported from Cross-Trainer console photo (31:54)',
      source: 'photo-import',
    },
  },
  {
    id: 'photo-treadmill-2023',
    machineType: 'treadmill',
    title: 'Turbuster Treadmill · 20:23',
    caption: 'INCLINE 0% · SPEED 1.0 km/h · CAL 84.0 kcal · DIST 1.30 km · TIME 20:23',
    imagePath: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM_3ed7f9d7.jpeg',
    preset: {
      machineType: 'treadmill',
      timeDisplay: '20:23',
      distanceKm: 1.3,
      caloriesKcal: 84,
      inclinePct: 0,
      speedKmh: 1.0,
      notes: 'Imported from Turbuster Treadmill console photo (20:23)',
      source: 'photo-import',
    },
  },
  {
    id: 'photo-treadmill-deck',
    machineType: 'treadmill',
    title: 'Turbuster Quick Keys',
    caption: 'Quick Incline (3, 6, 9, 12, 15) · Quick Speed (3, 6, 9, 12, 15)',
    imagePath: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.23.00_PM__2__c52f7613.jpeg',
  },
];

export const DEFAULT_OWNER_TARGETS: OwnerTargets = {
  dailyDistanceTargetKm: 5.0,
  dailyMinutesTarget: 45,
  dailyCaloriesTarget: 150,
  weeklyGymDaysTarget: 5,
  habitGoalDays: 21,
};

export const HABIT_MILESTONE_TIERS = [21, 30, 60, 90, 180, 365];

export interface GymReminderTemplate {
  id: string;
  name: string;
  description: string;
  slots: ReminderSlot[];
}

export const GYM_REMINDER_PRESETS: GymReminderTemplate[] = [
  {
    id: 'morning-gym',
    name: 'Morning Gym Routine',
    description: 'Warm-up kickoff, weightlifting + cardio log, midday hydration, evening streak guard',
    slots: [
      {
        id: 'gym-kickoff',
        label: 'Gym Warm-Up & Lifting Kickoff',
        time: '06:30',
        enabled: true,
        category: 'gym',
        note: 'Warm-up, weightlifting split, then Cross-Trainer or Treadmill',
      },
      {
        id: 'console-log',
        label: 'Check Off Routine & Log Console',
        time: '07:45',
        enabled: true,
        category: 'log',
        note: 'Check off stretches, save lift weights & machine console readings',
      },
      {
        id: 'hydration-midday',
        label: 'Hydration & Protein Recovery',
        time: '13:00',
        enabled: true,
        category: 'hydration',
        note: 'Refill water and stretch after your morning gym workout',
      },
      {
        id: 'streak-guard',
        label: '21-Day Habit Streak Guard',
        time: '20:30',
        enabled: true,
        category: 'streak',
        note: 'Evening check so no workout day is missed',
      },
    ],
  },
  {
    id: 'evening-gym',
    name: 'Evening Gym Routine',
    description: 'Pre-gym hydration, lifting + cardio session, ending stretch & cooldown',
    slots: [
      {
        id: 'hydration-midday',
        label: 'Pre-Gym Hydration Prep',
        time: '15:00',
        enabled: true,
        category: 'hydration',
        note: 'Hydrate well ahead of your evening lifting & cardio session',
      },
      {
        id: 'gym-kickoff',
        label: 'Evening Gym Workout Window',
        time: '18:00',
        enabled: true,
        category: 'gym',
        note: 'Open your Routine checklist: Warm-up, Lifts, Cardio & Ending',
      },
      {
        id: 'console-log',
        label: 'Log Lifts & Machine Consoles',
        time: '19:15',
        enabled: true,
        category: 'log',
        note: 'Save weights, check off ending stretches & console numbers',
      },
      {
        id: 'recovery-night',
        label: 'Cooldown Stretch & Sleep Recovery',
        time: '21:30',
        enabled: true,
        category: 'recovery',
        note: '5 min calf/hamstring stretch and recover for tomorrow',
      },
    ],
  },
];

export function createDefaultReminderSettings(): ReminderSettings {
  let detectedTz = 'UTC';
  try {
    detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    detectedTz = 'UTC';
  }

  return {
    enabled: true,
    timezone: detectedTz,
    activeDays: [0, 1, 2, 3, 4, 5, 6],
    style: 'habit21',
    slots: GYM_REMINDER_PRESETS[0].slots.map((s) => ({...s})),
  };
}

export const CONSOLE_BOUNDS = {
  sessionDatePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  maxNotesLength: 300,
  maxResistanceLength: 16,
  minDurationSeconds: 1,
  maxDurationSeconds: 43200,
  maxDistanceKm: 200,
  maxCaloriesKcal: 10000,
  maxRpm: 300,
  maxWatt: 3000,
  maxSpeedKmh: 60,
  maxHeartRate: 250,
  maxInclinePct: 100,
};

export function parseTimeDisplayToSeconds(raw: string): {
  seconds: number;
  normalized: string;
} | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  if (/^\d{3,4}$/.test(cleaned)) {
    const padded = cleaned.padStart(4, '0');
    const mins = Number(padded.slice(0, -2));
    const secs = Number(padded.slice(-2));
    if (secs >= 60) return null;
    const total = mins * 60 + secs;
    if (total < CONSOLE_BOUNDS.minDurationSeconds || total > CONSOLE_BOUNDS.maxDurationSeconds) {
      return null;
    }
    return {
      seconds: total,
      normalized: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    };
  }

  const parts = cleaned.split(':').map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p))) return null;

  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (secs >= 60 || mins < 0) return null;
    const total = mins * 60 + secs;
    if (total < CONSOLE_BOUNDS.minDurationSeconds || total > CONSOLE_BOUNDS.maxDurationSeconds) {
      return null;
    }
    return {
      seconds: total,
      normalized: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    };
  }

  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if (mins >= 60 || secs >= 60 || hrs < 0) return null;
    const total = hrs * 3600 + mins * 60 + secs;
    if (total < CONSOLE_BOUNDS.minDurationSeconds || total > CONSOLE_BOUNDS.maxDurationSeconds) {
      return null;
    }
    return {
      seconds: total,
      normalized: `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    };
  }

  return null;
}

export function formatSecondsToTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
