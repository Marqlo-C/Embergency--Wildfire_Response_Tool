import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  AlertCircle,
  Loader2,
  Github,
  LocateFixed,
  Volume2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  MessageSquareWarning,
  Download,
  Compass,
  Wind,
} from 'lucide-react';
import { EmberCanvas } from './components/EmberCanvas';
import { EmbergencyLogo } from './components/EmbergencyLogo';
import { TacticalMap } from './components/TacticalMap';
import { TelemetryPanel } from './components/TelemetryPanel';
import { ActionDeck } from './components/ActionDeck';
import { TowerExplorer } from './components/TowerExplorer';
import { ContactModal } from './components/ContactModal';
import {
  SCENARIO_PRESETS,
  type LiveHotspot,
  type LookupResult,
  type ThreatLevel,
} from './types/telemetry';
import { emergencyAlarm } from './utils/alarmAudio';
import {
  buildSmsHref,
  cacheCorridorBrief,
  downloadOfflineBrief,
  loadCachedCorridorBrief,
} from './utils/offlineBrief';

const THREAT_BADGE: Record<ThreatLevel, string> = {
  critical: 'bg-red-500/20 text-red-200 border-red-500/45',
  high: 'bg-orange-500/20 text-orange-200 border-orange-500/45',
  moderate: 'bg-amber-500/20 text-amber-200 border-amber-500/45',
  clear: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
};

const THREAT_BAR: Record<ThreatLevel, string> = {
  critical: 'bg-red-500',
  high: 'bg-[#FF5420]',
  moderate: 'bg-amber-400',
  clear: 'bg-emerald-400',
};

export function App() {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<LookupResult | null>(null);
  const [activeScenario, setActiveScenario] = useState<string | null>('paradise');
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [liveHotspots, setLiveHotspots] = useState<LiveHotspot[]>([]);
  const [activeTab, setActiveTab] = useState<'act' | 'telemetry'>('act');
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alarmActive, setAlarmActive] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const fetchLookup = async (params: {
    city?: string;
    scenario?: string;
    lat?: number;
    lon?: number;
  }) => {
    setLoading(true);
    setError(null);

    try {
      let qs = '';
      if (params.scenario) {
        qs = `scenario=${encodeURIComponent(params.scenario)}`;
      } else if (typeof params.lat === 'number' && typeof params.lon === 'number') {
        qs = `lat=${params.lat}&lon=${params.lon}`;
      } else {
        qs = `city=${encodeURIComponent(params.city || '')}`;
      }

      const res = await fetch(`/api/lookup?${qs}`);
      const json = await res.json();

      if (!res.ok) {
        setError(json.error || 'Could not retrieve wildfire telemetry.');
        return;
      }

      const result = json as LookupResult;
      setData(result);
      setSelectedTowerId(null);
      setActiveScenario(params.scenario ?? null);
      setCachedAt(cacheCorridorBrief(result));
    } catch {
      const cached = loadCachedCorridorBrief();
      if (cached && !data) {
        setData(cached.data);
        setCachedAt(cached.savedAt);
        setError('Offline mode: showing your last cached corridor brief.');
      } else {
        setError('Network error while contacting telemetry proxy. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLookup({ scenario: 'paradise' });
    fetch('/api/lookup?hotspots=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && Array.isArray(json.hotspots)) {
          setLiveHotspots(json.hotspots as LiveHotspot[]);
        }
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      emergencyAlarm.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleAlarm = () => {
    if (alarmActive) {
      emergencyAlarm.stop();
      setAlarmActive(false);
    } else {
      const started = emergencyAlarm.start();
      setAlarmActive(started);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Enter a city name (for example, "Davis, CA" or "Redding, CA").');
      return;
    }
    setActiveHotspotId(null);
    fetchLookup({ city: trimmed });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setQuery('Current GPS Location');
        fetchLookup({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setError(
          'Location permission denied. Enter your city manually in the command bar.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const ThreatIcon =
    !data || data.threat.level === 'clear'
      ? ShieldCheck
      : data.threat.level === 'critical'
        ? ShieldAlert
        : AlertTriangle;

  const isEmergency =
    data && (data.threat.level === 'critical' || data.threat.level === 'high');

  const ambientGlow =
    data?.threat.level === 'critical'
      ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(220,38,38,0.16),transparent_70%)]'
      : data?.threat.level === 'high'
        ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(255,84,32,0.14),transparent_70%)]'
        : data?.threat.level === 'moderate'
          ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(245,158,11,0.10),transparent_70%)]'
          : 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(16,185,129,0.08),transparent_70%)]';

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#08090C] text-zinc-100">
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-all duration-700 ${ambientGlow}`}
      />
      <EmberCanvas />

      {/* Top Command Bar */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#08090C]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand */}
          <a href="#top" aria-label="Embergency Home">
            <EmbergencyLogo />
          </a>

          {/* Integrated Omnibox Search + GPS */}
          <form
            onSubmit={handleSubmit}
            className="order-3 flex w-full items-center gap-1.5 rounded-xl border border-white/12 bg-[#101217] p-1 focus-within:border-[#FF5420]/60 md:order-2 md:max-w-lg md:flex-1"
          >
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Search city (e.g. "Davis, CA", "Redding, CA")...'
                aria-label="City name"
                className="w-full bg-transparent py-1.5 pl-9 pr-2 text-sm text-white placeholder-zinc-500 outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating || loading}
              title="Use my current GPS location"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
            >
              {locating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span className="hidden sm:inline">GPS</span>
            </button>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FF5420] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#e54819] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Scan'}
            </button>
          </form>

          {/* Right controls */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            {data?.airQuality && (
              <span
                title={`EPA Air Quality Index: ${data.airQuality.epaAqi} (${data.airQuality.category})`}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 font-mono-tech text-[11px] font-medium sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                  data.airQuality.epaAqi > 150
                    ? 'border-red-500/40 bg-red-500/15 text-red-200'
                    : data.airQuality.epaAqi > 100
                      ? 'border-orange-500/40 bg-orange-500/15 text-orange-200'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                AQI {data.airQuality.epaAqi}
              </span>
            )}

            <button
              type="button"
              onClick={handleToggleAlarm}
              aria-pressed={alarmActive}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                alarmActive
                  ? 'border-red-500 bg-red-600 text-white'
                  : 'border-white/12 bg-[#101217] text-zinc-300 hover:border-red-500/40 hover:text-red-200'
              }`}
            >
              {alarmActive ? (
                <>
                  <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                    <span className="eq-bar-1 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                    <span className="eq-bar-2 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                    <span className="eq-bar-3 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                  </span>
                  <span>Silence</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#FF5420]" />
                  <span className="hidden sm:inline">Alarm</span>
                </>
              )}
            </button>

            <a
              href="https://github.com/Marqlo-C/Embergency"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Embergency GitHub repository"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#101217] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <Github className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>

        {/* Live Active US Wildfires (dynamic from NIFC) | Historical Replays */}
        <div className="border-t border-white/[0.06] bg-[#0B0D11]/90">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            {/* Group 1: Dynamic Live Active US Fires */}
            <span className="inline-flex shrink-0 items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Active Now
            </span>
            {liveHotspots.length > 0 ? (
              liveHotspots.slice(0, 3).map((spot) => {
                const isSelected = !activeScenario && activeHotspotId === spot.id;
                const acresLabel =
                  spot.acres !== null
                    ? spot.acres >= 1000
                      ? `${Math.round(spot.acres / 1000)}k ac`
                      : `${spot.acres} ac`
                    : null;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => {
                      setQuery(spot.label);
                      setActiveHotspotId(spot.id);
                      fetchLookup({ city: spot.label });
                    }}
                    title={`${spot.fireName} Fire near ${spot.label}`}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                      isSelected
                        ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-100'
                        : 'border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-300 hover:border-emerald-500/40 hover:bg-emerald-500/15'
                    }`}
                  >
                    <Compass className="h-3 w-3" />
                    <span>{spot.label}</span>
                    {acresLabel && (
                      <span className="font-mono-tech text-[10px] text-emerald-400/75">
                        {acresLabel}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <span className="shrink-0 font-mono-tech text-[11px] text-zinc-500">
                Scanning active US wildfires...
              </span>
            )}

            <span
              aria-hidden="true"
              className="mx-1 h-4 w-px shrink-0 bg-white/10"
            />

            {/* Group 2: Historical Replays (chronological) */}
            <span className="shrink-0 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">
              Historical Replays
            </span>
            {SCENARIO_PRESETS.map((preset) => {
              const isActive = activeScenario === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setQuery(preset.label);
                    setActiveHotspotId(null);
                    fetchLookup({ scenario: preset.id });
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                    isActive
                      ? 'border-[#FF5420]/50 bg-[#FF5420]/15 text-orange-100'
                      : 'border-white/[0.08] bg-[#101217] text-zinc-400 hover:border-white/20 hover:text-zinc-100'
                  }`}
                >
                  <span>{preset.label}</span>
                  <span className="font-mono-tech text-[10px] text-zinc-500">
                    {preset.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 mx-auto max-w-[1440px] px-4 pb-16 pt-4 sm:px-6">
        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Active Emergency Action Strip (only when threat is Critical or High) */}
        {isEmergency && data && (
          <div
            className={`mb-4 flex flex-col justify-between gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center ${
              alarmActive
                ? 'alarm-banner-active border-red-500 bg-red-950/75'
                : data.threat.level === 'critical'
                  ? 'border-red-500/40 bg-red-950/35'
                  : 'border-orange-500/35 bg-orange-950/25'
            }`}
          >
            <div className="flex items-start gap-3 sm:items-center">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400 sm:mt-0" />
              <div className="text-xs leading-relaxed">
                {data.mode === 'demo' && (
                  <span className="mr-2 rounded bg-white/10 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-orange-200">
                    Historical Demo
                  </span>
                )}
                <span className="font-mono-tech font-semibold uppercase tracking-wider text-red-200">
                  {data.threat.label} · {data.guidance.commsWindow.label}
                </span>
                <span className="mx-2 text-zinc-500">|</span>
                <span className="text-zinc-200">
                  {data.fire?.name} ({data.fire?.distanceMiles} mi).
                  {data.guidance.evacuationLabel
                    ? ` Head ${data.guidance.evacuationLabel} (${data.guidance.evacuationBearingDeg}°).`
                    : ''}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <a
                href={buildSmsHref(data)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5420] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#e54819]"
              >
                <MessageSquareWarning className="h-3.5 w-3.5" />
                Send SOS SMS
              </a>
              <button
                type="button"
                onClick={() => downloadOfflineBrief(data)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:bg-white/[0.12]"
              >
                <Download className="h-3.5 w-3.5" />
                Offline Brief
              </button>
            </div>
          </div>
        )}

        {/* Primary Split Workspace: Map (7 cols) + Unified Incident Dossier (5 cols) */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TacticalMap
              data={data}
              loading={loading}
              focusedTowerId={selectedTowerId}
            />
          </div>

          <aside className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101217] lg:col-span-5 lg:h-[600px]">
            {/* Pinned Threat Header */}
            {data ? (
              <div className="border-b border-white/[0.08] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ThreatIcon className="h-5 w-5 text-zinc-100" />
                    <div>
                      <h1 className="font-display text-lg font-bold text-white">
                        {data.city.name}
                        {data.city.state ? `, ${data.city.state}` : ''}
                      </h1>
                      <div className="mt-1 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono-tech text-[11px] font-semibold tracking-wider ${THREAT_BADGE[data.threat.level]}`}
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
                    className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-1 font-mono-tech text-[10px] uppercase tracking-wider ${
                      data.mode === 'live'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-orange-500/30 bg-orange-500/10 text-orange-200'
                    }`}
                  >
                    {data.mode === 'live'
                      ? data.fireSource
                        ? `Live · ${data.fireSource}`
                        : 'Live'
                      : data.scenarioLabel || 'Scenario'}
                  </span>
                </div>

                <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${THREAT_BAR[data.threat.level]}`}
                    style={{ width: `${data.threat.score}%` }}
                  />
                </div>

                {/* Tab Switcher */}
                <div
                  role="tablist"
                  aria-label="Incident panel views"
                  className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#08090C] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'act'}
                    onClick={() => setActiveTab('act')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      activeTab === 'act'
                        ? 'bg-[#1A1D26] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Act Before Blackout
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'telemetry'}
                    onClick={() => setActiveTab('telemetry')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      activeTab === 'telemetry'
                        ? 'bg-[#1A1D26] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Corridor Telemetry
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-36 animate-pulse border-b border-white/[0.08] bg-white/[0.02]" />
            )}

            {/* Scrollable Tab Body */}
            <div className="flex-1 overflow-y-auto">
              {data ? (
                activeTab === 'act' ? (
                  <ActionDeck
                    data={data}
                    alarmActive={alarmActive}
                    onToggleAlarm={handleToggleAlarm}
                    cachedAt={cachedAt}
                  />
                ) : (
                  <TelemetryPanel data={data} />
                )
              ) : (
                <div className="space-y-4 p-5">
                  <div className="h-24 animate-pulse rounded-xl bg-white/[0.03]" />
                  <div className="h-32 animate-pulse rounded-xl bg-white/[0.03]" />
                </div>
              )}
            </div>
          </aside>
        </section>

        {/* Interactive Real FCC Cell Towers, Hospitals & Smoke Safety */}
        {data && (
          <TowerExplorer
            towers={data.comms.sectors}
            towerSource={data.comms.towerSource}
            safeHavens={data.safeHavens || []}
            city={data.city}
            selectedId={selectedTowerId}
            onSelectPoint={(id: string) => {
              setSelectedTowerId(id);
              document
                .getElementById('top')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            airQuality={data.airQuality}
          />
        )}

        {/* Minimal Consumer Footer */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-zinc-500 sm:flex-row">
          <p>
            Embergency · Live wildfire, smoke &amp; FCC cell-tower readiness for
            residents and first responders. Always follow official evacuation orders.
          </p>
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="shrink-0 text-zinc-400 underline decoration-white/20 underline-offset-4 transition hover:text-white"
          >
            Contact
          </button>
        </footer>
      </main>

      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}

export default App;
