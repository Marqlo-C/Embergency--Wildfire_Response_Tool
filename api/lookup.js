// Vercel Serverless Function: /api/lookup
// Proxies OpenWeatherMap, Xweather, and Unwired Labs server-side so API keys
// are never exposed in the client bundle, with graceful fallback to historical
// / simulated wildfire scenarios when keys are absent or trials expire.

const SCENARIOS = {
  paradise: {
    id: 'paradise',
    label: 'Camp Fire (2018 Historical)',
    city: {
      name: 'Paradise',
      state: 'CA',
      country: 'US',
      lat: 39.7596,
      lon: -121.6219,
    },
    weather: {
      tempF: 64,
      humidity: 14,
      windMph: 38,
      windDeg: 55,
      condition: 'Red Flag Dry Wind',
    },
    fire: {
      name: 'Camp Fire — Pulga / Concow',
      lat: 39.8103,
      lon: -121.4347,
      acres: 153336,
      containment: 5,
      updatedAt: '2018-11-08T15:30:00Z',
      corridorAddress: 'Camp Creek Rd & Hwy 70, Pulga, Butte County, CA 95965',
    },
    commsNote:
      '17 regional cell sites impacted in the 2018 event; 56% of initial emergency alert calls failed along the Ridge corridor.',
  },
  palisades: {
    id: 'palisades',
    label: 'Palisades Corridor (Sim)',
    city: {
      name: 'Pacific Palisades',
      state: 'CA',
      country: 'US',
      lat: 34.048,
      lon: -118.526,
    },
    weather: {
      tempF: 72,
      humidity: 11,
      windMph: 45,
      windDeg: 35,
      condition: 'Extreme Santa Ana Winds',
    },
    fire: {
      name: 'Palisades Ridge Wildfire',
      lat: 34.0722,
      lon: -118.5625,
      acres: 23448,
      containment: 14,
      updatedAt: '2025-01-08T19:15:00Z',
      corridorAddress: 'Topanga Canyon Blvd & Palisades Dr, Los Angeles, CA 90272',
    },
    commsNote:
      'Coastal canyon topography amplifies single-tower dependency; ridge-top microwave backhaul links face severe smoke & thermal risk.',
  },
  lahaina: {
    id: 'lahaina',
    label: 'Lahaina (2023 Historical)',
    city: {
      name: 'Lahaina',
      state: 'HI',
      country: 'US',
      lat: 20.8783,
      lon: -156.6825,
    },
    weather: {
      tempF: 84,
      humidity: 22,
      windMph: 52,
      windDeg: 75,
      condition: 'Downslope Gale Winds',
    },
    fire: {
      name: 'Lahaina Brush & Urban Fire',
      lat: 20.8891,
      lon: -156.6644,
      acres: 2170,
      containment: 0,
      updatedAt: '2023-08-08T23:00:00Z',
      corridorAddress: 'Lahainaluna Rd & Honoapiilani Hwy, Lahaina, Maui, HI 96761',
    },
    commsNote:
      'Downed power poles severed fiber backhaul and cellular coverage across West Maui within the first two hours.',
  },
  redding: {
    id: 'redding',
    label: 'Shasta / Redding (Sim)',
    city: {
      name: 'Redding',
      state: 'CA',
      country: 'US',
      lat: 40.5865,
      lon: -122.3917,
    },
    weather: {
      tempF: 94,
      humidity: 19,
      windMph: 22,
      windDeg: 310,
      condition: 'Hot & Dry North Wind',
    },
    fire: {
      name: 'Whiskeytown Creek Fire',
      lat: 40.6428,
      lon: -122.495,
      acres: 4820,
      containment: 38,
      updatedAt: '2025-08-14T21:40:00Z',
      corridorAddress: 'CA-299 & Shasta Dam Blvd, Shasta County, CA 96003',
    },
    commsNote:
      'Highway 299 relay corridor is within the primary smoke plume; portable COW (Cell on Wheels) staging recommended.',
  },
};

function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function windDirectionLabel(deg) {
  if (typeof deg !== 'number' || Number.isNaN(deg)) return 'N/A';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

function compassLabelFull(deg) {
  const dirs = [
    'North',
    'Northeast',
    'East',
    'Southeast',
    'South',
    'Southwest',
    'West',
    'Northwest',
  ];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

function bearingDeg(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function destinationPoint(lat, lon, bearingDegrees, distanceMiles) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const brng = toRad(bearingDegrees);
  const angDist = distanceMiles / R;
  const lat1 = toRad(lat);
  const lon1 = toRad(lon);

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angDist) +
      Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng)
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1),
      Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
    );
  return [Number(toDeg(lat2).toFixed(5)), Number(toDeg(lon2).toFixed(5))];
}

function angularDiff(a, b) {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

function computeGuidance(city, fire, weather, threatLevel) {
  if (!fire) {
    return {
      fireToCityDeg: null,
      evacuationBearingDeg: null,
      evacuationLabel: null,
      evacuationTarget: null,
      downwindTowardCity: false,
      windPushDeg: null,
      windPushLabel: null,
      plumeCone: [],
      commsWindow: {
        minutesEstimate: null,
        status: 'stable',
        label: 'Normal Operations',
        detail: 'No active wildfire corridor threats within 150 miles.',
      },
    };
  }

  const fireToCity = bearingDeg(fire.lat, fire.lon, city.lat, city.lon);
  // Meteorological windDeg is where wind blows FROM; downwind push is +180 deg
  const windPushDeg =
    weather && typeof weather.windDeg === 'number'
      ? (weather.windDeg + 180) % 360
      : fireToCity;
  const windSpeed = weather?.windMph ?? 10;
  const downwindTowardCity = angularDiff(windPushDeg, fireToCity) <= 55;

  // Recommend evacuating away from fire, angled away from the downwind plume
  let evacDeg = fireToCity;
  if (downwindTowardCity) {
    const cross = ((windPushDeg - fireToCity + 540) % 360) - 180;
    evacDeg = (fireToCity + (cross >= 0 ? -35 : 35) + 360) % 360;
  }

  // Build downwind ember/smoke plume cone polygon (origin + 2 spread edges)
  const plumeLengthMiles = Math.max(
    4,
    Math.min(18, windSpeed * 0.28 + (fire.acres ? Math.sqrt(fire.acres) * 0.025 : 2))
  );
  const spreadHalfAngle = windSpeed >= 30 ? 22 : 28;
  const plumeCone = [
    [fire.lat, fire.lon],
    destinationPoint(fire.lat, fire.lon, (windPushDeg - spreadHalfAngle + 360) % 360, plumeLengthMiles),
    destinationPoint(fire.lat, fire.lon, windPushDeg, plumeLengthMiles * 1.12),
    destinationPoint(fire.lat, fire.lon, (windPushDeg + spreadHalfAngle) % 360, plumeLengthMiles),
  ];

  const evacDistance = Math.max(3, Math.min(8, fire.distanceMiles * 0.55));
  const evacuationTarget = destinationPoint(city.lat, city.lon, evacDeg, evacDistance);

  // Estimate comms degradation window (honest heuristic for pre-blackout prep)
  let commsWindow;
  if (threatLevel === 'critical') {
    const effectiveRateMph = Math.max(2, windSpeed * (downwindTowardCity ? 0.35 : 0.18));
    const estMinutes = Math.max(
      12,
      Math.min(90, Math.round((fire.distanceMiles / effectiveRateMph) * 60))
    );
    commsWindow = {
      minutesEstimate: estMinutes,
      status: 'imminent',
      label: `~${estMinutes} min comms window`,
      detail: downwindTowardCity
        ? `Wind pushing embers toward ${city.name}. Send check-ins and download offline brief before towers degrade.`
        : `Fire is within critical corridor range. Expect precautionary power shutoffs or tower congestion.`,
    };
  } else if (threatLevel === 'high') {
    commsWindow = {
      minutesEstimate: 120,
      status: 'degrading',
      label: 'Elevated outage risk',
      detail:
        'Backhaul relays near the fire corridor may face smoke attenuation or PSPS shutoffs.',
    };
  } else {
    commsWindow = {
      minutesEstimate: null,
      status: 'stable',
      label: 'Corridor stable',
      detail:
        'Regional towers are outside immediate thermal risk; keep offline contacts updated.',
    };
  }

  return {
    fireToCityDeg: Math.round(fireToCity),
    evacuationBearingDeg: Math.round(evacDeg),
    evacuationLabel: compassLabelFull(evacDeg),
    evacuationTarget,
    downwindTowardCity,
    windPushDeg: Math.round(windPushDeg),
    windPushLabel: windDirectionLabel(windPushDeg),
    plumeCone,
    commsWindow,
  };
}

function computeThreat(distanceMiles, weather, acres) {
  if (distanceMiles === null || distanceMiles === undefined) {
    return {
      level: 'clear',
      score: 12,
      label: 'CLEAR',
      summary: 'No active wildfires detected within 150 miles of this city.',
    };
  }

  let score = 0;
  if (distanceMiles <= 10) score += 55;
  else if (distanceMiles <= 25) score += 40;
  else if (distanceMiles <= 60) score += 25;
  else score += 12;

  if (acres >= 10000) score += 20;
  else if (acres >= 1000) score += 12;
  else if (acres > 0) score += 5;

  if (weather && typeof weather.windMph === 'number') {
    if (weather.windMph >= 30) score += 15;
    else if (weather.windMph >= 15) score += 8;
  }
  if (weather && typeof weather.humidity === 'number') {
    if (weather.humidity <= 20) score += 10;
    else if (weather.humidity <= 35) score += 5;
  }

  score = Math.min(100, Math.max(0, Math.round(score)));

  if (score >= 70) {
    return {
      level: 'critical',
      score,
      label: 'CRITICAL',
      summary:
        'Immediate wildfire proximity and severe fire-weather conditions threaten local communications infrastructure.',
    };
  }
  if (score >= 45) {
    return {
      level: 'high',
      score,
      label: 'ELEVATED',
      summary:
        'Active wildfire within regional corridor. Monitor power shutoffs and cellular backhaul resilience.',
    };
  }
  return {
    level: 'moderate',
    score,
    label: 'WATCH',
    summary:
      'Distant wildfire activity detected. Communications remain stable; maintain situational awareness.',
  };
}

function buildCommsSectors(fireLat, fireLon, cityLat, cityLon, threatLevel) {
  // Deterministic estimated relay sector points along the fire-to-city corridor
  const midLat = (fireLat + cityLat) / 2;
  const midLon = (fireLon + cityLon) / 2;
  const riskStatus =
    threatLevel === 'critical'
      ? 'At Risk'
      : threatLevel === 'high'
        ? 'Degraded'
        : 'Nominal';

  return [
    {
      id: 'sector-primary',
      name: 'Primary Fire-Corridor Relay',
      lat: Number((fireLat + 0.012).toFixed(5)),
      lon: Number((fireLon - 0.014).toFixed(5)),
      status: riskStatus,
      coverageRadiusMiles: 4.5,
    },
    {
      id: 'sector-bridge',
      name: 'Corridor Backhaul Link',
      lat: Number(midLat.toFixed(5)),
      lon: Number(midLon.toFixed(5)),
      status: threatLevel === 'critical' ? 'Degraded' : 'Nominal',
      coverageRadiusMiles: 6.0,
    },
    {
      id: 'sector-civic',
      name: 'Municipal Alert Node',
      lat: Number((cityLat - 0.009).toFixed(5)),
      lon: Number((cityLon + 0.011).toFixed(5)),
      status: 'Nominal',
      coverageRadiusMiles: 5.0,
    },
  ];
}

function formatScenarioResponse(scenario, notice = null) {
  const distanceMiles = Number(
    haversineMiles(
      scenario.city.lat,
      scenario.city.lon,
      scenario.fire.lat,
      scenario.fire.lon
    ).toFixed(1)
  );
  const threat = computeThreat(distanceMiles, scenario.weather, scenario.fire.acres);
  const riskRadiusMiles =
    threat.level === 'critical' ? 8 : threat.level === 'high' ? 5 : 3;

  const fireWithDist = {
    ...scenario.fire,
    distanceMiles,
  };
  const weatherWithDir = {
    ...scenario.weather,
    windDir: windDirectionLabel(scenario.weather.windDeg),
  };
  const guidance = computeGuidance(
    scenario.city,
    fireWithDist,
    weatherWithDir,
    threat.level
  );

  return {
    mode: 'demo',
    scenarioId: scenario.id,
    scenarioLabel: scenario.label,
    notice,
    city: scenario.city,
    weather: weatherWithDir,
    fire: fireWithDist,
    threat,
    guidance,
    comms: {
      corridorAddress: scenario.fire.corridorAddress,
      riskRadiusMiles,
      note: scenario.commsNote,
      sectors: buildCommsSectors(
        scenario.fire.lat,
        scenario.fire.lon,
        scenario.city.lat,
        scenario.city.lon,
        threat.level
      ),
    },
  };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNifcNearestFire(lat, lon, radiusMiles = 150) {
  const distanceMeters = Math.round(radiusMiles * 1609.34);
  const params = new URLSearchParams({
    where: "IncidentTypeCategory='WF'",
    geometry: `${lon},${lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: String(distanceMeters),
    units: 'esriSRUnit_Meter',
    outFields:
      'IncidentName,IncidentSize,PercentContained,POOCity,POOState,ModifiedOnDateTime_dt',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '50',
    f: 'json',
  });
  const url = `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 8000);
  if (!res.ok || !Array.isArray(res.data?.features)) {
    return { ok: false, fire: null };
  }

  let closest = null;
  for (const feat of res.data.features) {
    const fx = feat.geometry?.x;
    const fy = feat.geometry?.y;
    if (typeof fx !== 'number' || typeof fy !== 'number') continue;
    const dist = haversineMiles(lat, lon, fy, fx);
    if (dist <= radiusMiles && (!closest || dist < closest.distanceMiles)) {
      const attrs = feat.attributes || {};
      const stateClean = attrs.POOState ? attrs.POOState.replace(/^US-/, '') : '';
      const placeFallback = [attrs.POOCity, stateClean].filter(Boolean).join(', ');
      closest = {
        name: attrs.IncidentName ? `${attrs.IncidentName} Fire` : 'Active Wildfire',
        lat: fy,
        lon: fx,
        acres:
          typeof attrs.IncidentSize === 'number'
            ? Math.round(attrs.IncidentSize)
            : null,
        containment:
          typeof attrs.PercentContained === 'number'
            ? Math.round(attrs.PercentContained)
            : null,
        updatedAt: attrs.ModifiedOnDateTime_dt
          ? new Date(attrs.ModifiedOnDateTime_dt).toISOString()
          : null,
        distanceMiles: Number(dist.toFixed(1)),
        placeFallback,
        source: 'NIFC WFIGS',
      };
    }
  }
  return { ok: true, fire: closest };
}

async function fetchEonetNearestFire(lat, lon, radiusMiles = 150) {
  const url =
    'https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&limit=100';
  const res = await fetchJsonWithTimeout(url, 8000);
  if (!res.ok || !Array.isArray(res.data?.events)) {
    return { ok: false, fire: null };
  }

  let closest = null;
  for (const ev of res.data.events) {
    const geom = Array.isArray(ev.geometry) ? ev.geometry[0] : null;
    const coords = geom?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const [fx, fy] = coords;
    const dist = haversineMiles(lat, lon, fy, fx);
    if (dist <= radiusMiles && (!closest || dist < closest.distanceMiles)) {
      closest = {
        name: ev.title || 'Active Wildfire',
        lat: fy,
        lon: fx,
        acres:
          geom?.magnitudeUnit === 'acres' && typeof geom.magnitudeValue === 'number'
            ? Math.round(geom.magnitudeValue)
            : null,
        containment: null,
        updatedAt: geom?.date || null,
        distanceMiles: Number(dist.toFixed(1)),
        placeFallback: '',
        source: 'NASA EONET',
      };
    }
  }
  return { ok: true, fire: closest };
}

const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
]);

function normalizeCityQuery(raw) {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.+?),\s*([A-Za-z]{2})$/);
  if (match && US_STATE_CODES.has(match[2].toUpperCase())) {
    return `${match[1].trim()},${match[2].toUpperCase()},US`;
  }
  return trimmed;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const urlObj = new URL(req.url, 'http://localhost');
  const scenarioParam = (urlObj.searchParams.get('scenario') || '').trim().toLowerCase();
  const cityParam = (urlObj.searchParams.get('city') || '').trim();
  const latParam = urlObj.searchParams.get('lat');
  const lonParam = urlObj.searchParams.get('lon');
  const hasCoords =
    latParam !== null &&
    lonParam !== null &&
    !Number.isNaN(Number(latParam)) &&
    !Number.isNaN(Number(lonParam));

  if (scenarioParam && SCENARIOS[scenarioParam]) {
    return res.status(200).json(formatScenarioResponse(SCENARIOS[scenarioParam]));
  }

  if (!cityParam && !hasCoords) {
    return res.status(400).json({ error: 'Please provide a city name or coordinates.' });
  }

  const owmKey = process.env.OWM_API_KEY || process.env.VITE_OWM_API_KEY;
  const xweatherId =
    process.env.XWEATHER_CLIENT_ID || process.env.VITE_XWEATHER_CLIENT_ID;
  const xweatherSecret =
    process.env.XWEATHER_CLIENT_SECRET || process.env.VITE_XWEATHER_CLIENT_SECRET;
  const unwiredToken =
    process.env.UNWIREDLABS_TOKEN || process.env.VITE_UNWIREDLABS_TOKEN;

  if (!owmKey) {
    return res.status(200).json(
      formatScenarioResponse(
        SCENARIOS.paradise,
        'OpenWeatherMap API key is not configured on this deployment. Showing the 2018 Camp Fire historical scenario.'
      )
    );
  }

  try {
    // 1. Resolve city coordinates via direct lat/lon or OpenWeatherMap Geocoding (HTTPS)
    let city;
    if (hasCoords) {
      const lat = Number(latParam);
      const lon = Number(lonParam);
      const revGeoUrl = `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${encodeURIComponent(
        owmKey
      )}`;
      const revGeoRes = await fetchJsonWithTimeout(revGeoUrl).catch(() => ({
        ok: false,
        data: null,
      }));
      const place = Array.isArray(revGeoRes.data) ? revGeoRes.data[0] : null;
      city = {
        name: place?.name || 'Current Location',
        state: place?.state || '',
        country: place?.country || '',
        lat,
        lon,
      };
    } else {
      const normalizedQuery = normalizeCityQuery(cityParam);
      const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        normalizedQuery
      )}&limit=1&appid=${encodeURIComponent(owmKey)}`;
      const geoRes = await fetchJsonWithTimeout(geoUrl);

      if (!geoRes.ok) {
        return res.status(200).json(
          formatScenarioResponse(
            SCENARIOS.paradise,
            `OpenWeatherMap returned ${geoRes.status}. Falling back to historical scenario telemetry.`
          )
        );
      }

      if (!Array.isArray(geoRes.data) || geoRes.data.length === 0) {
        return res.status(404).json({
          error: `Could not locate "${cityParam}". Try adding a state code (e.g. "Davis, CA").`,
        });
      }

      const place = geoRes.data[0];
      city = {
        name: place.name,
        state: place.state || '',
        country: place.country || '',
        lat: place.lat,
        lon: place.lon,
      };
    }

    // 2. Fetch live weather + nearest active wildfire (Xweather -> NIFC WFIGS -> NASA EONET)
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&units=imperial&appid=${encodeURIComponent(
      owmKey
    )}`;

    const weatherPromise = fetchJsonWithTimeout(weatherUrl).catch(() => ({
      ok: false,
      data: null,
    }));

    const xweatherPromise =
      xweatherId && xweatherSecret
        ? fetchJsonWithTimeout(
            `https://data.api.xweather.com/fires/closest?p=${city.lat},${city.lon}&limit=1&radius=150mi&format=json&client_id=${encodeURIComponent(
              xweatherId
            )}&client_secret=${encodeURIComponent(xweatherSecret)}`
          ).catch(() => ({ ok: false, data: null }))
        : Promise.resolve({ ok: false, data: null });

    const [weatherRes, xweatherRes] = await Promise.all([
      weatherPromise,
      xweatherPromise,
    ]);

    const weather =
      weatherRes.ok && weatherRes.data && weatherRes.data.main
        ? {
            tempF: Math.round(weatherRes.data.main.temp),
            humidity: weatherRes.data.main.humidity,
            windMph: Math.round(weatherRes.data.wind?.speed ?? 0),
            windDeg: weatherRes.data.wind?.deg ?? null,
            windDir: windDirectionLabel(weatherRes.data.wind?.deg),
            condition:
              weatherRes.data.weather?.[0]?.description?.replace(/\b\w/g, (c) =>
                c.toUpperCase()
              ) || 'Clear',
          }
        : null;

    let rawFire = null;
    let fireSource = null;
    let notice = null;

    if (xweatherRes.ok && xweatherRes.data?.success !== false) {
      fireSource = 'Xweather';
      if (Array.isArray(xweatherRes.data?.response) && xweatherRes.data.response.length > 0) {
        const f = xweatherRes.data.response[0];
        const fireLat = f.loc?.lat;
        const fireLon = f.loc?.long;
        rawFire = {
          name: f.report?.name || 'Unnamed Active Wildfire',
          lat: fireLat,
          lon: fireLon,
          acres: f.report?.areaAC ?? null,
          containment: f.report?.perContained ?? null,
          updatedAt: f.report?.timestamp
            ? new Date(f.report.timestamp * 1000).toISOString()
            : null,
          distanceMiles: Number(
            haversineMiles(city.lat, city.lon, fireLat, fireLon).toFixed(1)
          ),
          placeFallback: f.place?.name
            ? `${f.place.name}${f.place.state ? `, ${f.place.state}` : ''}`
            : '',
          source: 'Xweather',
        };
      }
    } else {
      // Fallback to free, official NIFC WFIGS (US) then NASA EONET (Global)
      const nifc = await fetchNifcNearestFire(city.lat, city.lon, 150).catch(() => ({
        ok: false,
        fire: null,
      }));
      if (nifc.ok) {
        fireSource = 'NIFC WFIGS';
        rawFire = nifc.fire;
      } else {
        const eonet = await fetchEonetNearestFire(city.lat, city.lon, 150).catch(() => ({
          ok: false,
          fire: null,
        }));
        if (eonet.ok) {
          fireSource = 'NASA EONET';
          rawFire = eonet.fire;
        } else {
          notice =
            'Live wildfire feeds are temporarily unreachable. Showing live weather telemetry only.';
        }
      }
    }

    let fire = null;
    if (rawFire) {
      // 3. Reverse geocode the fire's corridor via Unwired Labs (if token set)
      let corridorAddress =
        rawFire.placeFallback ||
        `${rawFire.lat.toFixed(4)}, ${rawFire.lon.toFixed(4)}`;

      if (unwiredToken && rawFire.lat != null && rawFire.lon != null) {
        const revUrl = `https://us1.unwiredlabs.com/v2/reverse?token=${encodeURIComponent(
          unwiredToken
        )}&lat=${rawFire.lat}&lon=${rawFire.lon}`;
        const revRes = await fetchJsonWithTimeout(revUrl).catch(() => ({
          ok: false,
          data: null,
        }));
        if (revRes.ok && revRes.data?.address?.display_name) {
          corridorAddress = revRes.data.address.display_name;
        }
      }

      fire = {
        name: rawFire.name,
        lat: rawFire.lat,
        lon: rawFire.lon,
        acres: rawFire.acres,
        containment: rawFire.containment,
        updatedAt: rawFire.updatedAt,
        distanceMiles: rawFire.distanceMiles,
        corridorAddress,
        source: rawFire.source || fireSource,
      };
    }

    const threat = computeThreat(
      fire ? fire.distanceMiles : null,
      weather,
      fire?.acres ?? 0
    );

    const guidance = computeGuidance(city, fire, weather, threat.level);

    const comms = fire
      ? {
          corridorAddress: fire.corridorAddress,
          riskRadiusMiles:
            threat.level === 'critical' ? 8 : threat.level === 'high' ? 5 : 3,
          note:
            threat.level === 'critical'
              ? 'Active fire is dangerously close to regional cellular corridors. Prepare backup satellite/radio alerts and COW staging.'
              : threat.level === 'high'
                ? 'Regional relay sites near the fire perimeter may experience smoke attenuation or precautionary PSPS power shutoffs.'
                : 'No immediate threat to municipal cell infrastructure; continue monitoring wind shifts.',
          sectors: buildCommsSectors(
            fire.lat,
            fire.lon,
            city.lat,
            city.lon,
            threat.level
          ),
        }
      : {
          corridorAddress: `${city.name}${city.state ? `, ${city.state}` : ''}`,
          riskRadiusMiles: 0,
          note: 'All regional cellular corridors are operating normally with no active wildfire proximity.',
          sectors: [],
        };

    return res.status(200).json({
      mode: 'live',
      fireSource,
      notice,
      city,
      weather,
      fire,
      threat,
      guidance,
      comms,
    });
  } catch (err) {
    console.error('Lookup error:', err);
    return res.status(500).json({
      error: 'Unable to complete wildfire telemetry lookup right now. Please try again.',
    });
  }
};
