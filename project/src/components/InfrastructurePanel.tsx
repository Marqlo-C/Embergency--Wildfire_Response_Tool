import { useState } from 'react';
import { PhoneCall, Navigation } from 'lucide-react';
import type { CityInfo, CommsSector, SafeHaven } from '../types/telemetry';

interface InfrastructurePanelProps {
  towers: CommsSector[];
  towerSource?: string;
  safeHavens: SafeHaven[];
  city: CityInfo;
  selectedId: string | null;
  onSelectPoint: (id: string) => void;
}

function formatCarrierName(raw: string): string {
  if (raw !== raw.toUpperCase()) return raw;
  const acronyms = new Set([
    'LLC', 'LP', 'INC', 'USA', 'MSA', 'AT&T', 'PCS',
    'CA', 'CO', 'OR', 'WA', 'HI', 'NV', 'AZ', 'TX', 'NY', 'US',
  ]);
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
  const acronyms = new Set([
    'CA', 'CO', 'OR', 'WA', 'HI', 'NV', 'AZ', 'TX', 'NY', 'NE', 'NW', 'SE', 'SW', 'US',
  ]);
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

export function InfrastructurePanel({
  towers,
  towerSource,
  safeHavens,
  city,
  selectedId,
  onSelectPoint,
}: InfrastructurePanelProps) {
  const [subTab, setSubTab] = useState<'towers' | 'hospitals'>('towers');

  return (
    <div className="flex flex-col">
      {/* Compact Pill Sub-Toggle */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] p-0.5">
          <button
            type="button"
            onClick={() => setSubTab('towers')}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
              subTab === 'towers'
                ? 'bg-white/[0.10] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Cell Towers ({towers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('hospitals')}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
              subTab === 'hospitals'
                ? 'bg-white/[0.10] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Hospitals ({safeHavens.length})
          </button>
        </div>

        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">
          {subTab === 'towers'
            ? towerSource === 'FCC ULS'
              ? 'FCC ULS'
              : towerSource || 'Corridor'
            : 'HIFLD'}
        </span>
      </div>

      {subTab === 'towers' ? (
        towers.length > 0 ? (
          <div className="divide-y divide-white/[0.06]">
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
                  className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition ${
                    isSelected ? 'bg-[#FF5420]/10' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        tower.status === 'At Risk'
                          ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.75)]'
                          : tower.status === 'Degraded'
                            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                            : 'bg-emerald-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-zinc-100">
                        {formatCarrierName(tower.name)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-zinc-400">
                        {formatAddress(tower.address) ||
                          `${tower.lat.toFixed(4)}, ${tower.lon.toFixed(4)}`}
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-mono-tech text-[10px] text-zinc-500">
                        {tower.callsign && <span>{tower.callsign}</span>}
                        {tower.heightMeters && <span>{tower.heightMeters}m</span>}
                        {tower.distanceToFireMiles !== null &&
                          tower.distanceToFireMiles !== undefined && (
                            <span className="text-zinc-400">
                              {tower.distanceToFireMiles} mi to fire
                            </span>
                          )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider ${statusStyle}`}
                  >
                    {tower.status}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="px-4 py-8 text-center text-xs text-zinc-400">
            No registered FCC cell towers found within range of {city.name}.
          </p>
        )
      ) : safeHavens.length > 0 ? (
        <div className="divide-y divide-white/[0.06]">
          {safeHavens.map((hosp) => {
            const isSelected = selectedId === hosp.id;
            const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${city.lat},${city.lon}&destination=${hosp.lat},${hosp.lon}&travelmode=driving`;
            return (
              <div
                key={hosp.id}
                className={`px-4 py-3.5 transition ${
                  isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPoint(hosp.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-medium leading-snug text-zinc-100">
                      {hosp.name}
                    </p>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold ${
                        hosp.awayFromFire
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {hosp.awayFromFire ? 'Away' : 'Near'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {hosp.address}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-tech text-[10px] text-zinc-500">
                    <span>{hosp.distanceFromCityMiles} mi</span>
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

                <div className="mt-2.5 flex items-center gap-2">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/90 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <Navigation className="h-3 w-3" />
                    Directions
                  </a>
                  {hosp.phone && (
                    <a
                      href={`tel:${hosp.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    >
                      <PhoneCall className="h-3 w-3" />
                      Call
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="px-4 py-8 text-center text-xs text-zinc-400">
          No open acute-care hospitals found within 30 miles of {city.name}. Dial 911 for
          dispatch.
        </p>
      )}
    </div>
  );
}
