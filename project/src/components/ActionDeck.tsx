import { useEffect, useState } from 'react';
import {
  MessageSquareWarning,
  Check,
  Download,
  PhoneCall,
  CheckSquare,
  Square,
  WifiOff,
  Navigation,
  Siren,
  Share2,
  Volume2,
  Square as StopIcon,
} from 'lucide-react';
import type { LookupResult } from '../types/telemetry';
import {
  buildSmsHref,
  buildSosMessage,
  downloadOfflineBrief,
} from '../utils/offlineBrief';
import { isSpeechSupported, speakBrief, stopSpeaking } from '../utils/voiceBrief';

interface ActionDeckProps {
  data: LookupResult;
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
  cachedAt,
}: ActionDeckProps) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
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

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    return () => stopSpeaking();
  }, [data]);

  const handleToggleVoice = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else {
      const ok = speakBrief(data, () => setSpeaking(false));
      setSpeaking(ok);
    }
  };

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
  const { commsWindow } = data.guidance;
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

      {/* 1. Comms Status */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-semibold text-white">
              {commsWindow.label}
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-300">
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
      </div>

      {/* 2. Streamlined Emergency Actions: 2 Primary CTAs + Quiet Utility Row */}
      <div className="space-y-2.5 p-4">
        <a
          href={buildSmsHref(data)}
          className="btn-ember inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5420]"
        >
          <MessageSquareWarning className="h-4 w-4" />
          Send SOS Text with GPS
        </a>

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

        {/* Quiet inline utility actions (no heavy boxes) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <a
            href="tel:911"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-red-300 transition hover:bg-red-500/15 hover:text-red-200"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            911
          </a>

          <div className="flex items-center gap-0.5">
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-pressed={speaking}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  speaking
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                }`}
              >
                {speaking ? (
                  <>
                    <StopIcon className="h-3 w-3 fill-current" />
                    Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    Read Aloud
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleCopySos}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => downloadOfflineBrief(data)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              <Download className="h-3.5 w-3.5" />
              Brief
            </button>
          </div>
        </div>
      </div>

      {/* 3. Pre-Blackout Survival Checklist */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-[13px] font-semibold text-zinc-200">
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

        {/* Compact Offline Signal Backup Reference */}
        <div className="mt-4 border-t border-white/[0.06] pt-3.5 text-[11px] leading-relaxed text-zinc-400">
          <p className="font-semibold text-zinc-200">If Cell Bars Disappear</p>
          <p className="mt-1">
            Use SMS over voice, step into clear sky for Satellite SOS, or tune NOAA
            Weather Radio{' '}
            <span className="font-mono-tech text-zinc-200">162.400–162.550 MHz</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
