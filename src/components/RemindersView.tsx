import React, {useState} from 'react';
import {
  Activity,
  Bell,
  BellOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Droplets,
  Flame,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {formatLocalDateKey, GYM_REMINDER_PRESETS} from '../data/machineSpecs';
import {
  MachineLog,
  OwnerTargets,
  PushHistoryItem,
  ReminderCategory,
  ReminderSettings,
  ReminderSlot,
  ReminderStyle,
} from '../types/gym';
import {getDailyTotals, getHabitProgressStats} from '../utils/gymStats';

interface RemindersViewProps {
  settings: ReminderSettings;
  logs: MachineLog[];
  targets: OwnerTargets;
  streakDays: number;
  permission: NotificationPermission;
  isSubscribed: boolean;
  isSubscribing: boolean;
  isSendingTest: boolean;
  isInIframe: boolean;
  statusMessage: string | null;
  history: PushHistoryItem[];
  onChangeSettings: (next: ReminderSettings) => void;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onSendTestPush: (slotId?: string) => void;
}

const DAY_BUTTONS = [
  {idx: 1, label: 'M'},
  {idx: 2, label: 'T'},
  {idx: 3, label: 'W'},
  {idx: 4, label: 'T'},
  {idx: 5, label: 'F'},
  {idx: 6, label: 'S'},
  {idx: 0, label: 'S'},
];

const STYLE_OPTIONS: {id: ReminderStyle; title: string; desc: string}[] = [
  {
    id: 'habit21',
    title: '21-Day Habit Coach',
    desc: 'Counts your active days (Day X of 21+) and prompts your next machine session',
  },
  {
    id: 'summary',
    title: 'Cardio Targets',
    desc: 'Lists remaining daily distance, minutes, and kcal goals',
  },
  {
    id: 'streak',
    title: 'Streak Guard',
    desc: 'Evening alert if you have not logged a machine workout yet',
  },
  {
    id: 'kickoff',
    title: 'Morning Kickoff',
    desc: 'Morning preview of today’s Cross-Trainer & Treadmill targets',
  },
];

const CATEGORY_OPTIONS: {id: ReminderCategory; label: string}[] = [
  {id: 'gym', label: 'Gym Session'},
  {id: 'log', label: 'Log Console'},
  {id: 'hydration', label: 'Hydration'},
  {id: 'recovery', label: 'Stretch / Recovery'},
  {id: 'streak', label: 'Streak Guard'},
];

function SlotIcon({category}: {category?: ReminderCategory}) {
  if (category === 'hydration') return <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" />;
  if (category === 'log') return <ClipboardCheck className="h-4 w-4 text-[#F94C10]" />;
  if (category === 'streak') return <Flame className="h-4 w-4 text-[#F94C10]" />;
  if (category === 'recovery') return <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />;
  if (category === 'gym') return <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" />;
  return <Clock className="h-4 w-4" />;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  settings,
  logs,
  targets,
  streakDays,
  permission,
  isSubscribed,
  isSubscribing,
  isSendingTest,
  isInIframe,
  statusMessage,
  history,
  onChangeSettings,
  onEnablePush,
  onDisablePush,
  onSendTestPush,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newTime, setNewTime] = useState('17:30');
  const [newCategory, setNewCategory] = useState<ReminderCategory>('gym');
  const [newNote, setNewNote] = useState('');

  const toggleDay = (dayIdx: number) => {
    const exists = settings.activeDays.includes(dayIdx);
    const nextDays = exists
      ? settings.activeDays.filter((d) => d !== dayIdx)
      : [...settings.activeDays, dayIdx];
    onChangeSettings({...settings, activeDays: nextDays});
  };

  const updateSlot = (slotId: string, patch: {enabled?: boolean; time?: string}) => {
    onChangeSettings({
      ...settings,
      slots: settings.slots.map((s) => (s.id === slotId ? {...s, ...patch} : s)),
    });
  };

  const deleteSlot = (slotId: string) => {
    onChangeSettings({
      ...settings,
      slots: settings.slots.filter((s) => s.id !== slotId),
    });
  };

  const applyPreset = (slots: ReminderSlot[]) => {
    onChangeSettings({
      ...settings,
      enabled: true,
      slots: slots.map((s) => ({...s})),
    });
  };

  const handleAddCustomSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const slot: ReminderSlot = {
      id: `custom-${Date.now()}`,
      label: newLabel.trim(),
      time: newTime,
      enabled: true,
      category: newCategory,
      note: newNote.trim() || undefined,
    };
    onChangeSettings({
      ...settings,
      enabled: true,
      slots: [...settings.slots, slot],
    });
    setNewLabel('');
    setNewNote('');
    setShowAddForm(false);
  };

  const todayKey = formatLocalDateKey(new Date());
  const daily = getDailyTotals(logs, todayKey, targets);
  const habitStats = getHabitProgressStats(logs, targets);
  const nextHabitDay = Math.min(habitStats.nextMilestoneDays, habitStats.totalActiveDays + 1);
  const remainingDist = Math.max(
    0,
    Math.round((targets.dailyDistanceTargetKm - daily.distanceKm) * 100) / 100
  );

  const previewTitle =
    settings.style === 'habit21'
      ? daily.sessionCount > 0
        ? `Day ${habitStats.totalActiveDays}/${habitStats.nextMilestoneDays} Complete · ${streakDays}d Streak`
        : `Day ${nextHabitDay} of ${habitStats.nextMilestoneDays} · Gym Habit Check-in`
      : settings.style === 'kickoff'
        ? `Gym Kickoff · Day ${nextHabitDay}/${habitStats.nextMilestoneDays}`
        : settings.style === 'streak'
          ? daily.sessionCount > 0
            ? `${streakDays}-Day Gym Streak Locked`
            : `Protect Your ${streakDays}-Day Gym Streak`
          : `Daily Cardio · ${daily.distanceKm.toFixed(2)} / ${targets.dailyDistanceTargetKm} km`;

  const previewBody =
    settings.style === 'habit21'
      ? daily.sessionCount > 0
        ? 'All machine workouts logged today. Keep building your 21+ day habit.'
        : 'Hit your Cross-Trainer or Turbuster Treadmill session and log your console readings.'
      : daily.sessionCount > 0 && remainingDist === 0
        ? `Cross-Trainer + Treadmill targets met today (${daily.caloriesKcal} kcal).`
        : `${remainingDist} km remaining today — log your Cross-Trainer or Turbuster Treadmill session.`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="space-y-4 lg:col-span-7">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Web Push Status</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isSubscribed
                      ? 'font-semibold text-teal-600 dark:text-teal-400'
                      : permission === 'denied'
                        ? 'font-semibold text-rose-600 dark:text-rose-400'
                        : 'font-semibold text-slate-700 dark:text-slate-300'
                  }
                >
                  {isSubscribed
                    ? 'Active on Device'
                    : permission === 'granted'
                      ? 'Permission Granted'
                      : permission === 'denied'
                        ? 'Blocked in Browser'
                        : 'Not Enabled'}
                </span>
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                Gym Habit &amp; Push Reminders
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Stay consistent past Day 21 with warm-up cues, post-workout console log nudges,
                hydration alerts, and streak protection.
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white">
              {isSubscribed ? (
                <CheckCircle2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              ) : (
                <Bell className="h-5 w-5" />
              )}
            </div>
          </div>

          {isInIframe && !isSubscribed && (
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              Preview note: Embedded frames may restrict background Web Push registration. Open in
              a standalone tab or install on your home screen for OS push delivery, or test below
              with local preview.
            </p>
          )}

          {statusMessage && (
            <p
              role="status"
              className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {statusMessage}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!isSubscribed ? (
              <button
                type="button"
                onClick={onEnablePush}
                disabled={isSubscribing}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F94C10] px-5 text-sm font-semibold text-white transition hover:bg-[#e1410b] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span>{isSubscribing ? 'Connecting...' : 'Enable Daily Push'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDisablePush}
                disabled={isSubscribing}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BellOff className="h-4 w-4 shrink-0" />
                <span>Pause Device Push</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onSendTestPush()}
              disabled={isSendingTest}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>{isSendingTest ? 'Sending...' : 'Send Test Notification'}</span>
            </button>
          </div>
        </section>

        {/* 1-Tap Gym Routine Templates */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            1-Tap Gym Routine Presets
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Load a full gym-day reminder stack tailored to morning or evening workouts
          </p>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {GYM_REMINDER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.slots)}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-left transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700"
              >
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {preset.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {preset.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Daily Reminder Slots & Custom Reminders */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Daily Schedule ({settings.slots.filter((s) => s.enabled).length} active)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Timezone: {settings.timezone}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Master</span>
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => onChangeSettings({...settings, enabled: e.target.checked})}
                  className="h-5 w-5 accent-[#F94C10]"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Reminder</span>
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddCustomSlot}
              className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="custom-rem-label"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Reminder Title
                  </label>
                  <input
                    id="custom-rem-label"
                    type="text"
                    required
                    maxLength={60}
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g., Pre-gym protein & water"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-rem-time"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Time
                  </label>
                  <input
                    id="custom-rem-time"
                    type="time"
                    required
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="custom-rem-cat"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Category
                  </label>
                  <select
                    id="custom-rem-cat"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ReminderCategory)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="custom-rem-note"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Notification Note (optional)
                  </label>
                  <input
                    id="custom-rem-note"
                    type="text"
                    maxLength={120}
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="e.g., Aim for +2 min on Cross-Trainer"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="min-h-[40px] rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#F94C10] px-4 text-xs font-semibold text-white hover:bg-[#e1410b]"
                >
                  Save Reminder
                </button>
              </div>
            </form>
          )}

          <div className="mt-4">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Active Gym Days
            </span>
            <div className="mt-2 grid grid-cols-7 gap-1.5">
              {DAY_BUTTONS.map((d) => {
                const active = settings.activeDays.includes(d.idx);
                return (
                  <button
                    key={d.idx}
                    type="button"
                    onClick={() => toggleDay(d.idx)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition active:scale-95 ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {settings.slots.map((slot) => (
              <div
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <SlotIcon category={slot.category} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {slot.label}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {slot.note || (slot.enabled ? `Daily at ${slot.time}` : 'Paused')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="time"
                    value={slot.time}
                    onChange={(e) => updateSlot(slot.id, {time: e.target.value})}
                    aria-label={`${slot.label} time`}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs tabular-nums text-slate-900 focus:border-[#F94C10] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) => updateSlot(slot.id, {enabled: e.target.checked})}
                    aria-label={`Toggle ${slot.label}`}
                    className="h-5 w-5 cursor-pointer accent-[#F94C10]"
                  />
                  {settings.slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteSlot(slot.id)}
                      aria-label={`Remove ${slot.label}`}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Notification Message Style
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STYLE_OPTIONS.map((opt) => {
                const selected = settings.style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings({...settings, style: opt.id})}
                    className={`rounded-2xl border p-3 text-left transition ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.title}</p>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        selected
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Notification Preview
            </h3>
            <Smartphone className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Live payload generated from your {habitStats.habitGoalDays}-day gym journey
          </p>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-start gap-3">
              <img
                src="/pwa-192x192.png"
                alt="StridePace icon"
                className="h-10 w-10 shrink-0 rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Stride &amp; Pace
                  </span>
                  <span className="text-[11px] tabular-nums text-slate-400">now</span>
                </div>
                <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {previewTitle}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {previewBody}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Recent Push Deliveries
          </h3>
          {history.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No notifications dispatched yet. Tap Send Test Notification to preview delivery.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {history.slice(0, 6).map((item) => (
                <li key={item.id} className="py-2.5 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        item.status === 'delivered'
                          ? 'text-teal-600 dark:text-teal-400'
                          : item.status === 'simulated'
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {item.status === 'delivered'
                        ? 'Web Push'
                        : item.status === 'simulated'
                          ? 'Local Preview'
                          : 'Fallback'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{item.body}</p>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-400">
                    {new Date(item.sentAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
