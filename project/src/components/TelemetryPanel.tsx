import {
  Flame,
  Radio,
  Wind,
  Droplets,
  Thermometer,
  MapPin,
  Info,
} from 'lucide-react';
import type { LookupResult } from '../types/telemetry';

interface TelemetryPanelProps {
  data: LookupResult;
}

export function TelemetryPanel({ data }: TelemetryPanelProps) {
  return (
    <div className="divide-y divide-white/[0.08]">
      {data.notice && (
        <div className="flex items-start gap-2.5 bg-amber-500/[0.08] px-5 py-3 text-xs text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="leading-relaxed">{data.notice}</p>
        </div>
      )}

      {/* 1. Wildfire Proximity */}
      <div className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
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
          <div className="mt-3">
            <h3 className="font-display text-lg font-semibold text-white">
              {data.fire.name}
            </h3>
            <p className="mt-0.5 font-mono-tech text-xs text-zinc-400">
              {data.fire.lat.toFixed(4)}°N, {Math.abs(data.fire.lon).toFixed(4)}°W
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/[0.06] pt-3.5 text-xs">
              <div>
                <dt className="text-zinc-500">Burn Area</dt>
                <dd className="mt-0.5 font-mono-tech text-sm font-semibold text-zinc-100">
                  {data.fire.acres !== null
                    ? `${data.fire.acres.toLocaleString()} ac`
                    : 'Active'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Containment</dt>
                <dd className="mt-0.5 font-mono-tech text-sm font-semibold text-zinc-100">
                  {data.fire.containment !== null
                    ? `${data.fire.containment}%`
                    : 'Unreported'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="mt-2.5 text-xs leading-relaxed text-emerald-300">
            No active wildfires detected within 150 miles of {data.city.name}.
          </p>
        )}
      </div>

      {/* 2. Communications Corridor Exposure */}
      <div className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Radio className="h-4 w-4 text-amber-400" />
            <span>Comms Corridor Exposure</span>
          </div>
          {data.comms.riskRadiusMiles > 0 && (
            <span className="font-mono-tech text-xs text-amber-300">
              {data.comms.riskRadiusMiles} mi zone
            </span>
          )}
        </div>

        <div className="mt-3 flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7A3D]" />
          <p className="text-xs font-medium leading-relaxed text-zinc-100">
            {data.comms.corridorAddress}
          </p>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
          {data.comms.note}
        </p>

        {data.comms.sectors.length > 0 && (
          <ul className="mt-3.5 space-y-1.5 border-t border-white/[0.06] pt-3 text-xs">
            {data.comms.sectors.slice(0, 4).map((sector) => {
              const color =
                sector.status === 'At Risk'
                  ? 'text-red-300'
                  : sector.status === 'Degraded'
                    ? 'text-amber-300'
                    : 'text-emerald-300';
              return (
                <li
                  key={sector.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate text-zinc-300">{sector.name}</span>
                  <span className={`shrink-0 font-mono-tech text-[11px] font-semibold ${color}`}>
                    {sector.distanceToFireMiles !== null && sector.distanceToFireMiles !== undefined
                      ? `${sector.distanceToFireMiles} mi · `
                      : ''}
                    {sector.status}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 3. Fire-Weather & Wind Alignment */}
      {data.weather && (
        <div className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200">
              Fire-Weather Telemetry
            </span>
            <span className="text-xs text-zinc-400">{data.weather.condition}</span>
          </div>

          <dl className="mt-3.5 grid grid-cols-3 gap-4 text-xs">
            <div>
              <dt className="flex items-center gap-1 text-zinc-500">
                <Thermometer className="h-3.5 w-3.5 text-orange-400" />
                Temp
              </dt>
              <dd className="mt-1 font-mono-tech text-sm font-semibold text-white">
                {data.weather.tempF}°F
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-zinc-500">
                <Wind className="h-3.5 w-3.5 text-sky-400" />
                Wind
              </dt>
              <dd className="mt-1 font-mono-tech text-sm font-semibold text-white">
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
                className={`mt-1 font-mono-tech text-sm font-semibold ${
                  data.weather.humidity <= 20 ? 'text-red-400' : 'text-white'
                }`}
              >
                {data.weather.humidity}%
              </dd>
            </div>
          </dl>

          {data.fire && data.guidance.windPushLabel && (
            <p
              className={`mt-3.5 border-t border-white/[0.06] pt-3 text-xs ${
                data.guidance.downwindTowardCity
                  ? 'text-red-300'
                  : 'text-zinc-400'
              }`}
            >
              {data.guidance.downwindTowardCity
                ? `Downwind Alert: Wind is pushing smoke and embers ${data.guidance.windPushLabel} toward ${data.city.name}.`
                : `Wind push is ${data.guidance.windPushLabel}, angled away from ${data.city.name}.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
