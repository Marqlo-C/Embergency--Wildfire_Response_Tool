interface EmbergencyLogoProps {
  compact?: boolean;
}

export function EmbergencyLogo({ compact = false }: EmbergencyLogoProps) {
  return (
    <span className="group inline-flex items-center gap-2.5 select-none">
      {/* 01 · Signal Monolith — ascending slanted cell-signal / ember bars */}
      <svg
        width="26"
        height="22"
        viewBox="0 0 26 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 group-hover:translate-x-[1px]"
        aria-hidden="true"
      >
        <path d="M2.5 19.5L4.9 13.5H8.3L5.9 19.5H2.5Z" fill="#A1A1AA" />
        <path d="M9.7 19.5L13.3 9.5H16.7L13.1 19.5H9.7Z" fill="#F4F4F5" />
        <path d="M16.9 19.5L21.7 5.5H25.1L20.3 19.5H16.9Z" fill="#FF5420" />
      </svg>

      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-[0.16em] text-[#FAFAFA]">
          EMBERGENCY
        </span>
      )}
    </span>
  );
}
