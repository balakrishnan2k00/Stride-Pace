import 'dotenv/config';
if (!process.env.DISABLE_HMR) {
  process.env.DISABLE_HMR = 'true';
}
import express from 'express';
import fs from 'fs';
import {createRequire} from 'module';
import path from 'path';
import type webpushTypes from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof webpushTypes;

interface ReminderSlot {
  id: string;
  label: string;
  time: string; // HH:mm 24h
  enabled: boolean;
  category?: 'gym' | 'log' | 'hydration' | 'streak' | 'recovery' | 'custom';
  note?: string;
}

interface GoalSnapshot {
  id: string;
  title: string;
  target: number;
  unit: string;
  todayValue: number;
}

interface StoredSubscription {
  clientId: string;
  subscription: webpushTypes.PushSubscription | null;
  timezone: string;
  activeDays: number[]; // 0=Sun..6=Sat
  style: 'habit21' | 'summary' | 'streak' | 'kickoff';
  slots: ReminderSlot[];
  goals: GoalSnapshot[];
  streakDays: number;
  habitDaysCompleted?: number;
  habitGoalDays?: number;
  lastMachine?: string;
  lastSentBySlot: Record<string, string>; // slotId -> YYYY-MM-DD
  updatedAt: string;
}

interface PushDeliveryRecord {
  id: string;
  clientId: string;
  title: string;
  body: string;
  slotId: string;
  sentAt: string;
  status: 'delivered' | 'simulated' | 'failed';
  detail?: string;
}

interface PushStore {
  subscriptions: Record<string, StoredSubscription>;
  history: PushDeliveryRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
const STORE_FILE = path.join(DATA_DIR, 'push-store.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function getOrCreateVapidKeys(): {publicKey: string; privateKey: string} {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  }
  ensureDataDir();
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
      if (parsed.publicKey && parsed.privateKey) {
        return parsed;
      }
    } catch {
      // regenerate below
    }
  }
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2));
  return keys;
}

function loadStore(): PushStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    return {subscriptions: {}, history: []};
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PushStore;
    return {
      subscriptions: parsed.subscriptions || {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return {subscriptions: {}, history: []};
  }
}

function saveStore(store: PushStore) {
  ensureDataDir();
  const trimmed: PushStore = {
    subscriptions: store.subscriptions,
    history: store.history.slice(0, 80),
  };
  fs.writeFileSync(STORE_FILE, JSON.stringify(trimmed, null, 2));
}

function buildNotificationPayload(record: StoredSubscription, slotId: string) {
  const remaining = (record.goals || []).filter((g) => g.todayValue < g.target);
  const completedCount = (record.goals || []).length - remaining.length;
  const totalGoals = (record.goals || []).length;
  const slot = (record.slots || []).find((s) => s.id === slotId);
  const habitDays = record.habitDaysCompleted ?? 0;
  const habitGoal = record.habitGoalDays ?? 21;
  const nextHabitDay = Math.min(habitGoal, habitDays + 1);

  let title = 'Stride & Pace — Gym Check-in';
  let body = 'Time for your Cross-Trainer or Turbuster Treadmill session.';

  if (slot?.category === 'hydration') {
    title = slot.label || 'Hydration & Recovery Cue';
    body = slot.note || 'Drink water and prep your legs for your next gym cardio session.';
  } else if (slot?.category === 'recovery') {
    title = slot.label || 'Stretch & Recovery Check-in';
    body = slot.note || '5 minutes of calf/hamstring stretching keeps your 21-day habit strong.';
  } else if (slot?.category === 'log') {
    title = slot.label || 'Log Console Calibration';
    body =
      slot.note ||
      'Save your Cross-Trainer or Turbuster Treadmill console time, distance & calories before resetting.';
  } else if (record.style === 'habit21') {
    if (remaining.length === 0 && totalGoals > 0) {
      title = `Day ${habitDays}/${habitGoal} Complete · ${record.streakDays}d Streak`;
      body = 'All daily targets hit on your gym machines today. Recover well for tomorrow!';
    } else {
      const machineHint = record.lastMachine
        ? `Last logged: ${record.lastMachine}. `
        : '';
      title = `Day ${nextHabitDay} of ${habitGoal} · Gym Habit Check-in`;
      body = `${machineHint}Hit your Cross-Trainer or Turbuster Treadmill session and log your console readings.`;
    }
  } else if (slotId === 'morning' || slot?.category === 'gym' || record.style === 'kickoff') {
    title = `Gym Kickoff · Day ${nextHabitDay}/${habitGoal}`;
    if (remaining.length > 0) {
      const names = remaining
        .slice(0, 2)
        .map((g) => `${g.title} (${g.target} ${g.unit})`)
        .join(' · ');
      body = `Today’s targets: ${names}.`;
    } else if (totalGoals > 0) {
      body = 'All daily gym targets are complete today.';
    }
  } else if (slotId === 'evening' || slot?.category === 'streak' || record.style === 'streak') {
    if (remaining.length === 0 && totalGoals > 0) {
      title = `${record.streakDays}-Day Streak Locked`;
      body = `Day ${habitDays}/${habitGoal} logged. Rest well and recover.`;
    } else if (remaining.length > 0) {
      const top = remaining[0];
      const left = Math.max(0, Number((top.target - top.todayValue).toFixed(1)));
      title = `Protect Your ${record.streakDays}-Day Streak`;
      body = `${left} ${top.unit} left on ${top.title} — don’t break your ${habitGoal}-day habit!`;
    }
  } else {
    if (remaining.length === 0 && totalGoals > 0) {
      title = 'Daily Gym Goals Complete';
      body = `You hit ${completedCount}/${totalGoals} cardio targets today.`;
    } else if (remaining.length > 0) {
      const top = remaining[0];
      const left = Math.max(0, Number((top.target - top.todayValue).toFixed(1)));
      title = `Daily Progress · ${completedCount}/${totalGoals} Done`;
      body = `${left} ${top.unit} left for ${top.title}. Tap to log your console readings.`;
    }
  }

  return {
    title,
    body,
    tag: `stridepace-${slotId}`,
    url: '/?action=quick-log',
    slotId,
    goalId: remaining[0]?.id,
  };
}

function getLocalDateParts(date: Date, timeZone: string) {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hour = map.hour === '24' ? '00' : map.hour;
    return {
      dateStr: `${map.year}-${map.month}-${map.day}`,
      timeStr: `${hour}:${map.minute}`,
      dayOfWeek: weekdayMap[map.weekday] ?? date.getDay(),
    };
  } catch {
    const iso = date.toISOString();
    return {
      dateStr: iso.slice(0, 10),
      timeStr: iso.slice(11, 16),
      dayOfWeek: date.getUTCDay(),
    };
  }
}

async function startServer() {
  const vapidKeys = getOrCreateVapidKeys();
  const contactEmail = process.env.VAPID_SUBJECT || 'mailto:notifications@stridepace.app';
  webpush.setVapidDetails(contactEmail, vapidKeys.publicKey, vapidKeys.privateKey);

  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, timestamp: new Date().toISOString()});
  });

  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({publicKey: vapidKeys.publicKey});
  });

  app.post('/api/push/subscribe', (req, res) => {
    const {
      clientId,
      subscription,
      timezone,
      activeDays,
      style,
      slots,
      goals,
      streakDays,
      habitDaysCompleted,
      habitGoalDays,
      lastMachine,
    } = req.body || {};
    if (!clientId || typeof clientId !== 'string') {
      res.status(400).json({error: 'clientId is required'});
      return;
    }

    const store = loadStore();
    const existing = store.subscriptions[clientId];
    store.subscriptions[clientId] = {
      clientId,
      subscription: subscription ?? existing?.subscription ?? null,
      timezone: typeof timezone === 'string' && timezone ? timezone : existing?.timezone || 'UTC',
      activeDays: Array.isArray(activeDays) ? activeDays : existing?.activeDays || [0, 1, 2, 3, 4, 5, 6],
      style: style || existing?.style || 'habit21',
      slots: Array.isArray(slots) ? slots : existing?.slots || [],
      goals: Array.isArray(goals) ? goals : existing?.goals || [],
      streakDays: typeof streakDays === 'number' ? streakDays : existing?.streakDays || 0,
      habitDaysCompleted:
        typeof habitDaysCompleted === 'number'
          ? habitDaysCompleted
          : existing?.habitDaysCompleted || 0,
      habitGoalDays:
        typeof habitGoalDays === 'number' ? habitGoalDays : existing?.habitGoalDays || 21,
      lastMachine: typeof lastMachine === 'string' ? lastMachine : existing?.lastMachine,
      lastSentBySlot: existing?.lastSentBySlot || {},
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    res.json({
      ok: true,
      hasPushSubscription: Boolean(store.subscriptions[clientId].subscription),
    });
  });

  app.post('/api/push/schedule', (req, res) => {
    const {
      clientId,
      timezone,
      activeDays,
      style,
      slots,
      goals,
      streakDays,
      habitDaysCompleted,
      habitGoalDays,
      lastMachine,
    } = req.body || {};
    if (!clientId || typeof clientId !== 'string') {
      res.status(400).json({error: 'clientId is required'});
      return;
    }

    const store = loadStore();
    const existing = store.subscriptions[clientId];
    store.subscriptions[clientId] = {
      clientId,
      subscription: existing?.subscription ?? null,
      timezone: typeof timezone === 'string' && timezone ? timezone : existing?.timezone || 'UTC',
      activeDays: Array.isArray(activeDays) ? activeDays : existing?.activeDays || [0, 1, 2, 3, 4, 5, 6],
      style: style || existing?.style || 'habit21',
      slots: Array.isArray(slots) ? slots : existing?.slots || [],
      goals: Array.isArray(goals) ? goals : existing?.goals || [],
      streakDays: typeof streakDays === 'number' ? streakDays : existing?.streakDays || 0,
      habitDaysCompleted:
        typeof habitDaysCompleted === 'number'
          ? habitDaysCompleted
          : existing?.habitDaysCompleted || 0,
      habitGoalDays:
        typeof habitGoalDays === 'number' ? habitGoalDays : existing?.habitGoalDays || 21,
      lastMachine: typeof lastMachine === 'string' ? lastMachine : existing?.lastMachine,
      lastSentBySlot: existing?.lastSentBySlot || {},
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    res.json({ok: true});
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const {clientId} = req.body || {};
    if (!clientId || typeof clientId !== 'string') {
      res.status(400).json({error: 'clientId is required'});
      return;
    }
    const store = loadStore();
    if (store.subscriptions[clientId]) {
      store.subscriptions[clientId].subscription = null;
      store.subscriptions[clientId].updatedAt = new Date().toISOString();
      saveStore(store);
    }
    res.json({ok: true});
  });

  app.post('/api/push/send-test', async (req, res) => {
    const {clientId, slotId = 'manual'} = req.body || {};
    if (!clientId || typeof clientId !== 'string') {
      res.status(400).json({error: 'clientId is required'});
      return;
    }

    const store = loadStore();
    const record = store.subscriptions[clientId];
    if (!record) {
      res.status(404).json({error: 'No schedule saved for this device yet'});
      return;
    }

    const payload = buildNotificationPayload(record, slotId);

    if (!record.subscription) {
      const entry: PushDeliveryRecord = {
        id: `${Date.now()}`,
        clientId,
        title: payload.title,
        body: payload.body,
        slotId,
        sentAt: new Date().toISOString(),
        status: 'simulated',
        detail: 'No Web Push endpoint registered; returned payload for local notification.',
      };
      store.history.unshift(entry);
      saveStore(store);
      res.json({ok: true, deliveredVia: 'local', payload, record: entry});
      return;
    }

    try {
      await webpush.sendNotification(record.subscription, JSON.stringify(payload));
      const entry: PushDeliveryRecord = {
        id: `${Date.now()}`,
        clientId,
        title: payload.title,
        body: payload.body,
        slotId,
        sentAt: new Date().toISOString(),
        status: 'delivered',
      };
      store.history.unshift(entry);
      saveStore(store);
      res.json({ok: true, deliveredVia: 'web-push', payload, record: entry});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Push delivery failed';
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as {statusCode?: number}).statusCode)
          : undefined;
      if (statusCode === 404 || statusCode === 410) {
        record.subscription = null;
      }
      const entry: PushDeliveryRecord = {
        id: `${Date.now()}`,
        clientId,
        title: payload.title,
        body: payload.body,
        slotId,
        sentAt: new Date().toISOString(),
        status: 'failed',
        detail: message,
      };
      store.history.unshift(entry);
      saveStore(store);
      res.json({ok: true, deliveredVia: 'local', payload, record: entry, pushError: message});
    }
  });

  app.get('/api/push/history/:clientId', (req, res) => {
    const {clientId} = req.params;
    const store = loadStore();
    const items = store.history.filter((h) => h.clientId === clientId).slice(0, 15);
    res.json({history: items});
  });

  // Daily background scheduler: runs every 30 seconds to dispatch due Web Push notifications
  const schedulerInterval = setInterval(async () => {
    const store = loadStore();
    const now = new Date();
    let changed = false;

    for (const record of Object.values(store.subscriptions)) {
      const subscription = record.subscription;
      if (!subscription) continue;
      const {dateStr, timeStr, dayOfWeek} = getLocalDateParts(now, record.timezone);
      if (!record.activeDays.includes(dayOfWeek)) continue;

      for (const slot of record.slots) {
        if (!slot.enabled) continue;
        if (slot.time !== timeStr) continue;
        if (record.lastSentBySlot[slot.id] === dateStr) continue;

        record.lastSentBySlot[slot.id] = dateStr;
        changed = true;

        const payload = buildNotificationPayload(record, slot.id);
        try {
          await webpush.sendNotification(subscription, JSON.stringify(payload));
          store.history.unshift({
            id: `${Date.now()}-${slot.id}`,
            clientId: record.clientId,
            title: payload.title,
            body: payload.body,
            slotId: slot.id,
            sentAt: now.toISOString(),
            status: 'delivered',
          });
        } catch (err: unknown) {
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as {statusCode?: number}).statusCode)
              : undefined;
          if (statusCode === 404 || statusCode === 410) {
            record.subscription = null;
          }
          store.history.unshift({
            id: `${Date.now()}-${slot.id}`,
            clientId: record.clientId,
            title: payload.title,
            body: payload.body,
            slotId: slot.id,
            sentAt: now.toISOString(),
            status: 'failed',
            detail: err instanceof Error ? err.message : 'Failed',
          });
        }
      }
    }

    if (changed) {
      saveStore(store);
    }
  }, 30_000);

  schedulerInterval.unref?.();

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.use((req, res, next) => {
      const urlPath = req.url?.split('?')[0] || '';
      if (urlPath === '/@vite/client' || urlPath.includes('bundledDevClient')) {
        const origWrite = res.write.bind(res);
        const origEnd = res.end.bind(res);
        const chunks: Buffer[] = [];

        res.write = ((chunk: unknown, ...args: unknown[]) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          return true;
        }) as typeof res.write;

        res.end = ((chunk?: unknown, ...args: unknown[]) => {
          if (chunk && typeof chunk !== 'function') {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          const raw = Buffer.concat(chunks).toString('utf8');
          const patched = raw
            .replace(/await wsTransport\.connect\(handlers\);/g, 'return;')
            .replace(/ws\.send\(JSON\.stringify\(data\)\);/g, 'ws?.send(JSON.stringify(data));');
          res.removeHeader('Content-Length');
          res.setHeader('Content-Length', Buffer.byteLength(patched));
          res.write = origWrite;
          res.end = origEnd;
          return origEnd(patched);
        }) as typeof res.end;
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Stride & Pace server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
