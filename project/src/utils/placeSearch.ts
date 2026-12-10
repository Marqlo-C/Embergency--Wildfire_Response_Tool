/**
 * Search-as-you-type for US addresses, places and cities, using Esri's World
 * Geocoder (no key needed for lookups that aren't stored). Requests go straight
 * from each visitor's browser, so there's no shared server quota to exhaust.
 */
const BASE = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer';

export interface PlaceSuggestion {
  text: string;
  magicKey: string;
}

export interface ResolvedPlace {
  label: string;
  lat: number;
  lon: number;
}

export async function suggestPlaces(text: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  if (text.trim().length < 3) return [];
  const url =
    `${BASE}/suggest?f=json&countryCode=USA&maxSuggestions=6` +
    `&category=${encodeURIComponent('Address,Postal,Populated Place,POI')}&text=${encodeURIComponent(text)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = await res.json();
  return (json.suggestions || [])
    .filter((s: { isCollection: boolean }) => !s.isCollection)
    .map((s: PlaceSuggestion) => ({ text: s.text.replace(/, USA$/, ''), magicKey: s.magicKey }));
}

export async function resolvePlace(s: PlaceSuggestion): Promise<ResolvedPlace | null> {
  const url =
    `${BASE}/findAddressCandidates?f=json&maxLocations=1&magicKey=${encodeURIComponent(s.magicKey)}` +
    `&SingleLine=${encodeURIComponent(s.text)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const c = (await res.json()).candidates?.[0];
  if (!c?.location) return null;
  return { label: s.text.split(',')[0], lat: c.location.y, lon: c.location.x };
}
