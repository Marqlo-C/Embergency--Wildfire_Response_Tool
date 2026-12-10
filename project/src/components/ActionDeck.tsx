import { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  MessageSquareWarning,
  Check,
  Download,
  PhoneCall,
  Compass,
  CheckSquare,
  Square,
  WifiOff,
  Clock,
  Navigation,
  Siren,
  Share2,
} from 'lucide-react';
import type { LookupResult } from '../types/telemetry';
import {
  buildSmsHref,
  buildSosMessage,
  downloadOfflineBrief,
} from '../utils/offlineBrief';

interface ActionDeckProps {
  data: LookupResult;
  alarmActive: boolean;
  onToggleAlarm: () => void;
  cachedAt: string | null;
}

const CHECKLIST_STORAGE_KEY = 'embergency:pre-blackout-checklist:v1';

const CHECKLIST_ITEMS = [
  {
    id: 'sms-pin',
    label: 'Text GPS pin & direction to an out-of-area contact',
    sub: 'SMS clears congested towers faster than voice calls',
  },
  {
    id: 'offline-brief',
    label: 'Save this offline escape brief before signal drops',
    sub: 'Includes fire vector, NOAA radio bands & emergency numbers',
  },
  {
    id: 'low-power',
    label: 'Enable Low Power Mode & Wi-Fi Calling on all devices',
    sub: 'Extends battery if regional power (PSPS) shuts off',
  },
  {
    id: 'sat-radio',
    label: 'Stage NOAA Weather Radio (162.400–162.550 MHz) / Satellite SOS',
    sub: 'Backup channel if local cellular backhaul fails',
  },
  {
    id: 'go-bag',
    label: 'Load vehicle facing outward; verify official Genasys / CAL FIRE zone',
    sub: 'Do not wait for a late alert if smoke or embers arrive',
  },
];

export function ActionDeck({
  data,
  alarmActive,
  onToggleAlarm,
  cachedAt,
}: ActionDeckProps) {
  const [copied, setCopied] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore storage errors
    }
  }, [checked]);

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopySos = async () => {
    const text = buildSosMessage(data);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Embergency Alert · ${data.city.name}`,
          text,
        });
        return;
      } catch {
        // user dismissed or share unsupported; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // clipboard blocked
    }
  };

  const completedCount = CHECKLIST_ITEMS.filter((item) => checked[item.id]).length;
  const { commsWindow, evacuationLabel, evacuationBearingDeg, downwindTowardCity } =
    data.guidance;
  const primaryHospital = data.safeHavens?.[0] ?? null;
  const primaryRouteUrl = primaryHospital
    ? `https://www.google.com/maps/dir/?api=1&origin=${data.city.lat},${data.city.lon}&destination=${primaryHospital.lat},${primaryHospital.lon}&travelmode=driving`
    : null;
  const liveNwsAlerts = (data.alerts || []).filter((a) => !a.isHistorical);

  return (
    <div className="divide-y divide-white/[0.08]">
      {/* Official Live NWS Alerts (when active for this exact coordinate) */}
      {liveNwsAlerts.length > 0 && (
        <div className="bg-red-950/40 px-5 py-3.5">
          {liveNwsAlerts.slice(0, 2).map((alert) => (
            <div key={alert.id} className="flex items-start gap-2.5">
              <Siren className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-200">
                  Official NWS Alert: {alert.event}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">
                  {alert.headline}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. Comms Window & Egress Directive */}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock
                className={`h-4 w-4 ${
                  commsWindow.status === 'imminent'
                    ? 'text-red-400'
                    : commsWindow.status === 'degrading'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
              />
              <h3 className="font-display text-base font-semibold text-white">
                {commsWindow.label}
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              {commsWindow.detail}
            </p>
          </div>
          {cachedAt && (
            <span
              title={`Cached locally at ${new Date(cachedAt).toLocaleTimeString()}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 font-mono-tech text-[10px] text-zinc-400"
            >
              <WifiOff className="h-3 w-3 text-emerald-400" />
              Cached
            </span>
          )}
        </div>

        {evacuationLabel && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
            <div className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-emerald-400" />
              <div>
                <p className="text-xs font-medium text-zinc-200">
                  Safe Exit:{' '}
                  <span className="font-semibold text-emerald-300">
                    Head {evacuationLabel}
                  </span>
                </p>
                <p className="text-[11px] text-zinc-400">
                  {downwindTowardCity
                    ? 'Angled away from downwind ember-cast plume'
                    : 'Direct opposite vector from wildfire epicenter'}
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-xs font-semibold tabular-nums text-emerald-300">
              {evacuationBearingDeg}°
            </span>
          </div>
        )}
      </div>

      {/* 2. Immediate Pre-Blackout Actions */}
      <div className="space-y-2.5 p-5">
        <p className="text-xs font-semibold text-zinc-200">
          Act Before Signal Drops
        </p>

        {/* Primary SOS SMS + Copy */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={buildSmsHref(data)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5420] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#e54819] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5420]"
          >
            <MessageSquareWarning className="h-4 w-4" />
            Send SOS SMS
          </a>

          <button
            type="button"
            onClick={handleCopySos}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-zinc-100 transition hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Alert Copied
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 text-zinc-300" />
                Share / Copy GPS
              </>
            )}
          </button>
        </div>

        {/* One-Tap Real Road Routing to Nearest Safe Hospital */}
        {primaryHospital && primaryRouteUrl && (
          <a
            href={primaryRouteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs transition hover:bg-emerald-500/20"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Navigation className="h-4 w-4 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-emerald-200">
                  Drive to {primaryHospital.name}
                </p>
                <p className="truncate text-[11px] text-emerald-300/75">
                  {primaryHospital.distanceFromCityMiles} mi ·{' '}
                  {primaryHospital.awayFromFire
                    ? 'Away from fire corridor'
                    : 'Nearest acute hospital'}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono-tech text-[11px] font-semibold text-emerald-300">
              Maps →
            </span>
          </a>
        )}

        {/* Acoustic Alarm + Offline Download + 911 */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={onToggleAlarm}
            aria-pressed={alarmActive}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
              alarmActive
                ? 'border-red-500/60 bg-red-600 text-white shadow-lg shadow-red-950/60'
                : 'border-red-500/30 bg-red-500/10 text-red-200 hover:bg-red-500/20'
            }`}
          >
            {alarmActive ? (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Silence Siren
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Sound Alarm
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => downloadOfflineBrief(data)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
          >
            <Download className="h-3.5 w-3.5 text-zinc-300" />
            Offline Brief
          </button>

          <a
            href="tel:911"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-200"
          >
            <PhoneCall className="h-3.5 w-3.5 text-red-400" />
            Call 911
          </a>
        </div>
      </div>

      {/* 3. Pre-Blackout Survival Checklist */}
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-zinc-200">
            Pre-Blackout Comms Checklist
          </h4>
          <span className="font-mono-tech text-[11px] tabular-nums text-zinc-400">
            {completedCount}/{CHECKLIST_ITEMS.length} ready
          </span>
        </div>

        <ul className="mt-3 space-y-2">
          {CHECKLIST_ITEMS.map((item) => {
            const isDone = Boolean(checked[item.id]);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className="group flex w-full items-start gap-2.5 rounded-lg py-1 text-left transition hover:bg-white/[0.03]"
                >
                  {isDone ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 group-hover:text-zinc-300" />
                  )}
                  <div>
                    <p
                      className={`text-xs font-medium leading-snug ${
                        isDone ? 'text-zinc-500 line-through' : 'text-zinc-200'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] text-zinc-500">{item.sub}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
