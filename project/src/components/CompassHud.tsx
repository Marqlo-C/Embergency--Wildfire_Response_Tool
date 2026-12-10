interface CompassHudProps {
  windPushDeg: number | null;
  windMph: number | null;
  evacuationBearingDeg: number | null;
  evacuationLabel: string | null;
  downwindTowardCity: boolean;
}

const DEGREE_TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

export function CompassHud({
  windPushDeg,
  windMph,
  evacuationBearingDeg,
  evacuationLabel,
  downwindTowardCity,
}: CompassHudProps) {
  if (windPushDeg === null && evacuationBearingDeg === null) return null;

  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/[0.09] bg-[#06070A]/65 py-1.5 pl-1.5 pr-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:pr-4">
      {/* Minimalist Frosted Dial — zero cramped cardinal letters, ember North pip */}
      <svg
        width="44"
        height="44"
        viewBox="0 0 56 56"
        className="shrink-0 sm:h-[48px] sm:w-[48px]"
        aria-label="Live wind and safe exit compass"
      >
        <circle
          cx="28"
          cy="28"
          r="26"
          fill="rgba(255,255,255,0.03)"
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="1"
        />

        {/* Subtle 30° radial ticks + ember North marker */}
        {DEGREE_TICKS.map((deg) => (
          <line
            key={deg}
            x1="28"
            y1="4"
            x2="28"
            y2={deg % 90 === 0 ? '7.5' : '5.8'}
            stroke={deg === 0 ? '#FF5420' : 'rgba(255,255,255,0.2)'}
            strokeWidth={deg === 0 ? '1.8' : deg % 90 === 0 ? '1.2' : '0.8'}
            strokeLinecap="round"
            transform={`rotate(${deg} 28 28)`}
          />
        ))}

        {/* Wind push arrow (amber/orange) */}
        {windPushDeg !== null && (
          <g
            style={{
              transform: `rotate(${windPushDeg}deg)`,
              transformOrigin: '28px 28px',
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="28"
              y1="28"
              x2="28"
              y2="13.5"
              stroke="#FF7A3D"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="28,9.5 25,15 31,15" fill="#FF7A3D" />
          </g>
        )}

        {/* Safe Exit vector arrow (emerald) */}
        {evacuationBearingDeg !== null && (
          <g
            style={{
              transform: `rotate(${evacuationBearingDeg}deg)`,
              transformOrigin: '28px 28px',
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="28"
              y1="28"
              x2="28"
              y2="12.5"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <polygon points="28,8.5 24.8,14.5 31.2,14.5" fill="#34D399" />
          </g>
        )}

        <circle cx="28" cy="28" r="2.6" fill="#FAFAFA" />
      </svg>

      {/* Crisp Glass Readouts */}
      <div className="hidden space-y-1 text-[11px] leading-tight sm:block">
        {evacuationLabel && (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]" />
            <span className="text-zinc-400">Exit</span>
            <span className="font-mono-tech font-semibold text-zinc-100">
              {evacuationLabel} {evacuationBearingDeg}°
            </span>
          </div>
        )}
        {windPushDeg !== null && (
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A3D]" />
            <span className="text-zinc-400">Wind</span>
            <span className="font-mono-tech font-medium text-zinc-300">
              {windMph ?? 0} mph{downwindTowardCity ? ' · Toward town' : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
