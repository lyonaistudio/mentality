/// <reference lib="webworker" />
// Service worker : appli hors ligne (précache) et notifications du rappel de 17h.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

self.addEventListener('message', (e) => {
  if ((e.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

interface PushData { title?: string; body?: string; url?: string; tag?: string }

self.addEventListener('push', (event) => {
  let d: PushData = {};
  try { d = (event.data?.json() as PushData) ?? {}; } catch { d = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(d.title ?? 'Mentality', {
    body: d.body ?? 'Créatine : 3 à 5 g avant la salle.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag ?? 'creatine',
    data: { url: d.url ?? './?ouvrir=creatine' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data as { url?: string } | null)?.url ?? './?ouvrir=creatine', self.registration.scope).href;
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope)) {
        await c.focus();
        c.postMessage({ type: 'ouvrir', cible: 'creatine' });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

// L'abonnement a changé (renouvelé par le navigateur) : on prévient le Worker.
self.addEventListener('pushsubscriptionchange', (event) => {
  const e = event as Event & { oldSubscription?: PushSubscription | null; newSubscription?: PushSubscription | null; waitUntil(p: Promise<unknown>): void };
  e.waitUntil((async () => {
    const meta = await readMeta(['server', 'deviceId', 'push']);
    const server = meta.server as { url?: string; code?: string } | undefined;
    const deviceId = meta.deviceId as string | undefined;
    const push = meta.push as { name?: string } | undefined;
    if (!server?.url || !server.code || !deviceId) return;
    let sub = e.newSubscription ?? null;
    if (!sub) {
      const key = e.oldSubscription?.options.applicationServerKey;
      if (!key) return;
      sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    }
    await fetch(`${server.url.replace(/\/+$/, '')}/push/subscription`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Code': server.code },
      body: JSON.stringify({ deviceId, name: push?.name ?? '', subscription: sub.toJSON() }),
    });
  })());
});

function readMeta(keys: string[]): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const open = indexedDB.open('mentality');
    open.onerror = () => resolve({});
    open.onsuccess = () => {
      const idb = open.result;
      if (!idb.objectStoreNames.contains('meta')) { idb.close(); resolve({}); return; }
      const store = idb.transaction('meta', 'readonly').objectStore('meta');
      const out: Record<string, unknown> = {};
      let left = keys.length;
      for (const k of keys) {
        const r = store.get(k);
        r.onsuccess = () => { out[k] = (r.result as { value?: unknown } | undefined)?.value; if (--left === 0) { idb.close(); resolve(out); } };
        r.onerror = () => { if (--left === 0) { idb.close(); resolve(out); } };
      }
    };
  });
}
