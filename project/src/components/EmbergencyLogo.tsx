interface EmbergencyLogoProps {
  compact?: boolean;
}

export function EmbergencyLogo({ compact = false }: EmbergencyLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Custom SVG Mark: Geometric Flame Core + Radiating Signal Arcs */}
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9"
          fill="#12141B"
          stroke="rgba(255,84,32,0.38)"
          strokeWidth="1.5"
        />
        {/* Outer signal arc */}
        <path
          d="M23.8 10.2C26.5 12.2 28.2 15.3 28.2 18.8C28.2 21.1 27.5 23.2 26.2 25"
          stroke="#FF5420"
          strokeOpacity="0.45"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Inner signal arc */}
        <path
          d="M21.4 13.1C23.1 14.4 24.2 16.5 24.2 18.8C24.2 20.3 23.7 21.7 22.9 22.9"
          stroke="#FF7A3D"
          strokeOpacity="0.85"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Geometric flame / beacon core */}
        <path
          d="M14.6 8.5C15.9 11.9 19.6 14.3 19.6 19.1C19.6 22.7 16.8 25.6 13.3 25.6C9.8 25.6 7 22.7 7 19.1C7 16.9 8 14.9 9.5 13.5C9.7 15.1 10.6 16 11.6 16.3C11.5 13.4 12.8 10.7 14.6 8.5Z"
          fill="#FF5420"
        />
        <path
          d="M13.4 16.2C14.3 17.7 15.8 18.8 15.8 20.7C15.8 22.1 14.7 23.2 13.3 23.2C11.9 23.2 10.8 22.1 10.8 20.7C10.8 19.4 11.8 18.1 13.4 16.2Z"
          fill="#FFB347"
        />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-white">
            EMBER<span className="text-[#FF5420]">GENCY</span>
          </span>
          <span className="mt-0.5 font-mono-tech text-[9px] uppercase tracking-[0.18em] text-zinc-500">
            Wildfire · Grid · Comms
          </span>
        </span>
      )}
    </span>
  );
}
