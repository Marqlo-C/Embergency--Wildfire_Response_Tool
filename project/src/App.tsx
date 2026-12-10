import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  Flame,
  Radio,
  MapPin,
  AlertCircle,
  Loader2,
  Github,
  ArrowUpRight,
  Compass,
  Shield,
} from 'lucide-react';
import { EmberCanvas } from './components/EmberCanvas';
import { TacticalMap } from './components/TacticalMap';
import { TelemetryPanel } from './components/TelemetryPanel';
import { ContactModal } from './components/ContactModal';
import { SCENARIO_PRESETS, type LookupResult } from './types/telemetry';

export function App() {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<LookupResult | null>(null);
  const [activeScenario, setActiveScenario] = useState<string | null>('paradise');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);

  const fetchLookup = async (params: { city?: string; scenario?: string }) => {
    setLoading(true);
    setError(null);

    try {
      const qs = params.scenario
        ? `scenario=${encodeURIComponent(params.scenario)}`
        : `city=${encodeURIComponent(params.city || '')}`;
      const res = await fetch(`/api/lookup?${qs}`);
      const json = await res.json();

      if (!res.ok) {
        setError(json.error || 'Could not retrieve wildfire telemetry.');
        return;
      }

      setData(json as LookupResult);
      setActiveScenario(params.scenario ?? null);
    } catch {
      setError('Network error while contacting telemetry proxy. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Load Camp Fire historical scenario on initial visit so the map is immediately live
  useEffect(() => {
    fetchLookup({ scenario: 'paradise' });
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Enter a city name (for example, "Davis, CA" or "Sacramento, CA").');
      return;
    }
    fetchLookup({ city: trimmed });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#090A0D] text-zinc-100">
      {/* Atmospheric layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,84,32,0.12),_transparent_58%)]"
      />
      <div
        aria-hidden="true"
        className="bg-tactical-grid pointer-events-none fixed inset-0 z-0 opacity-60"
      />
      <EmberCanvas />

      {/* Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#090A0D]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FF5420]/30 bg-gradient-to-br from-[#FF5420]/25 to-red-950/50 shadow-inner">
              <Flame className="h-5 w-5 text-[#FF5420] transition group-hover:scale-105" />
            </span>
            <div className="leading-tight">
              <span className="font-display text-base font-bold tracking-wide text-white">
                EMBERGENCY
              </span>
              <span className="block font-mono-tech text-[10px] uppercase tracking-widest text-zinc-400">
                Wildfire × Comms Ops
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-400 md:flex">
            <a href="#command-map" className="transition hover:text-white">
              Command Map
            </a>
            <a href="#mission" className="transition hover:text-white">
              Mission
            </a>
            <a href="#pipeline" className="transition hover:text-white">
              Pipeline
            </a>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="transition hover:text-white"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#111318] px-3 py-1 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-300 sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  data?.mode === 'live'
                    ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                    : 'bg-[#FF5420] shadow-[0_0_8px_#ff5420]'
                }`}
              />
              {data?.mode === 'live' ? 'Live Telemetry' : 'Scenario Mode'}
            </span>

            <a
              href="https://github.com/Marqlo-C/Embergency"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Embergency GitHub repository"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111318] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:text-white"
            >
              <Github className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        {/* Hero & Search Bar */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF5420]/25 bg-[#FF5420]/10 px-3 py-1 font-mono-tech text-[11px] uppercase tracking-wider text-orange-300">
            <Radio className="h-3.5 w-3.5" />
            HackDavis 2025 · California GovOps Challenge
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Protect emergency comms{' '}
            <span className="bg-gradient-to-r from-[#FF7A3D] via-[#FF5420] to-red-500 bg-clip-text text-transparent">
              before wildfires cut the line.
            </span>
          </h1>

          <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Cross-reference active wildfire proximity, fire-weather telemetry, and regional
            communications corridors so first responders and residents can anticipate outages
            early.
          </p>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="mx-auto mt-6 max-w-2xl">
            <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#111318]/90 p-2 shadow-2xl shadow-black/50 backdrop-blur-md transition focus-within:border-[#FF5420]/50 sm:flex-row sm:items-center">
              <div className="relative flex flex-1 items-center">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Search any city (e.g. "Davis, CA" or "Los Angeles, CA")...'
                  aria-label="City name"
                  className="w-full bg-transparent py-2.5 pl-10 pr-3 text-sm text-white placeholder-zinc-500 outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5420] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#FF5420]/25 transition hover:bg-[#e54819] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning
                  </>
                ) : (
                  <>
                    Run Scan
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Error Alert */}
          {error && (
            <div
              role="alert"
              className="mx-auto mt-3 flex max-w-2xl items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-left text-xs text-red-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Scenario & Live Quick-Select Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">
              Scenarios:
            </span>
            {SCENARIO_PRESETS.map((preset) => {
              const isActive = activeScenario === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setQuery(preset.label);
                    fetchLookup({ scenario: preset.id });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition ${
                    isActive
                      ? 'border-[#FF5420]/50 bg-[#FF5420]/15 text-orange-200'
                      : 'border-white/10 bg-[#111318] text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span>{preset.label}</span>
                  <span className="font-mono-tech text-[10px] text-zinc-400">
                    {preset.tag}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setQuery('Davis, CA');
                fetchLookup({ city: 'Davis, CA' });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Compass className="h-3 w-3" />
              Live: Davis, CA
            </button>
          </div>
        </section>

        {/* Tactical Command Dashboard */}
        <section
          id="command-map"
          className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <TacticalMap data={data} loading={loading} />
          </div>
          <div className="lg:col-span-5">
            <TelemetryPanel data={data} loading={loading} />
          </div>
        </section>

        {/* Mission / Impact Stats */}
        <section
          id="mission"
          className="mt-16 rounded-3xl border border-white/10 bg-[#111318]/80 p-6 backdrop-blur-md sm:p-8"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[#FF7A3D]">
                Why Embergency Exists
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                The invisible wildfire threat: silent dead zones.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                When wildfires tear through rural corridors, cellular towers and fiber
                backhaul fail right when evacuation orders matter most. Embergency pairs
                fire proximity with corridor telemetry so responders can stage backup
                communications before alerts fail.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="rounded-2xl border border-white/10 bg-[#171A21] p-5">
                <p className="font-display text-3xl font-bold text-[#FF5420]">17</p>
                <p className="mt-1 text-xs font-medium text-zinc-200">
                  Cell Towers Downed
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Lost during California&apos;s 2018 Camp Fire, severing local emergency
                  reach.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#171A21] p-5">
                <p className="font-display text-3xl font-bold text-amber-400">56%</p>
                <p className="mt-1 text-xs font-medium text-zinc-200">
                  Alert Calls Failed
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Of 4,272 initial Paradise emergency alerts never connected in the first
                  hours.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#171A21] p-5">
                <p className="font-display text-3xl font-bold text-sky-400">&lt;3s</p>
                <p className="mt-1 text-xs font-medium text-zinc-200">
                  Corridor Triage
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Geocoding, active fire lookup, weather, and corridor risk in one
                  server-side pass.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Stage Data Pipeline */}
        <section id="pipeline" className="mt-12">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-zinc-400">
                Architecture
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Server-Side Telemetry Pipeline
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              All API credentials are isolated inside Vercel Serverless Functions (
              <code className="font-mono-tech text-zinc-300">/api/lookup</code>).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#111318] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                1. Geocode &amp; Fire Weather
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Resolves any target city via OpenWeatherMap HTTPS geocoding and pulls live
                temperature, wind vector, and relative humidity to score fire-spread risk.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111318] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FF5420]/30 bg-[#FF5420]/10 text-[#FF5420]">
                <Flame className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                2. Active Wildfire Proximity
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Queries live active wildfire feeds within 150 miles (Xweather, with
                automatic zero-key fallback to official NIFC WFIGS &amp; NASA EONET) to
                extract perimeter coordinates, acreage, and Haversine distance.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111318] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                3. Comms Corridor Mapping
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Reverse-geocodes the affected fire corridor via Unwired Labs and renders
                estimated relay exposure zones on a dark interactive Leaflet map.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#090A0D]/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; 2025 Embergency · Built at HackDavis for California GovOps.</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="transition hover:text-zinc-200"
            >
              Contact
            </button>
            <a
              href="https://github.com/Marqlo-C/Embergency"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-zinc-200"
            >
              Source on GitHub
            </a>
          </div>
        </div>
      </footer>

      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
}

export default App;
