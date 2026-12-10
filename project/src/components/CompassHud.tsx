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
    <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/[0.12] bg-[#080A0F]/85 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:gap-3.5 sm:px-3.5">
      {/* Precision Rotating SVG Compass Dial with 30° Bezel Ticks */}
      <svg
        width="46"
        height="46"
        viewBox="0 0 60 60"
        className="shrink-0 sm:h-[54px] sm:w-[54px]"
        aria-label="Live wind and safe exit compass"
      >
        <circle
          cx="30"
          cy="30"
          r="27.5"
          fill="#0B0D13"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.1"
        />
        <circle
          cx="30"
          cy="30"
          r="19"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />

        {/* 12 precision bezel ticks */}
        {DEGREE_TICKS.map((deg) => (
          <line
            key={deg}
            x1="30"
            y1="3.5"
            x2="30"
            y2={deg % 90 === 0 ? '6.8' : '5.4'}
            stroke={deg === 0 ? '#FF5420' : 'rgba(255,255,255,0.22)'}
            strokeWidth={deg % 90 === 0 ? '1.3' : '0.9'}
            transform={`rotate(${deg} 30 30)`}
          />
        ))}

        {/* Cardinal labels */}
        <text x="30" y="13.5" textAnchor="middle" fill="#A1A1AA" fontSize="6.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">N</text>
        <text x="48.5" y="32" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">E</text>
        <text x="30" y="51" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">S</text>
        <text x="11.5" y="32" textAnchor="middle" fill="#52525B" fontSize="6" fontFamily="JetBrains Mono, monospace">W</text>

        {/* Wind push arrow (amber/orange) */}
        {windPushDeg !== null && (
          <g
            style={{
              transform: `rotate(${windPushDeg}deg)`,
              transformOrigin: '30px 30px',
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="30"
              y1="30"
              x2="30"
              y2="14.5"
              stroke="#FF7A3D"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="30,10.5 26.8,16.2 33.2,16.2" fill="#FF7A3D" />
          </g>
        )}

        {/* Safe Exit vector arrow (emerald) */}
        {evacuationBearingDeg !== null && (
          <g
            style={{
              transform: `rotate(${evacuationBearingDeg}deg)`,
              transformOrigin: '30px 30px',
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="30"
              y1="30"
              x2="30"
              y2="13.5"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <polygon points="30,9.5 26.5,15.8 33.5,15.8" fill="#34D399" />
          </g>
        )}

        <circle cx="30" cy="30" r="3" fill="#FAFAFA" />
        <circle cx="30" cy="30" r="1.2" fill="#0B0D13" />
      </svg>

      {/* Crisp Readouts (compact on mobile so it never touches the scale bar) */}
      <div className="hidden space-y-1.5 text-[11px] leading-tight sm:block">
        {evacuationLabel && (
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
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
