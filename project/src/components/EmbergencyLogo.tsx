interface EmbergencyLogoProps {
  compact?: boolean;
}

export function EmbergencyLogo({ compact = false }: EmbergencyLogoProps) {
  if (compact) {
    return (
      <span className="inline-flex items-baseline select-none font-display text-[26px] font-bold leading-none tracking-[-0.05em] text-[#FAFAFA]">
        e
        <span className="ml-[2px] inline-block h-2 w-2 rounded-full bg-[#FF5420] shadow-[0_0_10px_rgba(255,84,32,0.8)]" />
      </span>
    );
  }

  return (
    <span className="group inline-flex items-baseline select-none font-display text-[24px] font-bold leading-none tracking-[-0.045em] text-[#FAFAFA] sm:text-[27px]">
      embergency
      <span className="ml-1 inline-block h-2.5 w-2.5 rounded-full bg-[#FF5420] shadow-[0_0_12px_rgba(255,84,32,0.85)] transition-transform duration-300 group-hover:scale-110" />
    </span>
  );
}
