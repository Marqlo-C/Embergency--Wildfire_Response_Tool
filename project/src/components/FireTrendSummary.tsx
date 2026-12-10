import { ArrowUpRight, Flame, TrendingDown, TrendingUp } from 'lucide-react';
import type { FireTrend } from '../types/telemetry';

const ROTATION: Record<string, number> = { N: -45, NE: 0, E: 45, SE: 90, S: 135, SW: 180, W: 225, NW: 270 };

/** How the fire is changing, measured from satellite heat detections. */
export function FireTrendSummary({ trend }: { trend: FireTrend }) {
  const rows: { icon: JSX.Element; text: string; warn?: boolean }[] = [];

  if (trend.shift && trend.shift.miles >= 0.3) {
    rows.push({
      icon: (
        <ArrowUpRight
          className="h-3.5 w-3.5"
          style={{ transform: `rotate(${ROTATION[trend.shift.direction] ?? 0}deg)` }}
        />
      ),
      text: `Hottest area moved ${trend.shift.miles} mi ${trend.shift.direction} in the last day${
        trend.shift.towardYou ? ', toward you' : ''
      }.`,
      warn: trend.shift.towardYou,
    });
  } else if (trend.shift) {
    rows.push({ icon: <Flame className="h-3.5 w-3.5" />, text: 'Hottest area has held roughly in place over the last day.' });
  }

  if (trend.activity) {
    rows.push({
      icon: trend.activity === 'decreasing' ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />,
      text: `Satellite heat ${trend.activity} (${trend.freshDetections} detections in 12 h vs ${trend.olderDetections} in the 36 h before).`,
      warn: trend.activity === 'increasing',
    });
  }

  // Average spread only means something early on; months-old fires skew it.
  if (trend.avgAcresPerDay && trend.daysBurning && trend.daysBurning <= 14) {
    rows.push({
      icon: <Flame className="h-3.5 w-3.5" />,
      text: `Burning ${trend.daysBurning} days, averaging ${trend.avgAcresPerDay.toLocaleString()} acres/day.`,
    });
  }

  if (!rows.length) return null;
  return (
    <div className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-2.5">
      <p className="tabular-nums text-[10px] uppercase tracking-wider text-zinc-500">Growth trend · NASA VIIRS</p>
      {rows.map((r, i) => (
        <p key={i} className={`flex items-start gap-1.5 text-xs leading-snug ${r.warn ? 'text-red-300' : 'text-zinc-300'}`}>
          <span className="mt-px shrink-0">{r.icon}</span>
          {r.text}
        </p>
      ))}
    </div>
  );
}
