import { useEffect, useState } from 'react';
import { BellRing, Plus, X } from 'lucide-react';
import type { LookupResult } from '../types/telemetry';
import {
  currentPushSubscription,
  disableBackgroundAlerts,
  enableBackgroundAlerts,
  pushSupport,
  type WatchedPlace,
} from '../utils/pwa';
import { useT } from '../utils/i18n';

const PLACES_KEY = 'embergency:watched-places:v1';
const MAX_PLACES = 5;

function loadPlaces(): WatchedPlace[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PLACES_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, MAX_PLACES) : [];
  } catch {
    return [];
  }
}

/**
 * Background alerts: the server checks each watched place every 10 minutes and
 * sends a push notification when danger is new or worse, even with the app closed.
 */
export function BackgroundAlerts({ data }: { data: LookupResult | null }) {
  const [places, setPlaces] = useState<WatchedPlace[]>(loadPlaces);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { t } = useT();

  useEffect(() => {
    currentPushSubscription().then((s) => setEnabled(Boolean(s)));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PLACES_KEY, JSON.stringify(places));
    } catch {
      /* storage unavailable */
    }
  }, [places]);

  const current: WatchedPlace | null =
    data && data.mode === 'live'
      ? { label: data.city.name, lat: Number(data.city.lat.toFixed(4)), lon: Number(data.city.lon.toFixed(4)) }
      : null;
  const alreadyWatched = current ? places.some((p) => Math.abs(p.lat - current.lat) < 0.005 && Math.abs(p.lon - current.lon) < 0.005) : true;

  const sync = async (next: WatchedPlace[], turnOn = enabled) => {
    setPlaces(next);
    if (!turnOn) return;
    if (next.length === 0) {
      await disableBackgroundAlerts();
      setEnabled(false);
      setMessage('Background alerts are off.');
      return;
    }
    setBusy(true);
    const result = await enableBackgroundAlerts(next).catch(() => ({ ok: false, message: 'Something went wrong. Try again.' }));
    setBusy(false);
    setEnabled(result.ok);
    setMessage(result.message);
  };

  const toggle = async () => {
    if (enabled) {
      setBusy(true);
      await disableBackgroundAlerts();
      setBusy(false);
      setEnabled(false);
      setMessage('Background alerts are off.');
      return;
    }
    const list = places.length ? places : current ? [current] : [];
    if (!list.length) {
      setMessage('Search a live address or city first, then add it here.');
      return;
    }
    await sync(list, true);
  };

  const support = typeof window !== 'undefined' ? pushSupport() : 'unsupported';

  return (
    <div className="mt-3.5 space-y-2 border-t border-white/[0.07] pt-3 text-[11px]">
      <div className="flex items-center justify-between">
        <p className="tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">{t('Alerts when closed')}</p>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={toggle}
          disabled={busy}
          className={`relative h-5 w-9 rounded-full transition ${enabled ? 'bg-emerald-500' : 'bg-white/15'} disabled:opacity-60`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${enabled ? 'left-[18px]' : 'left-0.5'}`} />
          <span className="sr-only">Background alerts</span>
        </button>
      </div>

      {places.length > 0 && (
        <ul className="space-y-1">
          {places.map((p) => (
            <li key={`${p.lat},${p.lon}`} className="flex items-center justify-between gap-2 text-zinc-300">
              <span className="truncate">{p.label}</span>
              <button
                type="button"
                aria-label={`Stop watching ${p.label}`}
                onClick={() => sync(places.filter((q) => q !== p))}
                className="rounded p-0.5 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && !alreadyWatched && places.length < MAX_PLACES && (
        <button
          type="button"
          onClick={() => sync([...places, current])}
          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200"
        >
          <Plus className="h-3 w-3" />
          Watch {current.label}
        </button>
      )}

      <p className="leading-relaxed text-zinc-500">
        {message ??
          (support === 'needs-install'
            ? 'On iPhone, add Embergency to your Home Screen to get these.'
            : t('Checks every 10 minutes and notifies you when a fire gets close or an evacuation alert is issued.'))}
      </p>
      {enabled && (
        <p className="inline-flex items-center gap-1 text-emerald-300/80">
          <BellRing className="h-3 w-3" /> On for {places.length} place{places.length === 1 ? '' : 's'}
        </p>
      )}
    </div>
  );
}
