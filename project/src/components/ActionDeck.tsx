import { useEffect, useState } from 'react';
import {
  MessageSquareWarning,
  Check,
  Download,
  PhoneCall,
  CheckSquare,
  Square,
  Navigation,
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
}

const CHECKLIST_STORAGE_KEY = 'embergency:pre-blackout-checklist:v1';

const CHECKLIST_ITEMS = [
  { id: 'sms-pin', label: 'Text GPS pin to an out-of-area contact' },
  { id: 'offline-brief', label: 'Save offline escape brief before signal drops' },
  { id: 'low-power', label: 'Enable Low Power Mode & Wi-Fi Calling' },
  { id: 'sat-radio', label: 'Prep Satellite SOS or NOAA Radio (162.400–162.550 MHz)' },
  { id: 'go-bag', label: 'Park facing outward & confirm official evacuation zone' },
];

export function ActionDeck({ data }: ActionDeckProps) {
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

  return (
    <div className="divide-y divide-white/[0.08]">
      {/* 1. Comms Status */}
      <div className="p-4">
        <h3 className="font-display text-[15px] font-semibold text-white">
          {commsWindow.label}
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-300">
          {commsWindow.detail}
        </p>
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
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs shadow-[inset_0_1px_0_rgba(52,211,153,0.12)] transition hover:border-emerald-400/35 hover:bg-emerald-500/[0.12]"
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

        <ul className="mt-2.5 space-y-1.5">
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
                  <span
                    className={`text-xs leading-snug ${
                      isDone ? 'text-zinc-500 line-through' : 'text-zinc-200'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
