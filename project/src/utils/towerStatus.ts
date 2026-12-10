import type { CommsSector } from '../types/telemetry';

/**
 * Tower statuses are based on distance from the fire, not live outage data
 * (no public source has that), so label them for what they measure.
 */
export function towerStatusLabel(status: CommsSector['status']): string {
  if (status === 'At Risk') return 'In fire zone';
  if (status === 'Degraded') return 'Smoke/shutoff range';
  return 'Clear of fire';
}
