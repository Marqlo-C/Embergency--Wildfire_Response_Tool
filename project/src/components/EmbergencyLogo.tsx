interface EmbergencyLogoProps {
  compact?: boolean;
}

export function EmbergencyLogo({ compact = false }: EmbergencyLogoProps) {
  return (
    <span className="group inline-flex items-center gap-2.5 select-none">
      {/* Unboxed Architectural Ember-Beacon Monolith */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 group-hover:scale-[1.04]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="emberCore" x1="14" y1="9" x2="14" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF8A4C" />
            <stop offset="55%" stopColor="#FF5420" />
            <stop offset="100%" stopColor="#D92D16" />
          </linearGradient>
        </defs>

        {/* Outer architectural beacon diamond (split at top apex like a broadcast spire) */}
        <path
          d="M11.6 6.2L5 17.6L14 25.5L23 17.6L16.4 6.2"
          stroke="#F4F4F5"
          strokeWidth="1.9"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Apex signal spire dot */}
        <rect x="13" y="2.2" width="2" height="3.2" fill="#FF5420" />

        {/* Inner incandescent ember facet */}
        <path
          d="M14 9.8L18.4 17.3L14 21.4L9.6 17.3L14 9.8Z"
          fill="url(#emberCore)"
        />
        {/* Precision specular core highlight */}
        <path
          d="M14 13.4L15.8 16.7L14 18.4L12.2 16.7L14 13.4Z"
          fill="#FFF7ED"
          fillOpacity="0.92"
        />
      </svg>

      {!compact && (
        <span
          className="text-[19px] font-bold tracking-[-0.04em] text-[#FAFAFA]"
          style={{ fontFamily: "'Syne', 'Space Grotesk', sans-serif" }}
        >
          embergency
        </span>
      )}
    </span>
  );
}
