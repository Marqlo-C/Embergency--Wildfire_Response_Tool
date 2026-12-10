import type { CityInfo } from '../types/telemetry';

/** True when the searched location is in California ("CA" or "California"). */
export function isCalifornia(city: Pick<CityInfo, 'state'>): boolean {
  const s = (city.state || '').trim().toLowerCase();
  return s === 'ca' || s === 'california';
}

export interface OfficialLink {
  label: string;
  href: string;
}

/**
 * Official fire and evacuation sources that actually cover this location.
 * California gets CAL FIRE incidents and Genasys evacuation zones (used by CA
 * counties). Everywhere else gets InciWeb, the national interagency incident
 * site, since state agencies and zone systems vary.
 */
export function officialLinks(city: CityInfo): OfficialLink[] {
  if (isCalifornia(city)) {
    return [
      { label: 'CAL FIRE', href: 'https://www.fire.ca.gov/incidents' },
      { label: 'Evacuation zones', href: evacuationZonesUrl(city)! },
    ];
  }
  return [{ label: 'InciWeb incidents', href: 'https://inciweb.wildfire.gov/' }];
}

/** Genasys Protect zone map at this spot, California only. */
export function evacuationZonesUrl(city: CityInfo): string | null {
  return isCalifornia(city) ? `https://protect.genasys.com/search?z=13&latlon=${city.lat},${city.lon}` : null;
}
