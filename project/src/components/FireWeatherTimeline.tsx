import type { FireWeather, FireWeatherHour } from '../types/telemetry';
import { useT } from '../utils/i18n';

const W = 320;
const H = 92;
const PLOT_TOP = 8;
const PLOT_BOTTOM = 68;

const dayHour = (iso: string) =>
  new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric' }).replace(':00', '');

// Gust bar color: grey when calm, amber when gusty & dry, red in red-flag hours.
function barColor(h: FireWeatherHour) {
  if (h.redFlag) return '#ef4444';
  if ((h.gustMph ?? 0) >= 25 || ((h.gustMph ?? 0) >= 15 && (h.rh ?? 100) <= 25)) return '#f59e0b';
  return 'rgba(255,255,255,0.22)';
}

/**
 * "When does it get worse?": the next 48 hours of gusts (bars) and humidity
 * (line) from the National Weather Service, with red-flag hours in red.
 */
export function FireWeatherTimeline({ weather }: { weather: FireWeather }) {
  const { t } = useT();
  const hours = weather.hours;
  const maxGust = Math.max(30, ...hours.map((h) => h.gustMph ?? 0));
  const bw = W / hours.length;
  const y = (v: number, max: number) => PLOT_BOTTOM - (v / max) * (PLOT_BOTTOM - PLOT_TOP);
  const rhPath = hours
    .map((h, i) => (h.rh == null ? null : `${i * bw + bw / 2},${y(h.rh, 100)}`))
    .filter(Boolean)
    .join(' ');
  const midnights = hours
    .map((h, i) => ({ i, d: new Date(h.t) }))
    .filter(({ d, i }) => i > 0 && d.getHours() === 0);
  const worst = weather.worst;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h4 className="text-[13px] font-semibold text-zinc-200">{t('Next 48 hours')}</h4>
        <span className="tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">{t('NWS forecast')}</span>
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        {weather.redFlagHours > 0 ? (
          <span className="text-red-300">
            {weather.redFlagHours} red-flag hour{weather.redFlagHours === 1 ? '' : 's'} ahead (gusty and very dry).{' '}
          </span>
        ) : null}
        {worst?.gustMph != null && (
          <>
            {t('Windiest')}: <span className="text-zinc-200">{dayHour(worst.t)}</span>, {t('gusts')} {worst.gustMph} mph
            {worst.rh != null && <>, {t('humidity')} {worst.rh}%</>}.
          </>
        )}
      </p>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Wind gusts and humidity for the next 48 hours">
        {/* 25 mph reference line */}
        <line x1="0" x2={W} y1={y(25, maxGust)} y2={y(25, maxGust)} stroke="rgba(245,158,11,0.35)" strokeDasharray="3 3" />
        <text x={W - 2} y={y(25, maxGust) - 2} textAnchor="end" fontSize="8" fill="rgba(245,158,11,0.7)">
          25 mph
        </text>
        {hours.map((h, i) =>
          h.gustMph == null ? null : (
            <rect
              key={h.t}
              x={i * bw + 0.5}
              y={y(h.gustMph, maxGust)}
              width={Math.max(1, bw - 1)}
              height={PLOT_BOTTOM - y(h.gustMph, maxGust)}
              rx="1"
              fill={barColor(h)}
            >
              <title>{`${dayHour(h.t)}: gusts ${h.gustMph} mph, humidity ${h.rh ?? '?'}%`}</title>
            </rect>
          )
        )}
        <polyline points={rhPath} fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeLinejoin="round" opacity="0.85" />
        {midnights.map(({ i, d }) => (
          <g key={i}>
            <line x1={i * bw} x2={i * bw} y1={PLOT_TOP} y2={PLOT_BOTTOM + 4} stroke="rgba(255,255,255,0.12)" />
            <text x={i * bw + 3} y={H - 10} fontSize="9" fill="rgba(255,255,255,0.45)">
              {d.toLocaleDateString([], { weekday: 'short' })}
            </text>
          </g>
        ))}
        <text x="2" y={H - 10} fontSize="9" fill="rgba(255,255,255,0.45)">
          {t('Now')}
        </text>
      </svg>

      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-white/25" /> {t('Gusts')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-amber-500" /> {t('Gusty or dry')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-red-500" /> {t('Red-flag')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 rounded bg-sky-400" /> {t('Humidity')}
        </span>
      </div>
    </div>
  );
}
