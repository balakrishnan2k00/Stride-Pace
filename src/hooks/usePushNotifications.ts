import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {formatLocalDateKey, MACHINE_META} from '../data/machineSpecs';
import {
  InAppNotificationBanner,
  MachineLog,
  OwnerTargets,
  PushHistoryItem,
  ReminderSettings,
} from '../types/gym';
import {getDailyTotals, getHabitProgressStats} from '../utils/gymStats';

const CLIENT_ID_KEY = 'stridepace_client_id';

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `sp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `sp-${Date.now()}`;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface UsePushNotificationsParams {
  enabledForUser: boolean;
  settings: ReminderSettings;
  logs: MachineLog[];
  extraActiveDates?: string[];
  targets: OwnerTargets;
  streakDays: number;
  onNotificationBanner: (banner: InAppNotificationBanner) => void;
  onNotificationOpenLog?: () => void;
}

export function usePushNotifications({
  enabledForUser,
  settings,
  logs,
  extraActiveDates = [],
  targets,
  streakDays,
  onNotificationBanner,
  onNotificationOpenLog,
}: UsePushNotificationsParams) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<PushHistoryItem[]>([]);
  const [swReady, setSwReady] = useState(false);
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const supportsNotification = typeof window !== 'undefined' && 'Notification' in window;
  const supportsPushManager =
    typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

  const lastLocalFireRef = useRef<Record<string, string>>({});

  const habitStats = getHabitProgressStats(logs, targets, extraActiveDates);
  const lastMachine = logs[0] ? MACHINE_META[logs[0].machineType].shortName : undefined;

  const buildGoalSnapshot = useCallback(() => {
    const todayKey = formatLocalDateKey(new Date());
    const daily = getDailyTotals(logs, todayKey, targets);
    return [
      {
        id: 'cardio-distance',
        title: 'Gym Machine Distance',
        target: targets.dailyDistanceTargetKm,
        unit: 'km',
        todayValue: daily.distanceKm,
      },
      {
        id: 'cardio-minutes',
        title: 'Gym Machine Time',
        target: targets.dailyMinutesTarget,
        unit: 'min',
        todayValue: daily.durationMinutes,
      },
      {
        id: 'cardio-calories',
        title: 'Gym Calories',
        target: targets.dailyCaloriesTarget,
        unit: 'kcal',
        todayValue: daily.caloriesKcal,
      },
    ];
  }, [logs, targets]);

  const refreshHistory = useCallback(async () => {
    if (!enabledForUser) return;
    try {
      const res = await fetch(`/api/push/history/${encodeURIComponent(clientId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {history: PushHistoryItem[]};
      setHistory(data.history || []);
    } catch {
      // Offline or server unavailable
    }
  }, [clientId, enabledForUser]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    try {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            setSwReady(true);
            registration.pushManager
              ?.getSubscription()
              .then((sub) => {
                setIsSubscribed(Boolean(sub));
              })
              .catch(() => {});
          }
        },
        onRegisterError() {
          setSwReady(false);
        },
      });
    } catch {
      setSwReady(false);
    }

    const handleSWMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_CLICK') {
        onNotificationOpenLog?.();
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSWMessage);

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSWMessage);
    };
  }, [onNotificationOpenLog]);

  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    if (!enabledForUser) return;
    const timer = window.setTimeout(async () => {
      try {
        await fetch('/api/push/schedule', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            clientId,
            timezone: settings.timezone,
            activeDays: settings.activeDays,
            style: settings.style,
            slots: settings.enabled ? settings.slots : [],
            goals: buildGoalSnapshot(),
            streakDays,
            habitDaysCompleted: habitStats.totalActiveDays,
            habitGoalDays: habitStats.nextMilestoneDays,
            lastMachine,
          }),
        });
      } catch {
        // Offline sync silently skipped
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [
    enabledForUser,
    clientId,
    settings,
    buildGoalSnapshot,
    streakDays,
    habitStats.totalActiveDays,
    habitStats.nextMilestoneDays,
    lastMachine,
  ]);

  const showLocalOrBannerNotification = useCallback(
    async (title: string, body: string, deliveredVia: 'web-push' | 'local' = 'local') => {
      onNotificationBanner({
        id: `${Date.now()}`,
        title,
        body,
        deliveredVia,
      });

      if (supportsNotification && Notification.permission === 'granted') {
        try {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
              await reg.showNotification(title, {
                body,
                icon: '/pwa-192x192.png',
                badge: '/pwa-192x192.png',
                tag: 'stridepace-local-reminder',
                data: {url: '/?action=quick-log'},
              });
              return;
            }
          }
          new Notification(title, {body, icon: '/pwa-192x192.png'});
        } catch {
          // Notification API blocked in embedded frame
        }
      }
    },
    [onNotificationBanner, supportsNotification]
  );

  useEffect(() => {
    if (!enabledForUser || !settings.enabled) return;

    const checkSchedule = () => {
      const now = new Date();
      const dayOfWeek = now.getDay();
      if (!settings.activeDays.includes(dayOfWeek)) return;

      const dateKey = formatLocalDateKey(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;

      for (const slot of settings.slots) {
        if (!slot.enabled || slot.time !== currentTime) continue;
        if (lastLocalFireRef.current[slot.id] === dateKey) continue;
        lastLocalFireRef.current[slot.id] = dateKey;

        const title = `Stride & Pace · ${slot.label}`;
        const body =
          slot.note ||
          `Day ${Math.min(habitStats.nextMilestoneDays, habitStats.totalActiveDays + 1)} of ${habitStats.nextMilestoneDays} — log your Cross-Trainer or Turbuster Treadmill readings.`;

        void showLocalOrBannerNotification(title, body, 'local');
      }
    };

    const interval = window.setInterval(checkSchedule, 20_000);
    return () => window.clearInterval(interval);
  }, [
    enabledForUser,
    settings,
    habitStats.totalActiveDays,
    habitStats.nextMilestoneDays,
    showLocalOrBannerNotification,
  ]);

  const enablePushNotifications = useCallback(async () => {
    setIsSubscribing(true);
    setStatusMessage(null);

    try {
      if (!supportsNotification) {
        setStatusMessage(
          'Browser notifications are unavailable here. Your daily schedule is saved with in-app reminders.'
        );
        return false;
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        setStatusMessage(
          perm === 'denied'
            ? 'Notification permission is blocked in browser settings. In-app reminders remain active.'
            : 'Permission dismissed. Tap Enable again when ready.'
        );
        return false;
      }

      if (!supportsPushManager) {
        setStatusMessage('Local notifications enabled (PushManager unavailable in this browser).');
        return true;
      }

      const keyRes = await fetch('/api/push/vapid-public-key');
      if (!keyRes.ok) {
        throw new Error('Could not fetch VAPID key');
      }
      const {publicKey} = (await keyRes.json()) as {publicKey: string};

      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          clientId,
          subscription: subscription.toJSON(),
          timezone: settings.timezone,
          activeDays: settings.activeDays,
          style: settings.style,
          slots: settings.enabled ? settings.slots : [],
          goals: buildGoalSnapshot(),
          streakDays,
          habitDaysCompleted: habitStats.totalActiveDays,
          habitGoalDays: habitStats.nextMilestoneDays,
          lastMachine,
        }),
      });

      if (!subRes.ok) {
        throw new Error('Failed to save push subscription');
      }

      setIsSubscribed(true);
      setStatusMessage('Daily Web Push notifications are active on this device.');
      await refreshHistory();
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to register Web Push';
      setStatusMessage(
        isInIframe
          ? 'Embedded preview restricts background push registration. Open in standalone tab or use Test Notification for local preview.'
          : `${msg}. Local reminders remain active.`
      );
      return false;
    } finally {
      setIsSubscribing(false);
    }
  }, [
    supportsNotification,
    supportsPushManager,
    clientId,
    settings,
    buildGoalSnapshot,
    streakDays,
    habitStats.totalActiveDays,
    habitStats.nextMilestoneDays,
    lastMachine,
    refreshHistory,
    isInIframe,
  ]);

  const disablePushNotifications = useCallback(async () => {
    setIsSubscribing(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager?.getSubscription();
        if (sub) {
          await sub.unsubscribe();
        }
      }
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({clientId}),
      });
      setIsSubscribed(false);
      setStatusMessage('Push subscription removed for this device.');
    } catch {
      setStatusMessage('Could not unsubscribe cleanly.');
    } finally {
      setIsSubscribing(false);
    }
  }, [clientId]);

  const sendTestPush = useCallback(
    async (slotId?: string) => {
      const targetSlotId =
        slotId || settings.slots.find((s) => s.enabled)?.id || settings.slots[0]?.id || 'evening';
      setIsSendingTest(true);
      setStatusMessage(null);
      try {
        await fetch('/api/push/schedule', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            clientId,
            timezone: settings.timezone,
            activeDays: settings.activeDays,
            style: settings.style,
            slots: settings.enabled ? settings.slots : [],
            goals: buildGoalSnapshot(),
            streakDays,
            habitDaysCompleted: habitStats.totalActiveDays,
            habitGoalDays: habitStats.nextMilestoneDays,
            lastMachine,
          }),
        });

        const res = await fetch('/api/push/send-test', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({clientId, slotId: targetSlotId}),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          deliveredVia?: 'web-push' | 'local';
          payload?: {title: string; body: string};
          pushError?: string;
        };

        if (data.payload) {
          if (data.deliveredVia === 'web-push') {
            setStatusMessage('Web Push dispatched via VAPID push service.');
            onNotificationBanner({
              id: `${Date.now()}`,
              title: data.payload.title,
              body: data.payload.body,
              deliveredVia: 'web-push',
            });
          } else {
            await showLocalOrBannerNotification(data.payload.title, data.payload.body, 'local');
            setStatusMessage(
              data.pushError
                ? `Push fallback triggered locally (${data.pushError}).`
                : 'Preview notification triggered locally.'
            );
          }
        }
        await refreshHistory();
      } catch {
        setStatusMessage('Server unreachable offline — triggered local preview.');
        await showLocalOrBannerNotification(
          `Day ${Math.min(habitStats.nextMilestoneDays, habitStats.totalActiveDays + 1)} of ${habitStats.nextMilestoneDays} · Gym Check-in`,
          'Ready to log your Cross-Trainer or Turbuster Treadmill workout.',
          'local'
        );
      } finally {
        setIsSendingTest(false);
      }
    },
    [
      clientId,
      settings,
      buildGoalSnapshot,
      streakDays,
      habitStats.totalActiveDays,
      habitStats.nextMilestoneDays,
      lastMachine,
      onNotificationBanner,
      showLocalOrBannerNotification,
      refreshHistory,
    ]
  );

  return {
    clientId,
    permission,
    isSubscribed,
    isSubscribing,
    isSendingTest,
    statusMessage,
    history,
    swReady,
    isInIframe,
    supportsNotification,
    supportsPushManager,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPush,
    refreshHistory,
  };
}
