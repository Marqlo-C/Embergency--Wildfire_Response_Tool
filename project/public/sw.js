/* Embergency service worker: offline support + background wildfire alerts.
 *
 * Offline: the app shell, the last lookups and the map tiles you've viewed (or
 * saved along your escape route) are kept on the device, so the brief, route
 * and hospitals still show with no signal.
 *
 * Alerts: pushes carry no payload. On a push we ask the server what the alert
 * is (/api/push/latest) and show it as a notification.
 */
const VERSION = 'v1';
const SHELL = `shell-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;
const TILES = 'tiles-v1';
const API = 'api-v1';
const MAX_TILES = 1500;

const TILE_HOSTS = ['tile.openstreetmap.org', 'server.arcgisonline.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png']))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => ![SHELL, RUNTIME, TILES, API].includes(k)).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimTiles() {
  const cache = await caches.open(TILES);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request, { ignoreSearch: cacheName === SHELL });
    if (hit) return hit;
    throw new Error('offline');
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Vite dev server internals: never cache.
  if (url.pathname.startsWith('/@') || url.pathname.startsWith('/src/') || url.pathname.includes('node_modules')) return;

  if (req.mode === 'navigate') {
    // Fresh page when online, last copy of the app when not.
    event.respondWith(
      networkFirst(req, SHELL).catch(async () => (await caches.match('/')) || Response.error())
    );
    return;
  }

  if (TILE_HOSTS.some((h) => url.hostname.endsWith(h))) {
    event.respondWith(
      cacheFirst(req, TILES).then((res) => {
        trimTiles();
        return res;
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    if (url.pathname === '/api/lookup') {
      event.respondWith(networkFirst(req, API));
      return;
    }
    if (url.pathname.startsWith('/api/')) return; // other API calls: live only
    if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
      event.respondWith(cacheFirst(req, RUNTIME)); // hashed build files never change
      return;
    }
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req, RUNTIME));
  }
});

// The page asks us to keep map tiles along the escape route for offline use.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'cache-tiles' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.slice(0, 400);
  event.waitUntil(
    (async () => {
      const cache = await caches.open(TILES);
      let saved = 0;
      for (const u of urls) {
        if (await cache.match(u)) {
          saved += 1;
          continue;
        }
        try {
          const res = await fetch(u, { mode: 'cors' });
          if (res.ok) {
            await cache.put(u, res);
            saved += 1;
          }
        } catch {
          /* skip tiles that fail */
        }
      }
      await trimTiles();
      event.source?.postMessage({ type: 'tiles-cached', saved, total: urls.length });
    })()
  );
});

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let msg = { title: 'Embergency', body: 'Wildfire conditions changed near a saved place. Open Embergency.', url: '/' };
      try {
        const sub = await self.registration.pushManager.getSubscription();
        if (sub) {
          const res = await fetch(`/api/push/latest?endpoint=${encodeURIComponent(sub.endpoint)}`, { cache: 'no-store' });
          if (res.ok) msg = { ...msg, ...(await res.json()) };
        }
      } catch {
        /* show the generic message */
      }
      await self.registration.showNotification(msg.title, {
        body: msg.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: 'embergency-alert',
        renotify: true,
        requireInteraction: msg.level === 'siren',
        vibrate: msg.level === 'siren' ? [400, 150, 400, 150, 800] : [200],
        data: { url: msg.url || '/' },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) {
        if ('focus' in w) {
          await w.navigate(target).catch(() => {});
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    })()
  );
});
