import { useEffect, useState } from 'react';
import {
  MessageSquareWarning,
  Download,
  PhoneCall,
  Navigation,
  Share2,
  Check,
  Radio,
  ArrowUpRight,
  ClipboardList,
  MoreHorizontal,
  BellRing,
  Volume2,
} from 'lucide-react';
import type { LookupResult } from '../types/telemetry';
import {
  buildSmsHref,
  buildHeadingSmsHref,
  downloadOfflineBrief,
} from '../utils/offlineBrief';
import { loadPlan, planHasContent } from '../utils/householdPlan';
import { PlanModal } from './PlanModal';
import { Menu } from './Menu';
import { useT } from '../utils/i18n';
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

const CHIP =
  'inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] px-2 py-1.5 text-zinc-300 transition hover:bg-white/[0.06] hover:text-white';

export function ActionDeck({ data }: ActionDeckProps) {
  const { t } = useT();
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

  // Prefer the device's live GPS fix; fall back to the searched location.
  const currentPosition = () =>
    new Promise<{ lat: number; lon: number; live: boolean }>((resolve) => {
      const fallback = { lat: data.city.lat, lon: data.city.lon, live: false };
      if (!navigator.geolocation) return resolve(fallback);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, live: true }),
        () => resolve(fallback),
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60_000 }
      );
    });

  // Live sharing has to happen inside Google Maps (no site can open that screen
  // directly), so open the app on your spot and show the two taps it takes.
  const [liveHint, setLiveHint] = useState(false);
  const handleLiveLocation = async () => {
    const { lat, lon } = await currentPosition();
    setLiveHint(true);
    window.setTimeout(() => setLiveHint(false), 12_000);
    window.open(
      `https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(5)},${lon.toFixed(5)}&zoom=17`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleShareLocation = async () => {
    const { lat, lon, live } = await currentPosition();
    const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const text =
      `${live ? 'My location' : `Location near ${data.city.name}`} as of ${time}: ` +
      `https://maps.google.com/?q=${lat.toFixed(5)},${lon.toFixed(5)}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'My location', text });
        return;
      } catch {
        // dismissed or unsupported: fall back to clipboard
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

  // Household plan (contacts, meeting spot...), stored on this device.
  const [planOpen, setPlanOpen] = useState(false);
  const [hasPlan, setHasPlan] = useState(() => planHasContent(loadPlan()));
  // Recompute sms links when the plan changes.
  const [, setPlanVersion] = useState(0);
  useEffect(() => {
    const onChange = () => {
      setHasPlan(planHasContent(loadPlan()));
      setPlanVersion((v) => v + 1);
    };
    window.addEventListener('embergency:plan-changed', onChange);
    return () => window.removeEventListener('embergency:plan-changed', onChange);
  }, []);

  const completedCount = CHECKLIST_ITEMS.filter((item) => checked[item.id]).length;
  const { commsWindow } = data.guidance;
  const g = data.guidance;
  const escapeUrl =
    data.fire && g.evacuationTarget
      ? `https://www.google.com/maps/dir/?api=1&origin=${data.city.lat},${data.city.lon}&destination=${g.evacuationTarget[0]},${g.evacuationTarget[1]}&travelmode=driving`
      : null;
  // Closest hospital with an ER (the list is sorted ER-first, so pick by distance).
  const primaryHospital =
    [...(data.safeHavens ?? [])]
      .filter((h) => h.er !== false)
      .sort((a, b) => a.distanceFromCityMiles - b.distanceFromCityMiles)[0] ??
    data.safeHavens?.[0] ??
    null;
  const primaryRouteUrl = primaryHospital
    ? `https://www.google.com/maps/dir/?api=1&origin=${data.city.lat},${data.city.lon}&destination=${primaryHospital.lat},${primaryHospital.lon}&travelmode=driving`
    : null;

  return (
    <div className="divide-y divide-white/[0.08]">
      <PlanModal open={planOpen} onClose={() => setPlanOpen(false)} />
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
        <div className="flex gap-2">
          <a
            href={buildSmsHref(data)}
            className="btn-ember inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 text-[13px] font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5420]"
          >
            <MessageSquareWarning className="h-4 w-4" />
            {t('Send SOS with GPS')}
          </a>
          <a
            href="tel:911"
            aria-label="Call 911"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-3 text-[13px] font-semibold text-red-200 transition hover:bg-red-500/20"
          >
            <PhoneCall className="h-4 w-4" />
            911
          </a>
        </div>

        {(escapeUrl || (primaryHospital && primaryRouteUrl)) && (
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-emerald-400/20 bg-emerald-500/[0.05] text-xs">
            {escapeUrl && (
              <a
                href={escapeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-3 py-2.5 transition hover:bg-emerald-500/[0.08]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15">
                  <Navigation className="h-3.5 w-3.5 text-emerald-300" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-emerald-100">
                    {g.evacuationDestination ?? `Head ${g.evacuationLabel ?? 'away from the fire'}`}
                  </span>
                  <span className="block truncate text-[11px] text-emerald-300/70">
                    {t('Evacuation route')}
                    {g.evacuationRouteMiles != null && ` · ${g.evacuationRouteMiles} mi · ${g.evacuationRouteMinutes} min`}
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-300/60 transition group-hover:text-emerald-200" />
              </a>
            )}
            {primaryHospital && primaryRouteUrl && (
              <a
                href={primaryRouteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-3 py-2 transition hover:bg-white/[0.04]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[13px] font-bold leading-none text-emerald-300">
                  +
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-zinc-200">{primaryHospital.name}</span>
                  <span className="block truncate text-[11px] text-zinc-500">
                    {t(primaryHospital.er ? 'Nearest ER' : 'Nearest hospital')} · {primaryHospital.distanceFromCityMiles} mi
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-zinc-200" />
              </a>
            )}
          </div>
        )}

        {/* Share and tools: three buttons, the rest in menus */}
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          {buildHeadingSmsHref(data) ? (
            <a href={buildHeadingSmsHref(data)!} title={t('Tell family')} className={CHIP}>
              <MessageSquareWarning className="h-3.5 w-3.5" />
              {t('Tell family')}
            </a>
          ) : (
            <button type="button" onClick={() => setPlanOpen(true)} className={CHIP}>
              <ClipboardList className="h-3.5 w-3.5" />
              {t('Plan')}
            </button>
          )}

          <Menu
            label={copied ? t('Copied') : t('Location')}
            icon={<Share2 className="h-3.5 w-3.5" />}
            items={[
              { label: t('Live location'), hint: 'Google Maps', icon: <Radio className="h-3.5 w-3.5" />, onSelect: handleLiveLocation },
              { label: t('Send pin'), hint: t('One-time map link'), icon: <Share2 className="h-3.5 w-3.5" />, onSelect: handleShareLocation },
            ]}
          />

          <Menu
            label={t('More')}
            icon={<MoreHorizontal className="h-3.5 w-3.5" />}
            dot={!hasPlan}
            items={[
              {
                label: t('Household plan'),
                hint: hasPlan ? t('Contacts, meeting spot') : t('Not set up yet'),
                icon: <ClipboardList className="h-3.5 w-3.5" />,
                onSelect: () => setPlanOpen(true),
              },
              ...(isSpeechSupported()
                ? [
                    {
                      label: speaking ? t('Stop reading') : t('Read aloud'),
                      icon: <Volume2 className="h-3.5 w-3.5" />,
                      onSelect: handleToggleVoice,
                    },
                  ]
                : []),
              { label: t('Download brief'), hint: '.txt', icon: <Download className="h-3.5 w-3.5" />, onSelect: () => downloadOfflineBrief(data) },
            ]}
          />
        </div>

        {data.alertSignup && (
          <a
            href={data.alertSignup.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-lg px-1 text-[11px] text-amber-200/90 transition hover:text-amber-100"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{data.alertSignup.label}</span>
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </a>
        )}
      </div>

      {liveHint && (
        <p role="status" className="mx-4 -mt-2 mb-3 rounded-lg border border-sky-400/20 bg-sky-500/[0.08] px-3 py-2 text-[11px] leading-relaxed text-sky-100">
          {t('In Google Maps, tap your')} <b>{t('blue dot')}</b>, {t('then')} <b>{t('Share location')}</b>,{' '}
          {t('and pick')} &ldquo;{t('Until you turn this off.')}&rdquo;
        </p>
      )}

      {/* 3. Pre-Blackout Survival Checklist */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-[13px] font-semibold text-zinc-200">
            {t('Pre-Blackout Comms Checklist')}
          </h4>
          <span className="tabular-nums text-[11px] tabular-nums text-zinc-400">
            {completedCount}/{CHECKLIST_ITEMS.length} {t('ready')}
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
            style={{ width: `${(completedCount / CHECKLIST_ITEMS.length) * 100}%` }}
          />
        </div>

        <ul className="mt-2.5 space-y-1.5">
          {CHECKLIST_ITEMS.map((item) => {
            const isDone = Boolean(checked[item.id]);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  role="checkbox"
                  aria-checked={isDone}
                  className="group flex w-full items-start gap-2.5 rounded-lg py-1 text-left transition hover:bg-white/[0.03]"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-all duration-200 ${
                      isDone
                        ? 'border-emerald-400 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.35)]'
                        : 'border-zinc-600 bg-white/[0.02] group-hover:border-zinc-400'
                    }`}
                  >
                    <Check
                      strokeWidth={3.5}
                      className={`h-2.5 w-2.5 text-[#06070a] transition-all duration-200 ${
                        isDone ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                      }`}
                    />
                  </span>
                  <span
                    className={`text-xs leading-snug transition-colors ${
                      isDone ? 'text-zinc-500' : 'text-zinc-200'
                    }`}
                  >
                    {t(item.label)}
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
