import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface MenuItem {
  label: string;
  hint?: string;
  icon?: ReactNode;
  onSelect: () => void;
}

/** Small dropdown button: closes on pick, outside click or Escape. */
export function Menu({ label, icon, items, dot }: { label: string; icon?: ReactNode; items: MenuItem[]; dot?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] px-2 py-1.5 text-zinc-300 transition hover:bg-white/[0.06] hover:text-white"
      >
        {icon}
        {label}
        {dot && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />}
        <ChevronDown className={`h-3 w-3 opacity-60 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 min-w-[190px] overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0D14]/95 py-1 shadow-2xl shadow-black/70 backdrop-blur-xl"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.07]"
            >
              <span className="text-zinc-400">{item.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block">{item.label}</span>
                {item.hint && <span className="block text-[11px] text-zinc-500">{item.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
