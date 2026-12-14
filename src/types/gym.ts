export type MachineType = 'elliptical' | 'treadmill';

export type LogSource = 'manual' | 'photo-import';

export type WorkoutSplitId = 'full-body' | 'push' | 'pull' | 'legs-core' | 'cardio-mix';

export type RoutinePhase = 'warmup' | 'weightlifting' | 'cardio' | 'ending';

export interface MachineLog {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  machineType: MachineType;
  sessionDate: string; // YYYY-MM-DD local date
  durationSeconds: number;
  timeDisplay: string; // MM:SS or HH:MM:SS
  distanceKm: number;
  caloriesKcal: number;
  // Cross-Trainer / Elliptical calibration fields
  rpm?: number;
  resistanceMode?: string;
  watt?: number;
  speedKmh?: number;
  pulseBpm?: number;
  // Turbuster Treadmill calibration fields
  inclinePct?: number;
  heartRateBpm?: number;
  // Optional metadata
  notes?: string;
  source: LogSource;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MachineLogInput {
  machineType: MachineType;
  sessionDate: string;
  timeDisplay: string;
  distanceKm: number;
  caloriesKcal: number;
  rpm?: number;
  resistanceMode?: string;
  watt?: number;
  speedKmh?: number;
  pulseBpm?: number;
  inclinePct?: number;
  heartRateBpm?: number;
  notes?: string;
  source?: LogSource;
}

export interface RoutineExerciseTemplate {
  id: string;
  phase: RoutinePhase;
  title: string;
  prescription: string;
  focus: string;
  defaultSets?: number;
  defaultReps?: number;
  defaultWeightKg?: number;
  defaultMinutes?: number;
  linkedMachine?: MachineType;
  isCustom?: boolean;
  customDocId?: string;
}

export interface WorkoutSplitPlan {
  id: WorkoutSplitId;
  name: string;
  shortName: string;
  subtitle: string;
  items: RoutineExerciseTemplate[];
}

export interface RoutineCheckin {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  sessionDate: string;
  splitId: WorkoutSplitId;
  completedIds: string[];
  totalCount: number;
  completedCount: number;
  notes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StrengthLog {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  sessionDate: string;
  phase: RoutinePhase;
  exerciseId: string;
  exerciseName: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  durationMin?: number;
  notes?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StrengthLogInput {
  sessionDate: string;
  phase: RoutinePhase;
  exerciseId: string;
  exerciseName: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  durationMin?: number;
  notes?: string;
}

export interface CustomRoutineItem {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  splitId: WorkoutSplitId;
  phase: RoutinePhase;
  title: string;
  prescription: string;
  defaultSets?: number;
  defaultReps?: number;
  defaultWeightKg?: number;
  defaultMinutes?: number;
  createdAtMs: number;
}

export interface CustomRoutineItemInput {
  splitId: WorkoutSplitId;
  phase: RoutinePhase;
  title: string;
  prescription: string;
  defaultSets?: number;
  defaultReps?: number;
  defaultWeightKg?: number;
  defaultMinutes?: number;
}

export interface OwnerTargets {
  dailyDistanceTargetKm: number;
  dailyMinutesTarget: number;
  dailyCaloriesTarget: number;
  weeklyGymDaysTarget: number;
  habitGoalDays: number;
}

export type ReminderCategory = 'gym' | 'log' | 'hydration' | 'streak' | 'recovery' | 'custom';

export interface ReminderSlot {
  id: string;
  label: string;
  time: string; // HH:mm
  enabled: boolean;
  category?: ReminderCategory;
  note?: string;
}

export type ReminderStyle = 'habit21' | 'summary' | 'streak' | 'kickoff';

export interface ReminderSettings {
  enabled: boolean;
  timezone: string;
  activeDays: number[]; // 0 = Sun .. 6 = Sat
  style: ReminderStyle;
  slots: ReminderSlot[];
}

export interface PushHistoryItem {
  id: string;
  clientId: string;
  title: string;
  body: string;
  slotId: string;
  sentAt: string;
  status: 'delivered' | 'simulated' | 'failed';
  detail?: string;
}

export interface InAppNotificationBanner {
  id: string;
  title: string;
  body: string;
  deliveredVia: 'web-push' | 'local';
}

export type TabId = 'log' | 'routine' | 'history' | 'reminders' | 'settings';
