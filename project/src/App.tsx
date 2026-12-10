import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  Search,
  MapPin,
  AlertCircle,
  Loader2,
  LocateFixed,
  Volume2,
  Siren,
  Wind,
  ChevronDown,
  History,
  BellRing,
  BellOff,
} from 'lucide-react';
import { EmberCanvas } from './components/EmberCanvas';
import { EmbergencyLogo } from './components/EmbergencyLogo';
import { TacticalMap } from './components/TacticalMap';
import { TelemetryPanel } from './components/TelemetryPanel';
import { ActionDeck } from './components/ActionDeck';
import { InfrastructurePanel } from './components/InfrastructurePanel';
import { ContactModal } from './components/ContactModal';
import {
  SCENARIO_PRESETS,
  type LiveHotspot,
  type LookupResult,
  type ThreatLevel,
} from './types/telemetry';
import { emergencyAlarm } from './utils/alarmAudio';
import { evaluateAutoTriggers, type AlarmTrigger } from './utils/alarmTriggers';
import { BackgroundAlerts } from './components/BackgroundAlerts';
import { useT, setLang, getLargeText, applyLargeText } from './utils/i18n';
import { suggestPlaces, resolvePlace, type PlaceSuggestion } from './utils/placeSearch';
import {
  cacheCorridorBrief,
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const { t, lang } = useT();
  const [largeText, setLargeText] = useState(getLargeText);
  useEffect(() => {
    applyLargeText(largeText);
  }, [largeText]);
  // Re-fetch in the new language so the server's sentences switch too.
  const langRef = useRef(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
    if (langRef.current !== lang && data) void fetchLookup(lastQueryParamsRef.current, { silent: true });
    langRef.current = lang;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  // Only fetch suggestions while the user is typing, not when we set the text.
  const typedRef = useRef(false);

  useEffect(() => {
    if (!typedRef.current) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      suggestPlaces(query, controller.signal)
        .then((list) => {
          setSuggestions(list);
          setActiveSuggestion(-1);
          setSuggestOpen(list.length > 0);
        })
        .catch(() => {});
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const [data, setData] = useState<LookupResult | null>(null);
  const [activeScenario, setActiveScenario] = useState<string | null>('paradise');
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [liveHotspots, setLiveHotspots] = useState<LiveHotspot[]>([]);
  const [activeTab, setActiveTab] = useState<'act' | 'infra' | 'env'>('act');
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alarmActive, setAlarmActive] = useState(false);
  const [autoWatch, setAutoWatch] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);

  // Close the Auto-Watch popover on outside click or Escape.
  useEffect(() => {
    if (!watchOpen) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest('[data-watch-popover]')) setWatchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setWatchOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [watchOpen]);
  const [lastCheckTime, setLastCheckTime] = useState<string | null>(null);
  const [triggerReason, setTriggerReason] = useState<string | null>(null);
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [replaysOpen, setReplaysOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const lastQueryParamsRef = useRef<{
    city?: string;
    scenario?: string;
    lat?: number;
    lon?: number;
  }>({ scenario: 'paradise' });

  // Highest-rank trigger the user silenced; we only re-sound if things get worse.
  const silencedRankRef = useRef(0);
  // Last reason we sent an OS notification for, so a 60s poll doesn't spam.
  const lastNotifiedRef = useRef<string | null>(null);

  const applyTrigger = (trigger: AlarmTrigger | null, result: LookupResult) => {
    if (!trigger) {
      silencedRankRef.current = 0;
      lastNotifiedRef.current = null;
      if (emergencyAlarm.isPlaying()) emergencyAlarm.stop();
      setAlarmActive(false);
      setTriggerReason(null);
      return;
    }
    setTriggerReason(trigger.reason);
    const shouldSound = trigger.level === 'siren' && trigger.rank > silencedRankRef.current;
    if (shouldSound && !emergencyAlarm.isPlaying()) fireAutoAlarm(trigger.reason, result);
    else if (lastNotifiedRef.current !== trigger.reason) notify(trigger.reason, result);
    if (trigger.level === 'notify' && emergencyAlarm.isPlaying()) {
      emergencyAlarm.stop();
      setAlarmActive(false);
    }
  };

  const notify = (reason: string, result: LookupResult) => {
    lastNotifiedRef.current = reason;
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(`Embergency · ${result.city.name}`, { body: reason });
    }
  };

  const fireAutoAlarm = (reason: string, result: LookupResult) => {
    lastNotifiedRef.current = reason;
    setTriggerReason(reason);
    const started = emergencyAlarm.start();
    setAlarmActive(started);
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(`Embergency Alert · ${result.city.name}`, {
        body: reason,
      });
    }
  };

  const fetchLookup = async (
    params: {
      city?: string;
      scenario?: string;
      lat?: number;
      lon?: number;
      label?: string;
    },
    options?: { silent?: boolean }
  ) => {
    lastQueryParamsRef.current = params;
    if (!options?.silent) {
      setLoading(true);
      setError(null);
    }

    try {
      let qs = '';
      if (params.scenario) {
        qs = `scenario=${encodeURIComponent(params.scenario)}`;
      } else if (typeof params.lat === 'number' && typeof params.lon === 'number') {
        qs = `lat=${params.lat}&lon=${params.lon}`;
        if (params.label) qs += `&label=${encodeURIComponent(params.label)}`;
      } else {
        qs = `city=${encodeURIComponent(params.city || '')}`;
      }

      qs += `&lang=${lang}`;
      const res = await fetch(`/api/lookup?${qs}`);
      const json = await res.json();

      if (!res.ok) {
        if (!options?.silent) {
          setError(json.error || 'Could not retrieve wildfire telemetry.');
        }
        return;
      }

      const result = json as LookupResult;
      setData(result);
      setLastCheckTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      if (!options?.silent) {
        setSelectedTowerId(null);
        setActiveScenario(params.scenario ?? null);
      }
      cacheCorridorBrief(result);

      if (autoWatch) {
        applyTrigger(evaluateAutoTriggers(result), result);
      } else if (emergencyAlarm.isPlaying()) {
        emergencyAlarm.stop();
        setAlarmActive(false);
        setTriggerReason(null);
      }
    } catch {
      if (!options?.silent) {
        const cached = loadCachedCorridorBrief();
        if (cached && !data) {
          setData(cached.data);
          setError('Offline mode: showing your last cached corridor brief.');
        } else {
          setError('Network error while contacting telemetry proxy. Please try again.');
        }
      }
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  };

  // Background 60-second live watchdog when Auto-Watch is armed
  useEffect(() => {
    if (!autoWatch) return;
    const interval = window.setInterval(() => {
      const p = lastQueryParamsRef.current;
      if (!p.scenario) {
        void fetchLookup(p, { silent: true });
      }
    }, 60_000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoWatch]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    // Opened from an alert notification (/?lat=..&lon=..&label=..): show that place.
    const params = new URLSearchParams(window.location.search);
    const lat = Number(params.get('lat'));
    const lon = Number(params.get('lon'));
    if (params.has('lat') && Number.isFinite(lat) && Number.isFinite(lon)) {
      const label = params.get('label') || undefined;
      typedRef.current = false;
      setQuery(label || 'Alert location');
      fetchLookup({ lat, lon, label });
    } else {
      fetchLookup({ scenario: 'paradise' });
    }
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
      // Silencing remembers how bad it was; only a worse situation re-sounds.
      const current = data ? evaluateAutoTriggers(data) : null;
      silencedRankRef.current = Math.max(silencedRankRef.current, current?.rank ?? 0);
      emergencyAlarm.stop();
      setAlarmActive(false);
      setTriggerReason(null);
    } else {
      const started = emergencyAlarm.start();
      setAlarmActive(started);
      setTriggerReason('Manual alarm test');
    }
  };

  const handleToggleAutoWatch = async () => {
    if (autoWatch) {
      setAutoWatch(false);
      emergencyAlarm.stop();
      setAlarmActive(false);
      setTriggerReason(null);
      return;
    }

    // Request OS notification permission on user gesture
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      void Notification.requestPermission();
    }

    setAutoWatch(true);
    setLastCheckTime(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );

    // Check current live corridor immediately upon arming
    if (data && data.mode === 'live') {
      silencedRankRef.current = 0;
      applyTrigger(evaluateAutoTriggers(data), data);
    }
  };

  const pickSuggestion = async (s: PlaceSuggestion) => {
    typedRef.current = false;
    setQuery(s.text);
    setSuggestOpen(false);
    setActiveHotspotId(null);
    const place = await resolvePlace(s).catch(() => null);
    if (place) fetchLookup({ lat: place.lat, lon: place.lon, label: place.label });
    else fetchLookup({ city: s.text });
  };

  const handleSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!suggestOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveSuggestion((i) => (i + step + suggestions.length) % suggestions.length);
    } else if (e.key === 'Escape') {
      setSuggestOpen(false);
    } else if (e.key === 'Enter' && activeSuggestion >= 0) {
      e.preventDefault();
      void pickSuggestion(suggestions[activeSuggestion]);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Enter with suggestions showing picks the top one: it has exact coordinates.
    if (suggestOpen && suggestions.length > 0) {
      void pickSuggestion(suggestions[Math.max(0, activeSuggestion)]);
      return;
    }
    setSuggestOpen(false);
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
        typedRef.current = false;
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

  const liveNwsAlerts = (data?.alerts || []).filter((a) => !a.isHistorical);

  const ambientGlow =
    data?.threat.level === 'critical'
      ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(220,38,38,0.16),transparent_70%)]'
      : data?.threat.level === 'high'
        ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(255,84,32,0.14),transparent_70%)]'
        : data?.threat.level === 'moderate'
          ? 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(245,158,11,0.10),transparent_70%)]'
          : 'bg-[radial-gradient(ellipse_70%_35%_at_50%_0%,rgba(16,185,129,0.08),transparent_70%)]';

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06070A] text-zinc-100 lg:flex lg:h-screen lg:min-h-[640px] lg:flex-col">
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 transition-all duration-700 ${ambientGlow}`}
      />
      <EmberCanvas />

      {/* Seamless Frosted Carbon Header */}
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#06070A]/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand */}
          <a href="#top" aria-label="Embergency Home">
            <EmbergencyLogo />
          </a>

          {/* Integrated Glass Omnibox Search + GPS */}
          <form
            onSubmit={handleSubmit}
            className="order-3 flex w-full items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.04] p-1 pl-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition hover:bg-white/[0.06] focus-within:border-[#FF5420]/50 focus-within:bg-white/[0.07] md:order-2 md:max-w-lg md:flex-1"
          >
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  typedRef.current = true;
                  setQuery(e.target.value);
                }}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => suggestions.length > 0 && setSuggestOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestOpen(false), 120)}
                placeholder={t('Search an address or city')}
                aria-label="Address or city"
                role="combobox"
                aria-expanded={suggestOpen}
                aria-controls="place-suggestions"
                aria-autocomplete="list"
                aria-activedescendant={activeSuggestion >= 0 ? `place-option-${activeSuggestion}` : undefined}
                autoComplete="off"
                className="w-full bg-transparent py-1.5 pl-9 pr-10 text-sm text-white placeholder-zinc-500 outline-none"
              />
              <kbd className="pointer-events-none absolute right-2 hidden rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 tabular-nums text-[10px] text-zinc-500 sm:inline">
                ⌘K
              </kbd>
              {suggestOpen && suggestions.length > 0 && (
                <ul
                  id="place-suggestions"
                  role="listbox"
                  className="absolute left-0 right-0 top-full z-[1200] mt-2 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0D14]/95 py-1 shadow-2xl shadow-black/70 backdrop-blur-xl"
                >
                  {suggestions.map((s, i) => {
                    const [main, ...rest] = s.text.split(', ');
                    return (
                      <li
                        key={s.magicKey}
                        id={`place-option-${i}`}
                        role="option"
                        aria-selected={i === activeSuggestion}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          void pickSuggestion(s);
                        }}
                        onMouseEnter={() => setActiveSuggestion(i)}
                        className={`flex cursor-pointer items-center gap-2.5 px-3.5 py-2 text-sm ${
                          i === activeSuggestion ? 'bg-white/[0.07]' : ''
                        }`}
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span className="truncate text-zinc-100">{main}</span>
                        <span className="truncate text-xs text-zinc-500">{rest.join(', ')}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating || loading}
              title="Use my current GPS location"
              aria-label="Use my current GPS location"
              className="inline-flex items-center justify-center rounded-full p-1.5 text-zinc-400 transition hover:bg-white/[0.08] hover:text-sky-300 disabled:opacity-50"
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
            </button>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-zinc-100 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t('Scan')}
            </button>
          </form>

          {/* Right controls */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            {data?.airQuality && (
              <button
                type="button"
                onClick={() => setActiveTab('env')}
                title={`View Smoke & Air Quality (${data.airQuality.category})`}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 tabular-nums text-[11px] font-medium backdrop-blur-md transition hover:brightness-110 sm:gap-1.5 sm:px-3 sm:text-xs ${
                  data.airQuality.epaAqi > 150
                    ? 'border-red-500/35 bg-red-500/12 text-red-200'
                    : data.airQuality.epaAqi > 100
                      ? 'border-orange-500/35 bg-orange-500/12 text-orange-200'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                AQI {data.airQuality.epaAqi}
              </button>
            )}

            {/* Language and text size */}
            <div className="flex items-center rounded-full border border-white/[0.09] bg-white/[0.04] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'es' : 'en')}
                aria-label={lang === 'en' ? 'Cambiar a español' : 'Switch to English'}
                title={lang === 'en' ? 'Español' : 'English'}
                className="rounded-full px-2 py-1 text-zinc-300 transition hover:bg-white/[0.08] hover:text-white"
              >
                {lang === 'en' ? 'ES' : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => setLargeText((v) => !v)}
                aria-pressed={largeText}
                title={t('Large text')}
                aria-label={t('Large text')}
                className={`rounded-full px-2 py-1 transition ${
                  largeText ? 'bg-white/[0.12] text-white' : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                Aa
              </button>
            </div>

            {/* Auto-Watch Evacuation Monitor & Alarm Popover */}
            <div className="relative">
              {alarmActive ? (
                <button
                  type="button"
                  onClick={handleToggleAlarm}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-500 bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(220,38,38,0.55)] transition hover:bg-red-500"
                >
                  <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                    <span className="eq-bar-1 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                    <span className="eq-bar-2 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                    <span className="eq-bar-3 h-full w-[2.5px] origin-bottom rounded-full bg-white" />
                  </span>
                  <span>{t('Silence')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWatchOpen((o) => !o)}
                  aria-expanded={watchOpen}
                  data-watch-popover
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                    autoWatch
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-white/[0.09] bg-white/[0.04] text-zinc-200 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {autoWatch ? (
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  ) : (
                    <BellRing className="h-3.5 w-3.5 text-[#FF5420]" />
                  )}
                  <span className="hidden sm:inline">
                    {autoWatch ? t('Watching') : t('Auto-Watch')}
                  </span>
                </button>
              )}

              {watchOpen && (
                <div data-watch-popover className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-white/[0.11] bg-[#0B0D14]/95 p-4 shadow-2xl shadow-black/80 backdrop-blur-2xl">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Auto-Alarm Watchdog
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                        Checks your city every 60s. Sirens only for leave-now danger
                        (evacuation orders, fire within 3 mi, or within 8 mi and downwind).
                        Closer fires and Red Flag warnings send a quiet notification.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleAutoWatch}
                    className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      autoWatch
                        ? 'border border-white/12 bg-white/[0.06] text-zinc-200 hover:bg-white/[0.1]'
                        : 'btn-ember text-white'
                    }`}
                  >
                    {autoWatch ? (
                      <>
                        <BellOff className="h-3.5 w-3.5" />
                        Disarm Auto-Watch
                      </>
                    ) : (
                      <>
                        <BellRing className="h-3.5 w-3.5" />
                        Arm Live Auto-Alarm
                      </>
                    )}
                  </button>

                  {data?.mode === 'demo' && autoWatch && (
                    <p className="mt-2 text-[11px] text-amber-300/90">
                      Viewing a replay — switch to a live city or GPS to monitor in real
                      time.
                    </p>
                  )}

                  <BackgroundAlerts data={data} />

                  {/* Live Trigger Conditions */}
                  <div className="mt-3.5 space-y-1.5 border-t border-white/[0.07] pt-3 text-[11px]">
                    <p className="tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">
                      Auto-Triggers On
                    </p>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span>Evacuation order or fire warning</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          liveNwsAlerts.length > 0 ? 'bg-red-400' : 'bg-zinc-600'
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span>Cell towers in fire zone (quiet)</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          data?.comms.sectors.some((s) => s.status === 'At Risk')
                            ? 'bg-red-400'
                            : 'bg-zinc-600'
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-zinc-300">
                      <span>Fire within 3 mi, or 8 mi downwind</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          data?.fire &&
                          (data.fire.distanceMiles <= 3 ||
                            (data.fire.distanceMiles <= 8 && data.guidance.downwindTowardCity))
                            ? 'bg-red-400'
                            : 'bg-zinc-600'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-[11px]">
                    <span className="tabular-nums text-zinc-500">
                      {lastCheckTime ? `Checked ${lastCheckTime}` : 'Standby'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setWatchOpen(false);
                        handleToggleAlarm();
                      }}
                      className="inline-flex items-center gap-1 text-zinc-400 transition hover:text-red-300"
                    >
                      <Volume2 className="h-3 w-3" />
                      Test Siren
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Active US Wildfires Strip + Tucked Replays Popover */}
        <div className="border-t border-white/[0.05] bg-white/[0.015]">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
              <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums text-[10px] uppercase tracking-wider text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Active Now
              </span>
              {liveHotspots.length > 0 ? (
                liveHotspots.slice(0, 4).map((spot) => {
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
                        typedRef.current = false;
setQuery(spot.label);
                        setActiveHotspotId(spot.id);
                        setReplaysOpen(false);
                        fetchLookup({ city: spot.label });
                      }}
                      title={`${spot.fireName} Fire near ${spot.label}`}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition ${
                        isSelected
                          ? 'bg-emerald-500/15 font-medium text-emerald-200'
                          : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                      }`}
                    >
                      <span>{spot.label}</span>
                      {acresLabel && (
                        <span className="tabular-nums text-[10px] text-zinc-500">
                          {acresLabel}
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <span className="shrink-0 tabular-nums text-[11px] text-zinc-500">
                  Scanning active US wildfires...
                </span>
              )}
            </div>

            {/* Tucked Replays Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setReplaysOpen((o) => !o)}
                aria-expanded={replaysOpen}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                  activeScenario
                    ? 'border-[#FF5420]/35 bg-[#FF5420]/10 text-orange-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-zinc-100'
                }`}
              >
                <History className="h-3 w-3" />
                <span>
                  {activeScenario
                    ? SCENARIO_PRESETS.find((p) => p.id === activeScenario)?.label ||
                      'Replays'
                    : 'Replays'}
                </span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    replaysOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {replaysOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-white/[0.11] bg-[#0B0D14]/95 p-1.5 shadow-2xl shadow-black/80 backdrop-blur-2xl">
                  <p className="px-2.5 py-1.5 tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">
                    Past Wildfire Replays
                  </p>
                  {SCENARIO_PRESETS.map((preset) => {
                    const isActive = activeScenario === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          typedRef.current = false;
setQuery(preset.label);
                          setActiveHotspotId(null);
                          setReplaysOpen(false);
                          fetchLookup({ scenario: preset.id });
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                          isActive
                            ? 'bg-[#FF5420]/15 text-orange-100'
                            : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <div>
                          <p className="font-medium">{preset.label}</p>
                          <p className="text-[11px] text-zinc-500">{preset.region}</p>
                        </div>
                        <span className="tabular-nums text-[10px] text-zinc-500">
                          {preset.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* On desktop the whole app fits one screen: banners take what they need,
          and the map + side panel share the rest. */}
      <main id="top" className="relative z-10 mx-auto w-full max-w-[1600px] px-4 pb-3 pt-3.5 sm:px-6 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-3 flex shrink-0 items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs text-red-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Active Auto-Alarm Trigger Banner (only shown while alarm is actively sounding) */}
        {alarmActive && triggerReason && (
          <div className="alarm-banner-active mb-3 flex shrink-0 items-center justify-between gap-3 rounded-xl border border-red-500 bg-red-950/75 px-4 py-2.5 text-xs text-red-100">
            <div className="flex items-center gap-2.5">
              <Siren className="h-4 w-4 shrink-0 text-red-400" />
              <span className="font-semibold">{t('ALARM TRIGGERED:')}</span>
              <span>{triggerReason}</span>
            </div>
            <button
              type="button"
              onClick={handleToggleAlarm}
              className="shrink-0 rounded-full bg-red-600 px-3 py-1 font-semibold text-white transition hover:bg-red-500"
            >
              {t('Silence')}
            </button>
          </div>
        )}

        {/* Official Live NWS Alert Banner (only shown when a real NWS warning is active) */}
        {liveNwsAlerts.length > 0 && (
          <div className="mb-3 flex shrink-0 items-center gap-2.5 rounded-xl border border-red-500/45 bg-red-950/45 px-4 py-2 text-xs text-red-100">
            <Siren className="h-4 w-4 shrink-0 text-red-400" />
            <span className="min-w-0 truncate font-semibold uppercase tracking-wider text-red-200 sm:shrink-0">
              NWS {liveNwsAlerts[0].event}
            </span>
            <span className="hidden truncate text-zinc-200 sm:inline">{liveNwsAlerts[0].headline}</span>
          </div>
        )}

        {/* Single-Screen Unified Spatial Workspace: Map (8 cols) + 3-Tab Command Drawer (4 cols) */}
        <section className="grid grid-cols-1 gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
          <div className="lg:col-span-8 lg:min-h-0">
            <TacticalMap
              data={data}
              loading={loading}
              focusedTowerId={selectedTowerId}
            />
          </div>

          <aside className="panel-surface flex flex-col overflow-hidden rounded-2xl lg:col-span-4 lg:h-full lg:min-h-0">
            {/* Pinned Threat Header + Clean Underline Tabs */}
            {data ? (
              <div className="border-b border-white/[0.07]">
                <div className="px-5 pt-5 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h1 className="font-display text-2xl font-bold leading-tight text-white">
                        {data.city.name}
                        {data.city.state ? `, ${data.city.state}` : ''}
                      </h1>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 tabular-nums text-[11px] font-semibold tracking-wider ${THREAT_BADGE[data.threat.level]}`}
                        >
                          {data.threat.label}
                        </span>
                        <span className="tabular-nums text-xs text-zinc-400">
                          {data.threat.score}/100
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 tabular-nums text-[10px] uppercase tracking-wider ${
                        data.mode === 'live'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-white/[0.09] bg-white/[0.04] text-zinc-300'
                      }`}
                    >
                      {data.mode === 'live'
                        ? data.fireSource
                          ? `Live · ${data.fireSource}`
                          : 'Live'
                        : data.scenarioLabel || 'Replay'}
                    </span>
                  </div>

                  {/* Segmented 10-block Tactical Threat Meter */}
                  <div
                    className="mt-3.5 grid grid-cols-10 gap-1"
                    aria-label={`Threat score ${data.threat.score} out of 100`}
                  >
                    {Array.from({ length: 10 }, (_, idx) => {
                      const filled = data.threat.score >= (idx + 1) * 10 - 5;
                      return (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            filled ? THREAT_BAR[data.threat.level] : 'bg-white/[0.07]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Modern Linear/Vercel-Style Underline Tabs */}
                <div
                  role="tablist"
                  aria-label="Incident panel views"
                  className="grid grid-cols-3 border-t border-white/[0.06] px-2"
                >
                  {[
                    { id: 'act' as const, label: t('Act Now') },
                    { id: 'infra' as const, label: t('Towers & Care') },
                    { id: 'env' as const, label: t('Smoke & Air') },
                  ].map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative py-2.5 text-xs font-semibold transition ${
                          active
                            ? 'text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        {tab.label}
                        {active && (
                          <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#FF5420]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-36 animate-pulse border-b border-white/[0.08] bg-white/[0.02]" />
            )}

            {/* Scrollable Tab Body */}
            <div className="flex-1 overflow-y-auto">
              {data ? (
                activeTab === 'act' ? (
                  <ActionDeck data={data} />
                ) : activeTab === 'infra' ? (
                  <InfrastructurePanel
                    towers={data.comms.sectors}
                    towerSource={data.comms.towerSource}
                    safeHavens={data.safeHavens || []}
                    city={data.city}
                    selectedId={selectedTowerId}
                    onSelectPoint={(id: string) => setSelectedTowerId(id)}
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

        {/* Minimal Consumer Footer */}
        <footer className="mt-5 flex shrink-0 flex-col lg:mt-2 items-center justify-between gap-2 text-[11px] text-zinc-500 sm:flex-row">
          <p>
            Embergency · Live wildfire, smoke, power grid &amp; FCC cell-tower readiness.
            Always follow official evacuation orders.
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
