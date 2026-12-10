interface CompassHudProps {
  windPushDeg: number | null;
  windMph: number | null;
  evacuationBearingDeg: number | null;
  evacuationLabel: string | null;
  downwindTowardCity: boolean;
}

export function CompassHud({
  windPushDeg,
  windMph,
  evacuationBearingDeg,
  evacuationLabel,
  downwindTowardCity,
}: CompassHudProps) {
  if (windPushDeg === null && evacuationBearingDeg === null) return null;

  return (
    <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/12 bg-[#08090C]/90 px-2.5 py-2 shadow-xl shadow-black/50 backdrop-blur-md sm:gap-3 sm:px-3">
      {/* Live Rotating SVG Compass Dial */}
      <svg
        width="44"
        height="44"
        viewBox="0 0 56 56"
        className="shrink-0 sm:h-[52px] sm:w-[52px]"
        aria-label="Live wind and safe exit compass"
      >
        <circle
          cx="28"
          cy="28"
          r="25"
          fill="#0E1016"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.2"
        />
        <circle
          cx="28"
          cy="28"
          r="18"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />
        {/* Cardinal ticks */}
        <text x="28" y="10" textAnchor="middle" fill="#71717A" fontSize="6.5" fontFamily="JetBrains Mono, monospace">N</text>
        <text x="48" y="30" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">E</text>
        <text x="28" y="51" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">S</text>
        <text x="8" y="30" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">W</text>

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
              y2="13"
              stroke="#FF7A3D"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="28,9.5 24.8,15.2 31.2,15.2" fill="#FF7A3D" />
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
              y2="12"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <polygon points="28,8.5 24.5,14.8 31.5,14.8" fill="#34D399" />
          </g>
        )}

        <circle cx="28" cy="28" r="2.8" fill="#F4F4F5" />
      </svg>

      {/* Crisp Readouts (compact on mobile so it never touches the scale bar) */}
      <div className="hidden space-y-1 text-[11px] leading-tight sm:block">
        {evacuationLabel && (
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-zinc-400">Exit</span>
            <span className="font-mono-tech font-semibold text-emerald-300">
              {evacuationLabel} {evacuationBearingDeg}°
            </span>
          </div>
        )}
        {windPushDeg !== null && (
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF7A3D]" />
            <span className="text-zinc-400">Wind</span>
            <span className="font-mono-tech font-semibold text-orange-200">
              {windMph ?? 0} mph {downwindTowardCity ? '· Toward town' : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
