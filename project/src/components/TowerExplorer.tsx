import {
  Radio,
  MapPin,
  ExternalLink,
  Wind,
  PhoneCall,
  Smartphone,
  ShieldAlert,
} from 'lucide-react';
import type { AirQualityInfo, CommsSector } from '../types/telemetry';

interface TowerExplorerProps {
  towers: CommsSector[];
  towerSource?: string;
  selectedTowerId: string | null;
  onSelectTower: (tower: CommsSector) => void;
  airQuality: AirQualityInfo | null;
  cityName: string;
}

function aqiColors(aqi: number) {
  if (aqi <= 50) return { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', bar: 'bg-emerald-400' };
  if (aqi <= 100) return { badge: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/35', bar: 'bg-yellow-400' };
  if (aqi <= 150) return { badge: 'bg-orange-500/15 text-orange-200 border-orange-500/35', bar: 'bg-orange-400' };
  if (aqi <= 200) return { badge: 'bg-red-500/20 text-red-200 border-red-500/40', bar: 'bg-red-500' };
  if (aqi <= 300) return { badge: 'bg-purple-500/20 text-purple-200 border-purple-500/40', bar: 'bg-purple-500' };
  return { badge: 'bg-rose-600/25 text-rose-200 border-rose-500/50', bar: 'bg-rose-500' };
}

export function TowerExplorer({
  towers,
  towerSource,
  selectedTowerId,
  onSelectTower,
  airQuality,
  cityName,
}: TowerExplorerProps) {
  const aqiStyle = airQuality ? aqiColors(airQuality.epaAqi) : null;

  return (
    <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Real Registered Cell Towers List */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#101217] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Nearby Cell Towers
            </h2>
            <span className="font-mono-tech text-xs text-zinc-500">
              {towers.length} in corridor
            </span>
          </div>
          {towerSource && (
            <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
              {towerSource === 'FCC ULS' ? 'FCC Registered' : towerSource}
            </span>
          )}
        </div>

        {towers.length > 0 ? (
          <div className="max-h-[340px] divide-y divide-white/[0.06] overflow-y-auto">
            {towers.map((tower) => {
              const isSelected = selectedTowerId === tower.id;
              const statusStyle =
                tower.status === 'At Risk'
                  ? 'border-red-500/40 bg-red-500/15 text-red-200'
                  : tower.status === 'Degraded'
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';

              return (
                <button
                  key={tower.id}
                  type="button"
                  onClick={() => onSelectTower(tower)}
                  className={`flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition ${
                    isSelected
                      ? 'bg-[#FF5420]/10'
                      : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {tower.name}
                      </p>
                      {tower.callsign && (
                        <span className="shrink-0 font-mono-tech text-[10px] text-zinc-500">
                          {tower.callsign}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-zinc-500" />
                        {tower.address || `${tower.lat.toFixed(4)}, ${tower.lon.toFixed(4)}`}
                      </span>
                      {tower.heightMeters && (
                        <span className="font-mono-tech text-[11px] text-zinc-500">
                          {tower.heightMeters}m {tower.structureType?.toLowerCase()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider ${statusStyle}`}
                    >
                      {tower.status}
                    </span>
                    {tower.distanceToFireMiles !== null &&
                      tower.distanceToFireMiles !== undefined && (
                        <span className="font-mono-tech text-[11px] text-zinc-400">
                          {tower.distanceToFireMiles} mi to fire
                        </span>
                      )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-8 text-center text-xs text-zinc-400">
            No registered cell towers found within the immediate scan radius of {cityName}.
          </div>
        )}
      </div>

      {/* Right: Smoke & Air Quality + If Signal Drops Playbook */}
      <div className="flex flex-col divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/10 bg-[#101217] lg:col-span-5">
        {/* Smoke & Air Quality Advisory */}
        {airQuality && aqiStyle && (
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind className="h-4 w-4 text-sky-400" />
                <h2 className="font-display text-base font-semibold text-white">
                  Smoke &amp; Air Quality
                </h2>
              </div>
              <span
                className={`rounded border px-2 py-0.5 font-mono-tech text-[11px] font-semibold ${aqiStyle.badge}`}
              >
                AQI {airQuality.epaAqi} · {airQuality.category}
              </span>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${aqiStyle.bar}`}
                style={{ width: `${Math.min(100, Math.round((airQuality.epaAqi / 350) * 100))}%` }}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-zinc-300">
              {airQuality.advice}
            </p>

            <dl className="mt-3.5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/[0.06] pt-3 text-xs">
              <div>
                <dt className="text-zinc-500">PM2.5 Smoke</dt>
                <dd className="font-mono-tech font-semibold text-zinc-100">
                  {airQuality.pm25} µg/m³
                </dd>
              </div>
              {airQuality.pm10 !== null && (
                <div>
                  <dt className="text-zinc-500">PM10 Ash</dt>
                  <dd className="font-mono-tech font-semibold text-zinc-100">
                    {airQuality.pm10} µg/m³
                  </dd>
                </div>
              )}
              {airQuality.co !== null && (
                <div>
                  <dt className="text-zinc-500">Carbon Monoxide</dt>
                  <dd className="font-mono-tech font-semibold text-zinc-100">
                    {airQuality.co} µg/m³
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* If Cell Bars Disappear Playbook */}
        <div className="p-5">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#FF5420]" />
            <h3 className="font-display text-sm font-semibold text-white">
              If Your Cell Service Drops
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
            <li>
              <strong className="font-medium text-zinc-200">Text, don&apos;t call:</strong>{' '}
              SMS queues and slips through damaged towers when voice lines fail.
            </li>
            <li>
              <strong className="font-medium text-zinc-200">Satellite SOS &amp; Wi-Fi:</strong>{' '}
              Step into clear sky for iPhone/Android Satellite SOS, or enable Wi-Fi
              Calling if power remains.
            </li>
            <li>
              <strong className="font-medium text-zinc-200">NOAA Weather Radio:</strong>{' '}
              Tune{' '}
              <span className="font-mono-tech text-zinc-200">
                162.400 – 162.550 MHz
              </span>{' '}
              for continuous evacuation orders without cellular service.
            </li>
          </ul>
        </div>

        {/* Official Emergency Links */}
        <div className="flex flex-wrap items-center gap-2 p-4">
          <a
            href="https://www.fire.ca.gov/incidents"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[#FF5420]" />
            CAL FIRE Incidents
            <ExternalLink className="h-3 w-3 text-zinc-500" />
          </a>
          <a
            href="https://protect.genasys.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
          >
            Evacuation Zones
            <ExternalLink className="h-3 w-3 text-zinc-500" />
          </a>
          <a
            href="tel:211"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
          >
            <PhoneCall className="h-3.5 w-3.5 text-emerald-400" />
            Dial 211 Shelter Info
          </a>
        </div>
      </div>
    </section>
  );
}
