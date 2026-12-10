import {
  Flame,
  Radio,
  Wind,
  Droplets,
  Thermometer,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { LookupResult, ThreatLevel } from '../types/telemetry';

interface TelemetryPanelProps {
  data: LookupResult | null;
  loading: boolean;
}

const THREAT_STYLES: Record<
  ThreatLevel,
  { badge: string; border: string; bar: string; bg: string }
> = {
  critical: {
    badge: 'bg-red-500/20 text-red-300 border-red-500/40',
    border: 'border-red-500/30',
    bar: 'bg-gradient-to-r from-orange-500 to-red-500',
    bg: 'bg-red-950/20',
  },
  high: {
    badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    border: 'border-orange-500/30',
    bar: 'bg-gradient-to-r from-amber-500 to-orange-500',
    bg: 'bg-orange-950/20',
  },
  moderate: {
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    border: 'border-amber-500/30',
    bar: 'bg-amber-400',
    bg: 'bg-amber-950/15',
  },
  clear: {
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    border: 'border-emerald-500/25',
    bar: 'bg-emerald-400',
    bg: 'bg-emerald-950/15',
  },
};

export function TelemetryPanel({ data, loading }: TelemetryPanelProps) {
  if (loading && !data) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-2xl border border-white/10 bg-[#111318]"
          />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const style = THREAT_STYLES[data.threat.level];
  const ThreatIcon =
    data.threat.level === 'clear'
      ? ShieldCheck
      : data.threat.level === 'critical'
        ? ShieldAlert
        : AlertTriangle;

  return (
    <div className="flex flex-col gap-4">
      {/* Notice banner if demo fallback */}
      {data.notice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="leading-relaxed">{data.notice}</p>
        </div>
      )}

      {/* 1. Threat Assessment Card */}
      <section
        className={`rounded-2xl border ${style.border} ${style.bg} p-5 backdrop-blur-md`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ThreatIcon className="h-5 w-5 text-zinc-100" />
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-wider text-zinc-400">
                Threat Index · {data.city.name}
                {data.city.state ? `, ${data.city.state}` : ''}
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono-tech text-xs font-semibold tracking-wider ${style.badge}`}
                >
                  {data.threat.label}
                </span>
                <span className="font-mono-tech text-xs text-zinc-400">
                  {data.threat.score}/100
                </span>
              </div>
            </div>
          </div>

          <span
            className={`rounded-full border px-2.5 py-1 font-mono-tech text-[10px] uppercase tracking-wider ${
              data.mode === 'live'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-orange-500/30 bg-orange-500/10 text-orange-300'
            }`}
          >
            {data.mode === 'live'
              ? data.fireSource
                ? `Live · ${data.fireSource}`
                : 'Live Feed'
              : data.scenarioLabel || 'Simulated'}
          </span>
        </div>

        {/* Threat score meter */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
            style={{ width: `${data.threat.score}%` }}
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-zinc-300">
          {data.threat.summary}
        </p>
      </section>

      {/* 2. Nearest Wildfire Card */}
      <section className="rounded-2xl border border-white/10 bg-[#111318] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Flame className="h-4 w-4 text-[#FF5420]" />
            <span>Wildfire Proximity</span>
          </div>
          {data.fire && (
            <span className="font-mono-tech text-xs font-medium text-[#FF7A3D]">
              {data.fire.distanceMiles} mi away
            </span>
          )}
        </div>

        {data.fire ? (
          <div className="mt-3 space-y-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                {data.fire.name}
              </h3>
              <p className="mt-0.5 font-mono-tech text-xs text-zinc-400">
                {data.fire.lat.toFixed(4)}°N, {Math.abs(data.fire.lon).toFixed(4)}°W
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/5 bg-[#171A21] p-3">
                <p className="text-[11px] text-zinc-400">Burn Area</p>
                <p className="mt-0.5 font-mono-tech text-sm font-semibold text-zinc-100">
                  {data.fire.acres !== null
                    ? `${data.fire.acres.toLocaleString()} ac`
                    : 'Active'}
                </p>
              </div>
              <div className="rounded-xl border border-white/5 bg-[#171A21] p-3">
                <p className="text-[11px] text-zinc-400">Containment</p>
                <p className="mt-0.5 font-mono-tech text-sm font-semibold text-zinc-100">
                  {data.fire.containment !== null
                    ? `${data.fire.containment}%`
                    : 'Unreported'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-sm text-emerald-200">
            No active wildfires detected within 150 miles of {data.city.name}.
          </div>
        )}
      </section>

      {/* 3. Communications Corridor Risk Card */}
      <section className="rounded-2xl border border-white/10 bg-[#111318] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Radio className="h-4 w-4 text-amber-400" />
            <span>Comms Corridor Exposure</span>
          </div>
          {data.comms.riskRadiusMiles > 0 && (
            <span className="font-mono-tech text-xs text-amber-300">
              {data.comms.riskRadiusMiles} mi zone
            </span>
          )}
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/5 bg-[#171A21] p-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7A3D]" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Nearest Resolved Corridor
            </p>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-zinc-100">
              {data.comms.corridorAddress}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-zinc-400">
          {data.comms.note}
        </p>

        {data.comms.sectors.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.comms.sectors.map((sector) => {
              const pill =
                sector.status === 'At Risk'
                  ? 'border-red-500/35 bg-red-500/10 text-red-300'
                  : sector.status === 'Degraded'
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
              return (
                <span
                  key={sector.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${pill}`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {sector.name}: {sector.status}
                </span>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Fire-Weather Conditions Card */}
      {data.weather && (
        <section className="rounded-2xl border border-white/10 bg-[#111318] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Fire-Weather Telemetry
            </span>
            <span className="text-xs text-zinc-400">{data.weather.condition}</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/5 bg-[#171A21] p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <Thermometer className="h-3.5 w-3.5 text-orange-400" />
                Temp
              </div>
              <p className="mt-1 font-mono-tech text-sm font-semibold text-white">
                {data.weather.tempF}°F
              </p>
            </div>
            <div className="rounded-xl border border-white/5 bg-[#171A21] p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <Wind className="h-3.5 w-3.5 text-sky-400" />
                Wind
              </div>
              <p className="mt-1 font-mono-tech text-sm font-semibold text-white">
                {data.weather.windMph} mph{' '}
                <span className="text-xs text-zinc-400">{data.weather.windDir}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/5 bg-[#171A21] p-2.5">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                <Droplets className="h-3.5 w-3.5 text-cyan-400" />
                Humidity
              </div>
              <p
                className={`mt-1 font-mono-tech text-sm font-semibold ${
                  data.weather.humidity <= 20 ? 'text-red-400' : 'text-white'
                }`}
              >
                {data.weather.humidity}%
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
