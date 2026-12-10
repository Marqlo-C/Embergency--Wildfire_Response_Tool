import {
  Wind,
  Droplets,
  Thermometer,
  Info,
  ExternalLink,
  PhoneCall,
} from 'lucide-react';
import { FireWeatherTimeline } from './FireWeatherTimeline';
import { FireTrendSummary } from './FireTrendSummary';
import { officialLinks } from '../utils/officialResources';
import type { LookupResult } from '../types/telemetry';
import { useT } from '../utils/i18n';

interface TelemetryPanelProps {
  data: LookupResult;
}

function aqiBadgeClass(aqi: number) {
  if (aqi <= 50) return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  if (aqi <= 100) return 'bg-yellow-500/15 text-yellow-200 border-yellow-500/35';
  if (aqi <= 150) return 'bg-orange-500/15 text-orange-200 border-orange-500/35';
  if (aqi <= 200) return 'bg-red-500/20 text-red-200 border-red-500/40';
  if (aqi <= 300) return 'bg-purple-500/20 text-purple-200 border-purple-500/40';
  return 'bg-rose-600/25 text-rose-200 border-rose-500/50';
}

export function TelemetryPanel({ data }: TelemetryPanelProps) {
  const { t } = useT();
  const aq = data.airQuality;

  return (
    <div className="divide-y divide-white/[0.08]">
      {data.fireWeather && (
        <div className="p-4">
          <FireWeatherTimeline weather={data.fireWeather} />
        </div>
      )}

      {data.notice && (
        <div className="flex items-start gap-2.5 bg-amber-500/[0.08] px-4 py-3 text-xs text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="leading-relaxed">{data.notice}</p>
        </div>
      )}

      {/* 1. Smoke & Air Quality (6-Zone EPA Spectrum) */}
      {aq && (
        <div className="p-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-white">
                Smoke &amp; Air Quality
              </h2>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-bold leading-none tabular-nums text-white">
                  {aq.epaAqi}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 tabular-nums text-[11px] font-semibold ${aqiBadgeClass(aq.epaAqi)}`}
                >
                  {aq.category}
                </span>
              </div>
            </div>
            <span className="tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">
              US EPA AQI
            </span>
          </div>

          <div className="relative mt-3 h-2 w-full rounded-full bg-gradient-to-r from-emerald-400 via-yellow-400 via-45% via-orange-500 via-65% via-red-500 to-rose-700">
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B0D13] bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)] transition-all duration-500"
              style={{
                left: `${Math.max(2, Math.min(98, Math.round((aq.epaAqi / 450) * 100)))}%`,
              }}
            />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-zinc-300">{aq.advice}</p>

          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/[0.06] pt-2.5 text-xs">
            <div>
              <dt className="text-zinc-500">PM2.5</dt>
              <dd className="tabular-nums font-semibold text-zinc-100">
                {aq.pm25} µg/m³
              </dd>
            </div>
            {aq.pm10 !== null && (
              <div>
                <dt className="text-zinc-500">PM10</dt>
                <dd className="tabular-nums font-semibold text-zinc-100">
                  {aq.pm10} µg/m³
                </dd>
              </div>
            )}
            {aq.co !== null && (
              <div>
                <dt className="text-zinc-500">CO</dt>
                <dd className="tabular-nums font-semibold text-zinc-100">
                  {aq.co} µg/m³
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* 2. Wildfire Proximity */}
      <div className="p-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-[15px] font-semibold text-white">
            {t('Wildfire Details')}
          </span>
          {data.fire && (
            <span className="tabular-nums text-xs font-medium text-[#FF7A3D]">
              {data.fire.distanceMiles} mi away
            </span>
          )}
        </div>

        {data.fire ? (
          <div className="mt-2">
            <p className="text-[13.5px] font-medium text-zinc-100">{data.fire.name}</p>
            <p className="mt-0.5 text-xs text-zinc-400">
              {data.comms.corridorAddress}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-2.5 text-xs">
              <div>
                <dt className="text-zinc-500">Burn Area</dt>
                <dd className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-100">
                  {data.fire.acres !== null
                    ? `${data.fire.acres.toLocaleString()} ac`
                    : 'Active'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Containment</dt>
                <dd className="mt-0.5 tabular-nums text-sm font-semibold text-zinc-100">
                  {data.fire.containment !== null
                    ? `${data.fire.containment}%`
                    : 'Unreported'}
                </dd>
              </div>
            </dl>
            {data.fireTrend && <FireTrendSummary trend={data.fireTrend} />}
          </div>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-emerald-300">
            No active wildfires detected within 150 miles of {data.city.name}.
          </p>
        )}
      </div>

      {/* 3. Fire-Weather & Wind */}
      {data.weather && (
        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-semibold text-white">
              {t('Fire Weather')}
            </span>
            <span className="text-xs text-zinc-400">{data.weather.condition}</span>
          </div>

          <dl className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div>
              <dt className="flex items-center gap-1 text-zinc-500">
                <Thermometer className="h-3.5 w-3.5 text-orange-400" />
                Temp
              </dt>
              <dd className="mt-1 tabular-nums text-sm font-semibold text-white">
                {data.weather.tempF}°F
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-zinc-500">
                <Wind className="h-3.5 w-3.5 text-sky-400" />
                Wind
              </dt>
              <dd className="mt-1 tabular-nums text-sm font-semibold text-white">
                {data.weather.windMph} mph{' '}
                <span className="text-xs font-normal text-zinc-400">
                  {data.weather.windDir}
                </span>
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-zinc-500">
                <Droplets className="h-3.5 w-3.5 text-cyan-400" />
                Humidity
              </dt>
              <dd
                className={`mt-1 tabular-nums text-sm font-semibold ${
                  data.weather.humidity <= 20 ? 'text-red-400' : 'text-white'
                }`}
              >
                {data.weather.humidity}%
              </dd>
            </div>
          </dl>

          {data.fire && data.guidance.windPushLabel && (
            <p
              className={`mt-3 border-t border-white/[0.06] pt-2.5 text-xs ${
                data.guidance.downwindTowardCity ? 'text-red-300' : 'text-zinc-400'
              }`}
            >
              {data.guidance.downwindTowardCity
                ? `Downwind Alert: Wind is pushing smoke and embers ${data.guidance.windPushLabel} toward ${data.city.name}.`
                : `Wind push is ${data.guidance.windPushLabel}, angled away from ${data.city.name}.`}
            </p>
          )}
        </div>
      )}

      {/* 4. Official Resources */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-xs">
        {officialLinks(data.city).map((link) => (
          <a
            key={link.label}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-zinc-400 transition hover:text-white"
          >
            {link.label}
            <ExternalLink className="h-3 w-3" />
          </a>
        ))}
        <a
          href="tel:211"
          className="inline-flex items-center gap-1 text-emerald-300 transition hover:text-emerald-200"
        >
          <PhoneCall className="h-3 w-3" />
          Dial 211
        </a>
      </div>
    </div>
  );
}
