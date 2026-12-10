/**
 * Service worker helpers: offline caching and background push alerts.
 * The worker itself lives in public/sw.js.
 */

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  const register = () =>
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline support is a bonus; the app works without it */
    });
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

export interface WatchedPlace {
  label: string;
  lat: number;
  lon: number;
}

export type PushSupport = 'supported' | 'unsupported' | 'needs-install' | 'blocked';

/** Whether background alerts can work in this browser right now. */
export function pushSupport(): PushSupport {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return 'unsupported';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  // iOS only allows web push for apps added to the Home Screen.
  if (ios && !standalone) return 'needs-install';
  if (!('PushManager' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return 'supported';
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Subscribe this browser to background alerts for the given places. */
export async function enableBackgroundAlerts(places: WatchedPlace[]): Promise<{ ok: boolean; message: string }> {
  const support = pushSupport();
  if (support === 'needs-install')
    return { ok: false, message: 'On iPhone, add Embergency to your Home Screen first (Share → Add to Home Screen), then turn this on there.' };
  if (support === 'blocked') return { ok: false, message: 'Notifications are blocked for this site. Allow them in your browser settings.' };
  if (support === 'unsupported') return { ok: false, message: "This browser can't receive background alerts." };

  const config = await fetch('/api/push/config').then((r) => r.json()).catch(() => null);
  if (!config?.enabled || !config.publicKey) return { ok: false, message: "Background alerts aren't set up on this server yet." };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, message: 'Notifications were not allowed.' };

  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(config.publicKey) }));

  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), places }),
  });
  if (!res.ok) return { ok: false, message: "Couldn't save your alert settings. Try again." };
  return { ok: true, message: `Watching ${places.map((p) => p.label).join(', ')} every 10 minutes, even with the app closed.` };
}

export async function disableBackgroundAlerts(): Promise<void> {
  const sub = await currentPushSubscription();
  if (!sub) return;
  await fetch('/api/push/subscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

// ---------------------------------------------------------------------------
// Offline map: keep tiles along the escape route.
// ---------------------------------------------------------------------------

function tileXY(lat: number, lon: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return [x, y];
}

/**
 * Tile URLs covering a route (plus one tile of margin) at a few zoom levels.
 * Capped so we stay well within OpenStreetMap's tile usage policy.
 */
export function routeTileUrls(path: [number, number][], zooms = [11, 12, 13, 14], cap = 350): string[] {
  const urls = new Set<string>();
  for (const z of zooms) {
    for (let i = 0; i < path.length; i += Math.max(1, Math.floor(path.length / 400))) {
      const [x, y] = tileXY(path[i][0], path[i][1], z);
      const pad = z <= 12 ? 1 : 0;
      for (let dx = -pad; dx <= pad; dx++)
        for (let dy = -pad; dy <= pad; dy++) urls.add(`https://tile.openstreetmap.org/${z}/${x + dx}/${y + dy}.png`);
    }
    if (urls.size >= cap) break;
  }
  return [...urls].slice(0, cap);
}

/** Ask the service worker to keep these tiles; resolves with how many were saved. */
export async function saveTilesOffline(urls: string[]): Promise<{ saved: number; total: number } | null> {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.ready;
  if (!reg.active) return null;
  return new Promise((resolve) => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'tiles-cached') return;
      navigator.serviceWorker.removeEventListener('message', onMessage);
      resolve({ saved: e.data.saved, total: e.data.total });
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    reg.active!.postMessage({ type: 'cache-tiles', urls });
    window.setTimeout(() => resolve(null), 60_000);
  });
}

/**
 * Everything needed with no signal: the current brief (kept in local storage)
 * and the map along the escape route plus street detail at the start.
 */
export async function saveOfflineKit(
  city: { lat: number; lon: number },
  route: [number, number][] | null | undefined,
  target: [number, number] | null | undefined
): Promise<{ saved: number; total: number } | null> {
  const path: [number, number][] =
    route && route.length > 1 ? route : target ? [[city.lat, city.lon], target] : [[city.lat, city.lon]];
  const urls = [...routeTileUrls(path), ...routeTileUrls([[city.lat, city.lon]], [15, 16], 50)];
  return saveTilesOffline(urls).catch(() => null);
}
