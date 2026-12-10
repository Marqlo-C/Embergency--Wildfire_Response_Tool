import { useState } from 'react';
import {
  Radio,
  MapPin,
  ExternalLink,
  Wind,
  PhoneCall,
  Smartphone,
  ShieldAlert,
  Navigation,
  Building2,
} from 'lucide-react';
import type {
  AirQualityInfo,
  CityInfo,
  CommsSector,
  SafeHaven,
} from '../types/telemetry';

interface TowerExplorerProps {
  towers: CommsSector[];
  towerSource?: string;
  safeHavens: SafeHaven[];
  city: CityInfo;
  selectedId: string | null;
  onSelectPoint: (id: string) => void;
  airQuality: AirQualityInfo | null;
}

function formatCarrierName(raw: string): string {
  // Convert shouting ALL-CAPS FCC names to clean Title Case while preserving acronyms
  if (raw !== raw.toUpperCase()) return raw;
  const acronyms = new Set(['LLC', 'LP', 'INC', 'USA', 'MSA', 'AT&T', 'PCS', 'CA', 'CO', 'OR', 'WA', 'HI', 'NV', 'AZ', 'TX', 'NY', 'US']);
  return raw
    .split(/\s+/)
    .map((word) => {
      const stripped = word.replace(/[^A-Z0-9&]/g, '');
      if (acronyms.has(stripped)) return word;
      return word.charAt(0) + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function formatAddress(raw?: string): string {
  if (!raw) return '';
  const acronyms = new Set(['CA', 'CO', 'OR', 'WA', 'HI', 'NV', 'AZ', 'TX', 'NY', 'NE', 'NW', 'SE', 'SW', 'US']);
  return raw
    .split(' ')
    .map((word) => {
      const stripped = word.replace(/[^A-Za-z]/g, '');
      if (acronyms.has(stripped.toUpperCase()) && stripped.length <= 2) {
        return word.toUpperCase();
      }
      if (word === word.toUpperCase() && stripped.length > 2) {
        return word.charAt(0) + word.slice(1).toLowerCase();
      }
      return word;
    })
    .join(' ');
}

function aqiColors(aqi: number) {
  if (aqi <= 50)
    return {
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      bar: 'bg-emerald-400',
    };
  if (aqi <= 100)
    return {
      badge: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/35',
      bar: 'bg-yellow-400',
    };
  if (aqi <= 150)
    return {
      badge: 'bg-orange-500/15 text-orange-200 border-orange-500/35',
      bar: 'bg-orange-400',
    };
  if (aqi <= 200)
    return {
      badge: 'bg-red-500/20 text-red-200 border-red-500/40',
      bar: 'bg-red-500',
    };
  if (aqi <= 300)
    return {
      badge: 'bg-purple-500/20 text-purple-200 border-purple-500/40',
      bar: 'bg-purple-500',
    };
  return {
    badge: 'bg-rose-600/25 text-rose-200 border-rose-500/50',
    bar: 'bg-rose-500',
  };
}

export function TowerExplorer({
  towers,
  towerSource,
  safeHavens,
  city,
  selectedId,
  onSelectPoint,
  airQuality,
}: TowerExplorerProps) {
  const [listTab, setListTab] = useState<'towers' | 'hospitals'>('towers');
  const aqiStyle = airQuality ? aqiColors(airQuality.epaAqi) : null;

  return (
    <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Real FCC Cell Towers & Nearest Open Hospitals */}
      <div className="panel-surface overflow-hidden rounded-2xl lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-1 rounded-lg bg-[#08090C] p-1">
            <button
              type="button"
              onClick={() => setListTab('towers')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                listTab === 'towers'
                  ? 'bg-[#1A1D26] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Radio className="h-3.5 w-3.5 text-amber-400" />
              Cell Towers
              <span className="font-mono-tech text-[10px] text-zinc-400">
                ({towers.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setListTab('hospitals')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                listTab === 'hospitals'
                  ? 'bg-[#1A1D26] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Building2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="sm:hidden">Hospitals</span>
              <span className="hidden sm:inline">Hospitals &amp; Routing</span>
              <span className="font-mono-tech text-[10px] text-zinc-400">
                ({safeHavens.length})
              </span>
            </button>
          </div>

          <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
            {listTab === 'towers'
              ? towerSource === 'FCC ULS'
                ? 'FCC Registered'
                : towerSource || 'Corridor'
              : 'HIFLD Acute Care'}
          </span>
        </div>

        {listTab === 'towers' ? (
          towers.length > 0 ? (
            <div className="max-h-[340px] divide-y divide-white/[0.06] overflow-y-auto">
              {towers.map((tower) => {
                const isSelected = selectedId === tower.id;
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
                    onClick={() => onSelectPoint(tower.id)}
                    className={`flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition ${
                      isSelected ? 'bg-[#FF5420]/10' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            tower.status === 'At Risk'
                              ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.75)]'
                              : tower.status === 'Degraded'
                                ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                                : 'bg-emerald-400'
                          }`}
                        />
                        <p className="truncate text-[13.5px] font-medium text-zinc-100">
                          {formatCarrierName(tower.name)}
                        </p>
                        {tower.callsign && (
                          <span className="shrink-0 font-mono-tech text-[10px] text-zinc-500">
                            {tower.callsign}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-4 text-xs text-zinc-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-zinc-500" />
                          {formatAddress(tower.address) ||
                            `${tower.lat.toFixed(4)}, ${tower.lon.toFixed(4)}`}
                        </span>
                        {tower.heightMeters && (
                          <span className="font-mono-tech text-[11px] text-zinc-500">
                            {tower.heightMeters}m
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
              No registered cell towers found within the immediate scan radius of{' '}
              {city.name}.
            </div>
          )
        ) : safeHavens.length > 0 ? (
          <div className="max-h-[340px] divide-y divide-white/[0.06] overflow-y-auto">
            {safeHavens.map((hosp) => {
              const isSelected = selectedId === hosp.id;
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${city.lat},${city.lon}&destination=${hosp.lat},${hosp.lon}&travelmode=driving`;
              return (
                <div
                  key={hosp.id}
                  className={`flex flex-col justify-between gap-3 px-5 py-3.5 transition sm:flex-row sm:items-center ${
                    isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPoint(hosp.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {hosp.name}
                      </p>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold ${
                          hosp.awayFromFire
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                            : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                        }`}
                      >
                        {hosp.awayFromFire ? 'Away from fire' : 'Near corridor'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {hosp.address}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tech text-[11px] text-zinc-500">
                      <span>{hosp.distanceFromCityMiles} mi from {city.name}</span>
                      {hosp.trauma && (
                        <span>
                          {/trauma|level/i.test(hosp.trauma)
                            ? hosp.trauma
                            : `Trauma ${hosp.trauma}`}
                        </span>
                      )}
                      {hosp.beds && <span>{hosp.beds} beds</span>}
                      {hosp.helipad && <span>Helipad</span>}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    {hosp.phone && (
                      <a
                        href={`tel:${hosp.phone.replace(/[^0-9+]/g, '')}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-white/25 hover:text-white"
                      >
                        <PhoneCall className="h-3.5 w-3.5 text-zinc-400" />
                        Call
                      </a>
                    )}
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Route
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-5 py-8 text-center text-xs text-zinc-400">
            No acute-care hospitals found within 30 miles of {city.name}. Dial 911 for
            emergency dispatch.
          </div>
        )}
      </div>

      {/* Right: Smoke & Air Quality + If Signal Drops Playbook */}
      <div className="panel-surface flex flex-col divide-y divide-white/[0.08] overflow-hidden rounded-2xl lg:col-span-5">
        {airQuality && aqiStyle && (
          <div id="smoke-air-quality" className="scroll-mt-28 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Wind className="h-4 w-4 shrink-0 text-sky-400" />
                  <h2 className="whitespace-nowrap font-display text-[17px] font-semibold text-white">
                    Smoke &amp; Air Quality
                  </h2>
                </div>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="font-display text-3xl font-bold leading-none tabular-nums text-white">
                    {airQuality.epaAqi}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded border px-2 py-0.5 font-mono-tech text-[11px] font-semibold ${aqiStyle.badge}`}
                  >
                    {airQuality.category}
                  </span>
                </div>
              </div>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">
                US EPA AQI
              </span>
            </div>

            {/* 6-Zone EPA Spectrum Bar with live position pip */}
            <div className="relative mt-3.5 h-2 w-full rounded-full bg-gradient-to-r from-emerald-400 via-yellow-400 via-45% via-orange-500 via-65% via-red-500 to-rose-700">
              <div
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B0D13] bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)] transition-all duration-500"
                style={{
                  left: `${Math.max(2, Math.min(98, Math.round((airQuality.epaAqi / 450) * 100)))}%`,
                }}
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

        <div className="p-5">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#FF5420]" />
            <h3 className="font-display text-[15px] font-semibold text-white">
              If Your Cell Service Drops
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
            <li>
              <strong className="font-medium text-zinc-200">Text, don&apos;t call:</strong>{' '}
              SMS queues and slips through damaged towers when voice lines fail.
            </li>
            <li>
              <strong className="font-medium text-zinc-200">
                Satellite SOS &amp; Wi-Fi:
              </strong>{' '}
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
