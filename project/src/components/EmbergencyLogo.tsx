interface EmbergencyLogoProps {
  compact?: boolean;
}

export function EmbergencyLogo({ compact = false }: EmbergencyLogoProps) {
  if (compact) {
    return (
      <span className="inline-flex items-center select-none text-[26px] font-bold leading-none tracking-[-0.045em] text-[#FAFAFA]">
        e
        <span className="ml-1 inline-block h-2 w-2 translate-y-[3px] rounded-full bg-[#FF5420]" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center select-none text-[25px] font-bold leading-none tracking-[-0.045em] text-[#FAFAFA] sm:text-[28px]">
      embergency
      <span className="ml-1.5 inline-block h-2.5 w-2.5 translate-y-[3.5px] rounded-full bg-[#FF5420]" />
    </span>
  );
}
