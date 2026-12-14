/// <reference lib="webworker" />
import {cleanupOutdatedCaches, precacheAndRoute} from 'workbox-precaching';
import {registerRoute} from 'workbox-routing';
import {CacheFirst, StaleWhileRevalidate} from 'workbox-strategies';

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{url: string; revision: string | null}>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

registerRoute(
  ({url}) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
  })
);

registerRoute(
  ({request}) => request.destination === 'image',
  new StaleWhileRevalidate({
    cacheName: 'images-cache',
  })
);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

interface PushPayload {
  title?: string;
  body?: string;
  tag?: string;
  url?: string;
  goalId?: string;
  slotId?: string;
}

self.addEventListener('push', (event) => {
  let data: PushPayload = {
    title: 'Stride & Pace — Daily Check-in',
    body: 'Time to log today’s movement and keep your streak alive.',
    tag: 'stridepace-daily-reminder',
    url: '/?action=quick-log',
  };

  if (event.data) {
    try {
      const parsed = event.data.json() as PushPayload;
      data = {...data, ...parsed};
    } catch {
      const text = event.data.text();
      if (text) {
        data.body = text;
      }
    }
  }

  const options = {
    body: data.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: data.tag || 'stridepace-daily-reminder',
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: data.url || '/?action=quick-log',
      goalId: data.goalId,
      slotId: data.slotId,
    },
    actions: [
      {
        action: 'log',
        title: 'Log Progress',
      },
      {
        action: 'snooze',
        title: 'Remind in 1h',
      },
    ],
  } as NotificationOptions;

  event.waitUntil(self.registration.showNotification(data.title || 'Stride & Pace', options));
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const targetUrl = (notification.data?.url as string) || '/?action=quick-log';

  notification.close();

  if (action === 'snooze') {
    event.waitUntil(
      new Promise<void>((resolve) => {
        setTimeout(() => {
          self.registration
            .showNotification('Stride & Pace — Snoozed Reminder', {
              body: 'Your 1-hour snooze is up. Ready to log your session?',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'stridepace-snoozed-reminder',
              data: {url: '/?action=quick-log'},
            })
            .finally(resolve);
        }, 60 * 60 * 1000);
      })
    );
    return;
  }

  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'NOTIFICATION_CLICK',
            action: action || 'open',
            goalId: notification.data?.goalId,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
