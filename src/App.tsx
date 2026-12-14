import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {onAuthStateChanged, signOut, User} from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardList,
  ListChecks,
  Settings,
  X,
} from 'lucide-react';
import {AuthGate} from './components/AuthGate';
import {ConsolePhotosModal} from './components/ConsolePhotosModal';
import {HistoryView} from './components/HistoryView';
import {LogView} from './components/LogView';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {RemindersView} from './components/RemindersView';
import {RoutineView} from './components/RoutineView';
import {SettingsView} from './components/SettingsView';
import {createDefaultReminderSettings, formatLocalDateKey} from './data/machineSpecs';
import {auth, isAuthorizedOwnerUser} from './firebase';
import {useGymRoutine} from './hooks/useGymRoutine';
import {useMachineLogs} from './hooks/useMachineLogs';
import {usePushNotifications} from './hooks/usePushNotifications';
import {
  InAppNotificationBanner,
  MachineLog,
  MachineLogInput,
  MachineType,
  ReminderSettings,
  TabId,
} from './types/gym';
import {calculateActiveStreak} from './utils/gymStats';

const STORAGE_KEYS = {
  reminders: 'stridepace_reminders_v3',
  theme: 'stridepace_theme_v1',
};

function readStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function escapeCsv(value: unknown): string {
  const s = value === undefined || value === null ? '' : String(value);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('log');
  const [selectedDate, setSelectedDate] = useState<string>(() => formatLocalDateKey(new Date()));
  const [weekOffset, setWeekOffset] = useState<number>(0);

  const [editingLog, setEditingLog] = useState<MachineLog | null>(null);
  const [prefillPreset, setPrefillPreset] = useState<Omit<MachineLogInput, 'sessionDate'> | null>(
    null
  );
  const [requestedMachine, setRequestedMachine] = useState<MachineType | null>(null);
  const [isPhotosModalOpen, setIsPhotosModalOpen] = useState(false);
  const [banner, setBanner] = useState<InAppNotificationBanner | null>(null);

  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    readStorage(STORAGE_KEYS.reminders, createDefaultReminderSettings)
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStorage(STORAGE_KEYS.theme, () => 'light')
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminderSettings));
    } catch {
      // ignore storage errors
    }
  }, [reminderSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    } catch {
      // ignore
    }
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#020617' : '#f8fafc');
    }
  }, [theme]);

  const {
    logs,
    targets,
    loadingLogs,
    createLog,
    updateLog,
    deleteLog,
    importPhotoSessions,
    saveTargets,
  } = useMachineLogs(user, authReady);

  const {
    checkins,
    strengthLogs,
    customItems,
    loadingRoutine,
    saveDayCheckin,
    toggleRoutineItem,
    changeDaySplit,
    saveStrengthLog,
    deleteStrengthLog,
    addCustomRoutineItem,
    deleteCustomRoutineItem,
  } = useGymRoutine(user, authReady);

  const extraActiveDates = useMemo(() => {
    const dates = new Set<string>();
    for (const c of checkins) {
      if (c.completedCount > 0 && c.sessionDate) dates.add(c.sessionDate);
    }
    for (const s of strengthLogs) {
      if (s.sessionDate) dates.add(s.sessionDate);
    }
    return Array.from(dates);
  }, [checkins, strengthLogs]);

  const selectedDayCheckin = useMemo(
    () => checkins.find((c) => c.sessionDate === selectedDate),
    [checkins, selectedDate]
  );

  const streakDays = useMemo(
    () => calculateActiveStreak(logs, extraActiveDates),
    [logs, extraActiveDates]
  );
  const isOwnerAuthenticated = authReady && isAuthorizedOwnerUser(user);

  const handleOpenLogTab = useCallback(() => {
    setActiveTab('log');
    setSelectedDate(formatLocalDateKey(new Date()));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'quick-log') {
      handleOpenLogTab();
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [handleOpenLogTab]);

  const push = usePushNotifications({
    enabledForUser: isOwnerAuthenticated,
    settings: reminderSettings,
    logs,
    extraActiveDates,
    targets,
    streakDays,
    onNotificationBanner: (nextBanner) => setBanner(nextBanner),
    onNotificationOpenLog: handleOpenLogTab,
  });

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      ownerEmail: user?.email,
      targets,
      logs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gym-machine-logs-${formatLocalDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Machine',
      'Time',
      'DurationSec',
      'DistanceKm',
      'CaloriesKcal',
      'RPM',
      'ResistanceMode',
      'Watt',
      'InclinePct',
      'SpeedKmh',
      'PulseOrHeartRateBpm',
      'Notes',
    ];
    const rows = logs.map((l) => [
      l.sessionDate,
      l.machineType === 'elliptical' ? 'Cross-Trainer' : 'Turbuster Treadmill',
      l.timeDisplay,
      l.durationSeconds,
      l.distanceKm,
      l.caloriesKcal,
      l.rpm ?? '',
      l.resistanceMode ?? '',
      l.watt ?? '',
      l.inclinePct ?? '',
      l.speedKmh ?? '',
      l.machineType === 'elliptical' ? l.pulseBpm ?? '' : l.heartRateBpm ?? '',
      l.notes ?? '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gym-machine-logs-${formatLocalDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStartEdit = (log: MachineLog) => {
    setEditingLog(log);
    setSelectedDate(log.sessionDate);
    setActiveTab('log');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const navItems: {id: TabId; label: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'log', label: 'Log', icon: ClipboardList},
    {id: 'routine', label: 'Routine', icon: ListChecks},
    {id: 'history', label: 'History', icon: BarChart3},
    {id: 'reminders', label: 'Reminders', icon: Bell},
    {id: 'settings', label: 'Account', icon: Settings},
  ];

  return (
    <AuthGate user={user} authReady={authReady}>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Top App Bar: 3 clean zones separated by gap-8 */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
            <button
              type="button"
              onClick={() => setActiveTab('log')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
            >
              Stride &amp; Pace
            </button>

            <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#F94C10]" />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPhotosModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F94C10] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#e1410b] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>Console Photos</span>
              </button>
            </div>
          </div>
        </header>

        {banner && (
          <div className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F94C10]/10 text-[#F94C10]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {banner.deliveredVia === 'web-push'
                      ? 'Web Push Delivered'
                      : 'Daily Reminder Alert'}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {banner.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {banner.body}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenLogTab();
                        setBanner(null);
                      }}
                      className="min-h-[36px] rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
                    >
                      Log Session
                    </button>
                    <button
                      type="button"
                      onClick={() => setBanner(null)}
                      className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss notification alert"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:pb-12 lg:pt-7">
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {user?.displayName || 'Personal Gym Log'} · Cardio, Weightlifting &amp; Daily Routine
            </p>
            <PWAInstallButton variant="compact" />
          </div>

          {activeTab === 'log' && (
            <LogView
              logs={logs}
              loadingLogs={loadingLogs}
              targets={targets}
              selectedDate={selectedDate}
              weekOffset={weekOffset}
              streakDays={streakDays}
              extraActiveDates={extraActiveDates}
              routineCompletedCount={selectedDayCheckin?.completedCount || 0}
              routineTotalCount={selectedDayCheckin?.totalCount || 0}
              reminderSettings={reminderSettings}
              isPushActive={push.isSubscribed}
              editingLog={editingLog}
              prefillPreset={prefillPreset}
              requestedMachine={requestedMachine}
              onSelectDate={setSelectedDate}
              onChangeWeek={(delta) => setWeekOffset((prev) => Math.min(0, prev + delta))}
              onCreateLog={async (payload) => {
                await createLog(payload);
                setPrefillPreset(null);
                setSelectedDate(payload.sessionDate);
              }}
              onUpdateLog={updateLog}
              onDeleteLog={deleteLog}
              onStartEditLog={handleStartEdit}
              onCancelEditLog={() => setEditingLog(null)}
              onOpenConsolePhotos={() => setIsPhotosModalOpen(true)}
              onImportPhotoSessions={importPhotoSessions}
              onOpenRemindersTab={() => setActiveTab('reminders')}
              onOpenRoutineTab={() => setActiveTab('routine')}
            />
          )}

          {activeTab === 'routine' && (
            <RoutineView
              selectedDate={selectedDate}
              checkins={checkins}
              strengthLogs={strengthLogs}
              customItems={customItems}
              loadingRoutine={loadingRoutine}
              onSelectDate={setSelectedDate}
              onToggleItem={toggleRoutineItem}
              onChangeSplit={changeDaySplit}
              onSaveDayCheckin={saveDayCheckin}
              onSaveStrengthLog={saveStrengthLog}
              onAddCustomItem={addCustomRoutineItem}
              onDeleteCustomItem={deleteCustomRoutineItem}
              onOpenMachineConsole={(machine) => {
                setEditingLog(null);
                setRequestedMachine(machine);
                setActiveTab('log');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              logs={logs}
              checkins={checkins}
              strengthLogs={strengthLogs}
              streakDays={streakDays}
              onEditLog={handleStartEdit}
              onDeleteLog={deleteLog}
              onDeleteStrengthLog={deleteStrengthLog}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              settings={reminderSettings}
              logs={logs}
              targets={targets}
              streakDays={streakDays}
              permission={push.permission}
              isSubscribed={push.isSubscribed}
              isSubscribing={push.isSubscribing}
              isSendingTest={push.isSendingTest}
              isInIframe={push.isInIframe}
              statusMessage={push.statusMessage}
              history={push.history}
              onChangeSettings={setReminderSettings}
              onEnablePush={push.enablePushNotifications}
              onDisablePush={push.disablePushNotifications}
              onSendTestPush={(slotId) => push.sendTestPush(slotId)}
            />
          )}

          {activeTab === 'settings' && user && (
            <SettingsView
              user={user}
              theme={theme}
              targets={targets}
              onSaveTargets={saveTargets}
              onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              onExportJson={handleExportJson}
              onExportCsv={handleExportCsv}
              onSignOut={() => void signOut(auth)}
            />
          )}
        </main>

        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 pb-safe backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
        >
          <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? 'text-[#F94C10]'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <OfflineIndicator />

        <ConsolePhotosModal
          isOpen={isPhotosModalOpen}
          onClose={() => setIsPhotosModalOpen(false)}
          onPrefillFromPhoto={(preset) => {
            setEditingLog(null);
            setPrefillPreset({...preset});
            setActiveTab('log');
          }}
        />
      </div>
    </AuthGate>
  );
}
