// Safety data for the lookup endpoint: hospitals, shelters, satellite hotspots,
// animal refuges, fuel along the escape route, Caltrans road closures and
// neighborhood air quality. Every fetcher fails soft (returns [] or null) so a
// single slow or broken source never breaks a lookup.
//
// Files under api/_lib are not deployed as routes (Vercel skips "_" paths).


// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const toRad = (d) => (d * Math.PI) / 180;

function miles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const round1 = (n) => Math.round(n * 10) / 10;
const titleCase = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// Photon (OpenStreetMap search) is a shared free service; cache its answers so
// repeat lookups of the same area don't hit it again.
const photonCache = (globalThis.__embergencyPhotonCache ||= new Map());
async function getJson(url, opts = {}) {
  if (!url.startsWith('https://photon.komoot.io/')) return getJsonRaw(url, opts);
  const hit = photonCache.get(url);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await getJsonRaw(url, opts);
  if (value) photonCache.set(url, { value, expires: Date.now() + 3600_000 });
  if (photonCache.size > 500) photonCache.delete(photonCache.keys().next().value);
  return value;
}

async function getJsonRaw(url, { timeoutMs = 7000, headers, method, body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers, method, body });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// OpenStreetMap lookups go through Photon (photon.komoot.io). Nominatim's
// public server allows ~1 request/second and blocks bursty clients, which a
// single lookup here would trip.
const PHOTON_HEADERS = { 'User-Agent': 'Embergency/1.0 (wildfire safety app)' };

function normalizePhoton(f) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry?.coordinates || [];
  return {
    name: p.name || null,
    kind: p.osm_value,
    key: p.osm_key,
    lat,
    lon,
    town: p.city || p.town || p.village || p.county || '',
    state: p.state || '',
  };
}

// Text search for OSM features with a given tag ("amenity:hospital") inside a
// box around a point.
async function osmNearby(lat, lon, text, tag, halfSpanDeg, limit = 40) {
  const bbox = [lon - halfSpanDeg, lat - halfSpanDeg, lon + halfSpanDeg, lat + halfSpanDeg].join(',');
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(text)}&bbox=${bbox}&limit=${limit}` +
    (tag ? `&osm_tag=${encodeURIComponent(tag)}` : '');
  const json = await getJson(url, { timeoutMs: 6000, headers: PHOTON_HEADERS });
  return (json?.features || []).map(normalizePhoton).filter((h) => h.name && Number.isFinite(h.lat));
}

// Settlements matching a name, biased toward a point.
async function osmSettlements(name, lat, lon) {
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(name)}&lat=${lat}&lon=${lon}&limit=10&osm_tag=place`;
  const json = await getJson(url, { timeoutMs: 5000, headers: PHOTON_HEADERS });
  return (json?.features || [])
    .map(normalizePhoton)
    .filter((h) => ['city', 'town', 'village', 'hamlet', 'suburb'].includes(h.kind));
}

async function osmReverseName(lat, lon) {
  const json = await getJson(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&limit=1`, {
    timeoutMs: 4000,
    headers: PHOTON_HEADERS,
  });
  const p = json?.features?.[0]?.properties || {};
  return p.city || p.town || p.village || p.name || p.county || null;
}

// Simple in-memory TTL cache (per serverless instance).
// Kept on globalThis so it survives the dev server re-loading this module.
const cache = (globalThis.__embergencyCache ||= new Map());
async function cached(key, ttlMs, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  if (value) cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

// ---------------------------------------------------------------------------
// Hospitals: OpenStreetMap for locations, Medicare (CMS) to confirm a hospital
// is still operating and has an ER, HIFLD only for phone/beds/trauma details.
// HIFLD alone dates from 2017 and still lists hospitals that burned down.
// ---------------------------------------------------------------------------

const NAME_NOISE = new Set([
  'hospital', 'medical', 'center', 'centre', 'health', 'healthcare', 'the', 'of', 'and', 'campus',
  'regional', 'community', 'memorial', 'general', 'care', 'system', 'inc', 'llc', 'at', 'a', 'st', 'saint',
]);
const nameTokens = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !NAME_NOISE.has(t));

// Same hospital if the distinctive words mostly overlap ("Enloe Medical Center"
// vs "ENLOE HEALTH"), not just a shared county name ("Butte County PHF").
const PLACE_WORDS = new Set(['county', 'valley', 'district', 'city', 'north', 'south', 'east', 'west']);
function sameHospital(a, b) {
  const ta = nameTokens(a).filter((t) => !PLACE_WORDS.has(t));
  const tb = new Set(nameTokens(b).filter((t) => !PLACE_WORDS.has(t)));
  if (!ta.length || !tb.size) return false;
  const shared = ta.filter((t) => tb.has(t)).length;
  return shared >= Math.min(2, ta.length, tb.size);
}

async function fetchCmsHospitals(state) {
  if (!state || state.length !== 2) return null;
  return cached(`cms:${state}`, 6 * 3600_000, async () => {
    const url =
      'https://data.cms.gov/provider-data/api/1/datastore/query/xubh-q36u/0' +
      `?limit=1500&conditions[0][property]=state&conditions[0][value]=${state}&conditions[0][operator]=%3D`;
    // data.cms.gov's CDN rejects requests without a browser-like User-Agent.
    const json = await getJson(url, {
      timeoutMs: 8000,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Embergency/1.0)', Accept: 'application/json' },
    });
    const rows = json?.results;
    return Array.isArray(rows) && rows.length ? rows : null;
  });
}

async function fetchHifldHospitals(city) {
  const params = new URLSearchParams({
    where: "STATUS='OPEN'",
    geometry: `${city.lon},${city.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '90000',
    units: 'esriSRUnit_Meter',
    outFields: 'NAME,ADDRESS,CITY,STATE,TELEPHONE,BEDS,TRAUMA,HELIPAD,TYPE',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '60',
    f: 'json',
  });
  const json = await getJson(
    `https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/Hospitals_hifld/FeatureServer/0/query?${params}`,
    { timeoutMs: 6000 }
  );
  return (json?.features || [])
    .filter((f) => typeof f.geometry?.y === 'number')
    .map((f) => ({ ...f.attributes, lat: f.geometry.y, lon: f.geometry.x }));
}

const STATE_CODES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO',
  connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID',
  illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA',
  maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS',
  missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH',
  oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA',
  washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
};
const stateCode = (s) => (String(s || '').length === 2 ? String(s).toUpperCase() : STATE_CODES[String(s || '').toLowerCase()] || null);

async function fetchHospitals(city, fire) {
  const [osmHits, hifld, cms] = await Promise.all([
    osmNearby(city.lat, city.lon, 'hospital', 'amenity:hospital', 0.75, 50),
    fetchHifldHospitals(city).catch(() => []),
    fetchCmsHospitals(stateCode(city.state)).catch(() => null),
  ]);

  const findCms = (name, town) =>
    cms?.find((r) => r.citytown?.toLowerCase() === String(town || '').toLowerCase() && sameHospital(r.facility_name, name)) ||
    null;

  const list = [];
  for (const h of osmHits) {
    list.push({ name: h.name, lat: h.lat, lon: h.lon, town: h.town });
  }
  // Add HIFLD entries OpenStreetMap doesn't have; CMS decides below if they're real.
  for (const h of hifld) {
    const twin = list.find((o) => miles(o.lat, o.lon, h.lat, h.lon) < 0.4 || sameHospital(o.name, h.NAME));
    if (twin) {
      twin.hifld = h;
      continue;
    }
    list.push({ name: titleCase(h.NAME), lat: h.lat, lon: h.lon, town: titleCase(h.CITY), hifld: h });
  }

  const cityToFire = fire ? miles(city.lat, city.lon, fire.lat, fire.lon) : null;
  const out = [];
  const seenHospitals = new Set();
  for (const h of list) {
    const cmsRow = findCms(h.name, h.town) || (h.hifld && findCms(h.hifld.NAME, h.hifld.CITY));
    // With Medicare data available, a hospital must be on it. That drops closed
    // sites still lingering in older data (HIFLD still lists hospitals that burned).
    if (cms && !cmsRow) continue;
    const er = cmsRow ? cmsRow.emergency_services === 'Yes' : null;
    const type = h.hifld?.TYPE || cmsRow?.hospital_type || '';
    if (/psychiatric|rehabilitation|long term|behavioral|\bphf\b/i.test(`${type} ${h.name}`)) continue;
    const dupKey = cmsRow?.facility_id || `${h.lat.toFixed(3)},${h.lon.toFixed(3)}`;
    if (seenHospitals.has(dupKey)) continue;
    seenHospitals.add(dupKey);

    const distFromCity = miles(city.lat, city.lon, h.lat, h.lon);
    if (distFromCity > 55) continue;
    const distFromFire = fire ? miles(h.lat, h.lon, fire.lat, fire.lon) : null;
    const hf = h.hifld || {};
    out.push({
      id: `hosp-${h.lat.toFixed(4)},${h.lon.toFixed(4)}`,
      name: h.name && !h.hifld?.NAME?.includes(h.name) ? h.name : titleCase(cmsRow?.facility_name || h.name),
      kind: 'Hospital',
      address: cmsRow
        ? [titleCase(cmsRow.address), titleCase(cmsRow.citytown), cmsRow.state].join(', ')
        : [titleCase(hf.ADDRESS), h.town].filter(Boolean).join(', '),
      phone: (hf.TELEPHONE && hf.TELEPHONE !== 'NOT AVAILABLE' ? hf.TELEPHONE : null) || cmsRow?.telephone_number || null,
      beds: typeof hf.BEDS === 'number' && hf.BEDS > 0 ? hf.BEDS : null,
      trauma: hf.TRAUMA && hf.TRAUMA !== 'NOT AVAILABLE' ? hf.TRAUMA : null,
      helipad: hf.HELIPAD === 'Y',
      er,
      verified: Boolean(cmsRow),
      lat: Number(h.lat.toFixed(5)),
      lon: Number(h.lon.toFixed(5)),
      distanceFromCityMiles: round1(distFromCity),
      distanceFromFireMiles: distFromFire === null ? null : round1(distFromFire),
      awayFromFire: distFromFire === null || cityToFire === null ? true : distFromFire > cityToFire + 1.5,
      source: cmsRow ? 'OpenStreetMap + Medicare (CMS)' : 'OpenStreetMap',
    });
  }

  out.sort((a, b) => {
    if (Boolean(a.er) !== Boolean(b.er)) return a.er ? -1 : 1;
    if (a.awayFromFire !== b.awayFromFire) return a.awayFromFire ? -1 : 1;
    return a.distanceFromCityMiles - b.distanceFromCityMiles;
  });
  return out.slice(0, 12);
}

// ---------------------------------------------------------------------------
// Open evacuation shelters (FEMA National Shelter System, includes Red Cross).
// ---------------------------------------------------------------------------

async function fetchShelters(city) {
  const params = new URLSearchParams({
    where: "shelter_status='OPEN'",
    geometry: `${city.lon},${city.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '100000',
    units: 'esriSRUnit_Meter',
    outFields: 'shelter_id,shelter_name,address,city,state,org_name,evacuation_capacity,total_population,pet_accommodations_code,wheelchair_accessible',
    returnGeometry: 'true',
    outSR: '4326',
    f: 'json',
  });
  const json = await getJson(`https://gis.fema.gov/arcgis/rest/services/NSS/OpenShelters/MapServer/0/query?${params}`, {
    timeoutMs: 6000,
  });
  return (json?.features || [])
    .filter((f) => typeof f.geometry?.y === 'number')
    .map((f) => {
      const a = f.attributes;
      const lat = f.geometry.y;
      const lon = f.geometry.x;
      return {
        id: `shelter-${a.shelter_id}`,
        name: a.shelter_name,
        address: [a.address, a.city, a.state].filter(Boolean).join(', '),
        operator: a.org_name || null,
        capacity: a.evacuation_capacity || null,
        population: a.total_population ?? null,
        petsAllowed: a.pet_accommodations_code ? !/no/i.test(a.pet_accommodations_code) : null,
        wheelchairAccessible: a.wheelchair_accessible ? /y/i.test(a.wheelchair_accessible) : null,
        lat,
        lon,
        distanceMiles: round1(miles(city.lat, city.lon, lat, lon)),
      };
    })
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
    .slice(0, 10);
}

// ---------------------------------------------------------------------------
// Satellite heat detections from the last 24h (NASA FIRMS VIIRS via Esri).
// ---------------------------------------------------------------------------

async function fetchHotspots(city) {
  const params = new URLSearchParams({
    where: 'hours_old <= 24',
    geometry: `${city.lon},${city.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '60000',
    units: 'esriSRUnit_Meter',
    outFields: 'hours_old,frp,confidence',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '400',
    f: 'json',
  });
  const json = await getJson(
    'https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/' +
      `Satellite_VIIRS_Thermal_Hotspots_and_Fire_Activity/FeatureServer/0/query?${params}`,
    { timeoutMs: 6000 }
  );
  return (json?.features || [])
    .filter((f) => typeof f.geometry?.y === 'number' && f.attributes?.confidence !== 'low')
    .map((f) => ({
      lat: Number(f.geometry.y.toFixed(5)),
      lon: Number(f.geometry.x.toFixed(5)),
      hoursOld: f.attributes.hours_old,
      frp: f.attributes.frp, // fire radiative power, MW: rough intensity
    }));
}

// ---------------------------------------------------------------------------
// Places that take animals: animal shelters and fairgrounds.
// ---------------------------------------------------------------------------

async function fetchAnimalRefuges(city) {
  const [shelters, fairs] = await Promise.all([
    osmNearby(city.lat, city.lon, 'animal shelter', 'amenity:animal_shelter', 0.5, 15),
    osmNearby(city.lat, city.lon, 'fairgrounds', null, 0.6, 15),
  ]);
  const seen = new Set();
  return [
    ...shelters.map((h) => ({ h, kind: 'Animal shelter' })),
    ...fairs
      .filter((h) => /fair/i.test(h.name) && !['highway', 'railway', 'public_transport', 'tourism'].includes(h.key) && !/\b(inn|rv|hotel|motel|park & ride)\b/i.test(h.name))
      .map((h) => ({ h, kind: 'Fairgrounds' })),
  ]
    .filter(({ h }) => h.name && !seen.has(h.name) && seen.add(h.name))
    .map(({ h, kind }) => {
      const lat = Number(h.lat);
      const lon = Number(h.lon);
      return {
        id: `animal-${lat.toFixed(4)},${lon.toFixed(4)}`,
        name: h.name,
        kind,
        lat,
        lon,
        distanceMiles: round1(miles(city.lat, city.lon, lat, lon)),
      };
    })
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
    .slice(0, 6);
}

// ---------------------------------------------------------------------------
// Gas stations along the escape route.
// ---------------------------------------------------------------------------

async function fetchFuelAlongRoute(path) {
  if (!Array.isArray(path) || path.length < 2) return [];
  const lats = path.map((p) => p[0]);
  const lons = path.map((p) => p[1]);
  const pad = 0.02;
  const viewbox = [Math.min(...lons) - pad, Math.max(...lats) + pad, Math.max(...lons) + pad, Math.min(...lats) - pad].join(',');
  const bbox = viewbox.split(',').map(Number);
  const photonBox = [bbox[0], bbox[3], bbox[2], bbox[1]].join(',');
  // Photon is a text search, so ask for common words and brands and merge.
  const terms = ['gas', 'fuel', 'chevron', '76'];
  const batches = await Promise.all(
    terms.map((t) =>
      getJson(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(t)}&osm_tag=amenity:fuel&limit=50&bbox=${photonBox}`,
        { timeoutMs: 4000, headers: PHOTON_HEADERS }
      )
    )
  );
  const seen = new Set();
  const hits = batches
    .flatMap((j) => (j?.features || []).map(normalizePhoton))
    .filter((h) => Number.isFinite(h.lat) && !seen.has(`${h.lat},${h.lon}`) && seen.add(`${h.lat},${h.lon}`));
  const step = Math.max(1, Math.floor(path.length / 200));
  const stops = [];
  for (const h of hits) {
    const lat = Number(h.lat);
    const lon = Number(h.lon);
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < path.length; i += step) {
      const d = miles(lat, lon, path[i][0], path[i][1]);
      if (d < best) {
        best = d;
        at = i;
      }
    }
    if (best > 0.5) continue; // more than half a mile off the route
    const name = h.name || 'Gas station';
    stops.push({ id: `fuel-${lat.toFixed(4)},${lon.toFixed(4)}`, name, lat, lon, offRouteMiles: round1(best), order: at / path.length });
  }
  // Spread them along the route and keep a handful.
  stops.sort((a, b) => a.order - b.order);
  const picked = [];
  for (const s of stops) if (!picked.length || s.order - picked[picked.length - 1].order > 0.08) picked.push(s);
  return picked.slice(0, 5).map(({ order, ...s }) => ({ ...s, routeProgress: Math.round(order * 100) }));
}

// ---------------------------------------------------------------------------
// Caltrans lane-closure feed (California only). Full closures that are active
// now feed into escape-route scoring; everything nearby goes on the map.
// ---------------------------------------------------------------------------

const CALTRANS_DISTRICTS = [
  [1, 40.8, -124.1], [2, 40.6, -122.4], [3, 39.1, -121.6], [4, 37.8, -122.3], [5, 35.3, -120.7],
  [6, 36.7, -119.8], [7, 34.05, -118.25], [8, 34.1, -117.3], [9, 37.4, -118.4], [10, 37.95, -121.3],
  [11, 32.7, -117.2], [12, 33.7, -117.8],
];

async function fetchRoadClosures(city) {
  if (stateCode(city.state) !== 'CA') return [];
  const nearest = CALTRANS_DISTRICTS.map(([d, lat, lon]) => ({ d, dist: miles(city.lat, city.lon, lat, lon) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);
  const feeds = await Promise.all(
    nearest.map(({ d }) => {
      const dd = String(d).padStart(2, '0');
      return cached(`caltrans:${dd}`, 5 * 60_000, () =>
        getJson(`https://cwwp2.dot.ca.gov/data/d${d}/lcs/lcsStatusD${dd}.json`, { timeoutMs: 7000 })
      );
    })
  );

  const now = Date.now() / 1000;
  const closures = [];
  for (const feed of feeds) {
    for (const row of feed?.data || []) {
      const l = row.lcs;
      const c = l?.closure;
      const b = l?.location?.begin;
      if (!c || !b) continue;
      const ts = c.closureTimestamp || {};
      const start = Number(ts.closureStartEpoch) || 0;
      const end = ts.isClosureEndIndefinite === 'true' ? Infinity : Number(ts.closureEndEpoch) || 0;
      if (!(start <= now && now <= end)) continue;
      const lat = Number(b.beginLatitude);
      const lon = Number(b.beginLongitude);
      if (!lat || !lon) continue;
      const dist = miles(city.lat, city.lon, lat, lon);
      if (dist > 60) continue;
      const full = /full/i.test(c.typeOfClosure || '');
      if (!full && dist > 15) continue; // lane closures only when close, to avoid clutter
      closures.push({
        id: `closure-${l.index}`,
        route: b.beginRoute,
        description: `${b.beginRoute} ${b.beginDirection || ''} at ${b.beginLocationName || b.beginNearbyPlace || 'unknown'}`.replace(/\s+/g, ' '),
        type: c.typeOfClosure,
        facility: c.facility,
        full,
        lat,
        lon,
        distanceMiles: round1(dist),
      });
    }
  }
  return closures.sort((a, b) => Number(b.full) - Number(a.full) || a.distanceMiles - b.distanceMiles).slice(0, 40);
}

// ---------------------------------------------------------------------------
// Neighborhood air quality from PurpleAir (needs PURPLEAIR_API_KEY).
// ---------------------------------------------------------------------------

async function fetchLocalAir(city, pm25ToAqi) {
  const key = process.env.PURPLEAIR_API_KEY;
  if (!key) return [];
  const d = 0.25;
  const params = new URLSearchParams({
    fields: 'name,latitude,longitude,pm2.5_10minute',
    location_type: '0',
    max_age: '3600',
    nwlng: String(city.lon - d),
    nwlat: String(city.lat + d),
    selng: String(city.lon + d),
    selat: String(city.lat - d),
  });
  const json = await getJson(`https://api.purpleair.com/v1/sensors?${params}`, {
    timeoutMs: 6000,
    headers: { 'X-API-Key': key },
  });
  const f = json?.fields || [];
  const idx = (n) => f.indexOf(n);
  return (json?.data || [])
    .map((r) => {
      const lat = r[idx('latitude')];
      const lon = r[idx('longitude')];
      const pm = r[idx('pm2.5_10minute')];
      if (typeof lat !== 'number' || typeof pm !== 'number') return null;
      return {
        id: `pa-${r[idx('sensor_index')] ?? `${lat},${lon}`}`,
        name: r[idx('name')] || 'PurpleAir sensor',
        lat,
        lon,
        pm25: round1(pm),
        aqi: pm25ToAqi(pm),
        distanceMiles: round1(miles(city.lat, city.lon, lat, lon)),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceMiles - b.distanceMiles)
    .slice(0, 12);
}

// ---------------------------------------------------------------------------
// Cell sites from OpenCelliD (crowdsourced, all carriers; needs OPENCELLID_TOKEN).
// The free key allows ~1,000 credits/day and every returned cell costs one, so
// we only ask about small boxes around the user and the fire, and cache a day.
// ---------------------------------------------------------------------------

const US_CARRIERS = [
  ['AT&T', [[310, [30, 150, 170, 280, 380, 410, 560, 680, 950, 980]], [311, [180]], [313, [100]]]],
  ['Verizon', [[310, [4, 10, 12, 13, 590, 890, 910]], [311, [110, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 390, 480, 481, 482, 483, 484, 485, 486, 487, 488, 489]]]],
  ['T-Mobile', [[310, [120, 160, 200, 210, 220, 230, 240, 250, 260, 310, 490, 660, 800]], [311, [490, 660, 882]], [312, [250, 530]], [316, [10]]]],
  ['UScellular', [[311, [580, 581, 582, 583, 584, 585, 586, 587, 588]]]],
];
function carrierName(mcc, mnc) {
  for (const [name, groups] of US_CARRIERS) {
    for (const [m, list] of groups) if (m === Number(mcc) && list.includes(Number(mnc))) return name;
  }
  return `Carrier ${mcc}-${mnc}`;
}

function towerStatus(lat, lon, fire) {
  if (!fire) return { status: 'Nominal', distanceToFireMiles: null };
  const d = round1(miles(lat, lon, fire.lat, fire.lon));
  return { status: d <= 6 ? 'At Risk' : d <= 14 ? 'Degraded' : 'Nominal', distanceToFireMiles: d };
}

async function cellsInBox(lat, lon, half) {
  const key = process.env.OPENCELLID_TOKEN;
  if (!key) return null;
  const bbox = [lat - half, lon - half, lat + half, lon + half].map((n) => n.toFixed(4)).join(',');
  return cached(`ocid:${bbox}`, 24 * 3600_000, async () => {
    const json = await getJson(
      `https://opencellid.org/cell/getInArea?key=${encodeURIComponent(key)}&BBOX=${bbox}&limit=30&format=json`,
      { timeoutMs: 6000 }
    );
    // Errors come back as {error, code}; treat them like "no data".
    return Array.isArray(json?.cells) ? json.cells : null;
  });
}

async function fetchOpenCellIdTowers(city, fire) {
  if (!process.env.OPENCELLID_TOKEN) return [];
  // One ~2 km box around you: every returned cell costs a credit and the free
  // key gets ~1,000 a day, so this keeps it to a few dozen per new place.
  const spots = [[city.lat, city.lon]];
  const boxes = await Promise.all(spots.map(([la, lo]) => cellsInBox(la, lo, 0.01).catch(() => null)));

  // Many cells share one physical site: group by ~100 m and by carrier.
  const sites = new Map();
  for (const cell of boxes.flat().filter(Boolean)) {
    const lat = Number(cell.lat);
    const lon = Number(cell.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const carrier = carrierName(cell.mcc, cell.mnc);
    const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
    const site = sites.get(key) || { lat, lon, carriers: new Set(), radios: new Set(), cells: 0 };
    site.carriers.add(carrier);
    if (cell.radio) site.radios.add(cell.radio);
    site.cells += 1;
    sites.set(key, site);
  }
  return [...sites.entries()].map(([key, site]) => ({
    id: `ocid-${key}`,
    name: [...site.carriers].join(' · '),
    callsign: null,
    address: `${[...site.radios].join('/') || 'Cell'} site · ${site.cells} cell${site.cells === 1 ? '' : 's'} reported`,
    structureType: 'CELL SITE',
    heightMeters: null,
    lat: Number(site.lat.toFixed(5)),
    lon: Number(site.lon.toFixed(5)),
    ...towerStatus(site.lat, site.lon, fire),
    coverageRadiusMiles: 2,
    source: 'OpenCelliD',
  }));
}

/** FCC towers plus OpenCelliD sites, without double-counting the same spot. */
async function mergeCellSites(fccTowers, city, fire) {
  const extra = await fetchOpenCellIdTowers(city, fire).catch(() => []);
  const merged = [...fccTowers];
  for (const site of extra) {
    if (!merged.some((t) => miles(t.lat, t.lon, site.lat, site.lon) < 0.1)) merged.push(site);
  }
  const anchor = fire || city;
  merged.sort((a, b) => miles(a.lat, a.lon, anchor.lat, anchor.lon) - miles(b.lat, b.lon, anchor.lat, anchor.lon));
  return merged.slice(0, 60);
}

// ---------------------------------------------------------------------------
// Next 48 hours of fire weather from the National Weather Service grid
// forecast: wind, gusts and humidity, hour by hour, with "red flag" hours
// (gusts >= 25 mph and humidity <= 15%, the common California criteria).
// ---------------------------------------------------------------------------

const NWS_HEADERS = { 'User-Agent': 'Embergency/1.0 (wildfire safety app; contact via site)', Accept: 'application/geo+json' };

// "2026-12-10T08:00:00+00:00/PT3H" -> [startMs, hours]
function parseValidTime(validTime) {
  const [start, dur] = validTime.split('/');
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?/.exec(dur || '') || [];
  return [Date.parse(start), (Number(m[1]) || 0) * 24 + (Number(m[2]) || 0) || 1];
}

function hourly(series, now, hours) {
  const out = new Array(hours).fill(null);
  for (const v of series?.values || []) {
    const [start, len] = parseValidTime(v.validTime);
    for (let h = 0; h < len; h++) {
      const idx = Math.floor((start + h * 3600_000 - now) / 3600_000);
      if (idx >= 0 && idx < hours) out[idx] = v.value;
    }
  }
  return out;
}

async function fetchFireWeather(lat, lon) {
  const point = await getJson(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`, {
    timeoutMs: 5000,
    headers: NWS_HEADERS,
  });
  const gridUrl = point?.properties?.forecastGridData;
  if (!gridUrl) return null; // outside the US, or NWS unavailable
  const grid = await cached(`nwsgrid:${gridUrl}`, 30 * 60_000, () =>
    getJson(gridUrl, { timeoutMs: 6000, headers: NWS_HEADERS })
  );
  const p = grid?.properties;
  if (!p) return null;

  const HOURS = 48;
  const now = Math.floor(Date.now() / 3600_000) * 3600_000;
  const kmhToMph = (v) => (v == null ? null : Math.round(v * 0.621371));
  const gust = hourly(p.windGust, now, HOURS).map(kmhToMph);
  const wind = hourly(p.windSpeed, now, HOURS).map(kmhToMph);
  const rh = hourly(p.relativeHumidity, now, HOURS).map((v) => (v == null ? null : Math.round(v)));

  const hours = gust.map((g, i) => ({
    t: new Date(now + i * 3600_000).toISOString(),
    gustMph: g,
    windMph: wind[i],
    rh: rh[i],
    redFlag: g != null && rh[i] != null && g >= 25 && rh[i] <= 15,
  }));
  if (!hours.some((h) => h.gustMph != null || h.rh != null)) return null;

  // "Worst" hour: highest gusts, ties broken by lowest humidity.
  const worst = hours
    .filter((h) => h.gustMph != null)
    .sort((a, b) => b.gustMph - a.gustMph || (a.rh ?? 100) - (b.rh ?? 100))[0] || null;
  return { hours, worst, redFlagHours: hours.filter((h) => h.redFlag).length, source: 'NWS' };
}

// ---------------------------------------------------------------------------
// County emergency alert sign-up. Official evacuation orders go out through
// each county's own alert system, and you only get them if you've signed up.
// ---------------------------------------------------------------------------

async function fetchAlertSignup(lat, lon) {
  const key = `county:${lat.toFixed(2)},${lon.toFixed(2)}`;
  const county = await cached(key, 7 * 24 * 3600_000, async () => {
    const json = await getJson(
      'https://geocoding.geo.census.gov/geocoder/geographies/coordinates' +
        `?x=${lon}&y=${lat}&benchmark=Public_AR_Current&vintage=Current_Current&layers=Counties&format=json`,
      { timeoutMs: 6000 }
    );
    const c = json?.result?.geographies?.Counties?.[0];
    return c ? { name: c.NAME, stateFips: c.STATE } : null;
  });
  if (!county) return null;
  if (county.stateFips === '06') {
    // California: Cal OES lists every county's alert program on one page.
    return {
      county: county.name,
      label: `Sign up for ${county.name} emergency alerts`,
      url: 'https://calalerts.org/signup.html',
      official: true,
    };
  }
  return {
    county: county.name,
    label: `Find ${county.name}'s emergency alert sign-up`,
    url: `https://www.google.com/search?q=${encodeURIComponent(`${county.name} emergency alerts sign up`)}`,
    official: false,
  };
}

// ---------------------------------------------------------------------------
// Which way is the fire growing? Compare where satellites saw heat in the last
// 12 hours with where they saw it 12-48 hours ago (NASA VIIRS). The shift of
// the "hot" center is a measured direction of spread, not a model.
// ---------------------------------------------------------------------------

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function bearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

async function fetchFireTrend(fire, city) {
  const params = new URLSearchParams({
    where: 'hours_old <= 48',
    geometry: `${fire.lon},${fire.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '30000',
    units: 'esriSRUnit_Meter',
    outFields: 'hours_old,frp,confidence',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '1000',
    f: 'json',
  });
  const json = await getJson(
    'https://services9.arcgis.com/RHVPKKiFTONKtxq3/arcgis/rest/services/' +
      `Satellite_VIIRS_Thermal_Hotspots_and_Fire_Activity/FeatureServer/0/query?${params}`,
    { timeoutMs: 6000 }
  );
  const pts = (json?.features || [])
    .filter((f) => typeof f.geometry?.y === 'number' && f.attributes?.confidence !== 'low')
    .map((f) => ({ lat: f.geometry.y, lon: f.geometry.x, age: f.attributes.hours_old, frp: f.attributes.frp || 0 }));

  const fresh = pts.filter((p) => p.age <= 12);
  const older = pts.filter((p) => p.age > 12);
  // Weight by fire radiative power so the hottest areas pull the center.
  const center = (list) => {
    const w = list.reduce((a, p) => a + (p.frp || 0.1), 0);
    return {
      lat: list.reduce((a, p) => a + p.lat * (p.frp || 0.1), 0) / w,
      lon: list.reduce((a, p) => a + p.lon * (p.frp || 0.1), 0) / w,
    };
  };

  let shift = null;
  if (fresh.length >= 3 && older.length >= 3) {
    const a = center(older);
    const b = center(fresh);
    const d = miles(a.lat, a.lon, b.lat, b.lon);
    const deg = bearing(a.lat, a.lon, b.lat, b.lon);
    const toCity = bearing(b.lat, b.lon, city.lat, city.lon);
    const diff = Math.abs(((deg - toCity + 540) % 360) - 180);
    shift = {
      miles: round1(d),
      direction: COMPASS[Math.round(deg / 45) % 8],
      towardYou: d >= 0.3 && diff <= 45,
    };
  }

  const days = fire.discoveredAt ? (Date.now() - Date.parse(fire.discoveredAt)) / 86400_000 : null;
  return {
    freshDetections: fresh.length,
    olderDetections: older.length,
    // Hot spots seen in the last 12h vs. the 36h before (per hour), as a rough activity trend.
    activity:
      older.length || fresh.length
        ? fresh.length / 12 > (older.length / 36) * 1.25
          ? 'increasing'
          : fresh.length / 12 < (older.length / 36) * 0.75
            ? 'decreasing'
            : 'steady'
        : null,
    shift,
    daysBurning: days != null && days >= 0 ? round1(days) : null,
    avgAcresPerDay: days && days >= 0.5 && fire.acres ? Math.round(fire.acres / days) : null,
  };
}

module.exports = {
  fetchFireTrend,
  fetchAlertSignup,
  fetchFireWeather,
  mergeCellSites,
  osmSettlements,
  osmReverseName,
  fetchHospitals,
  fetchShelters,
  fetchHotspots,
  fetchAnimalRefuges,
  fetchFuelAlongRoute,
  fetchRoadClosures,
  fetchLocalAir,
};
