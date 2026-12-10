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
    airQuality: {
      epaAqi: 412,
      category: 'Hazardous',
      pm25: 365.4,
      pm10: 448.0,
      co: 2840,
      advice:
        'Hazardous wildfire smoke. Seal windows, run HEPA filtration, and wear a fitted N95/P100 respirator if evacuating.',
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
    airQuality: {
      epaAqi: 248,
      category: 'Very Unhealthy',
      pm25: 198.2,
      pm10: 274.5,
      co: 1620,
      advice:
        'Very unhealthy smoke levels. Avoid outdoor exertion; use N95 masks and recirculate cabin air while evacuating.',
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
    airQuality: {
      epaAqi: 318,
      category: 'Hazardous',
      pm25: 268.0,
      pm10: 350.0,
      co: 2210,
      advice:
        'Hazardous urban-interface smoke. Evacuate immediately if ordered; protect airways with an N95/P100 mask.',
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
    airQuality: {
      epaAqi: 168,
      category: 'Unhealthy',
      pm25: 88.5,
      pm10: 132.0,
      co: 890,
      advice:
        'Unhealthy smoke plume. Keep doors and windows closed; sensitive groups should remain indoors with filtered air.',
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

function computeCommsStatus(city, fire, sectors, threatLevel) {
  if (!fire) {
    return {
      minutesEstimate: null,
      status: 'stable',
      label: 'Cell Signal: Normal',
      detail:
        sectors.length > 0
          ? `All ${sectors.length} nearby FCC-registered cell towers are outside wildfire danger.`
          : `No active wildfires within 150 miles of ${city.name}.`,
    };
  }

  const atRisk = sectors.filter((s) => s.status === 'At Risk').length;
  const degraded = sectors.filter((s) => s.status === 'Degraded').length;
  const total = sectors.length;

  if (atRisk > 0 || threatLevel === 'critical') {
    return {
      minutesEstimate: null,
      status: 'imminent',
      label:
        atRisk > 0
          ? `${atRisk} of ${total} cell towers in fire zone`
          : 'High Cell Outage Risk',
      detail:
        atRisk > 0
          ? `${atRisk} nearby FCC cell ${atRisk === 1 ? 'tower is' : 'towers are'} within 6 miles of the fire. Send texts now before towers lose power or overload.`
          : `Fire is ${fire.distanceMiles} miles away under severe wind. Expect precautionary power shutoffs or heavy network congestion.`,
    };
  }

  if (degraded > 0 || threatLevel === 'high') {
    return {
      minutesEstimate: null,
      status: 'degrading',
      label:
        degraded > 0
          ? `${degraded} of ${total} towers in caution zone`
          : 'Moderate Outage Risk',
      detail:
        'Nearby towers within 14 miles may face smoke interference or precautionary power shutoffs (PSPS).',
    };
  }

  return {
    minutesEstimate: null,
    status: 'stable',
    label: 'Cell Signal: Normal',
    detail:
      total > 0
        ? `All ${total} nearby FCC cell towers are outside immediate fire range.`
        : 'Regional cell towers are outside immediate fire range.',
  };
}

function computeGuidance(city, fire, weather, threatLevel, sectors = []) {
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
      commsWindow: computeCommsStatus(city, null, sectors, threatLevel),
    };
  }

  // Meteorological windDeg is where wind blows FROM; downwind push is +180 deg
  const windPushDeg =
    weather && typeof weather.windDeg === 'number'
      ? (weather.windDeg + 180) % 360
      : null;
  const windSpeed = weather?.windMph ?? 10;

  // If the searched point is essentially at the fire epicenter (<0.5 mi),
  // escape strictly UPWIND (opposite wind push) so it never points into the plume.
  const atEpicenter = fire.distanceMiles < 0.5;
  const fireToCity = atEpicenter
    ? windPushDeg !== null
      ? (windPushDeg + 180) % 360
      : 270
    : bearingDeg(fire.lat, fire.lon, city.lat, city.lon);

  const effectiveWindPush = windPushDeg !== null ? windPushDeg : fireToCity;
  const downwindTowardCity =
    !atEpicenter && angularDiff(effectiveWindPush, fireToCity) <= 55;

  // Recommend evacuating strictly away from fire, angled away from downwind plume
  // while guaranteed to stay >= 90° away from the fire direction.
  let evacDeg = fireToCity;
  if (downwindTowardCity) {
    const cross = ((effectiveWindPush - fireToCity + 540) % 360) - 180;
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
    destinationPoint(fire.lat, fire.lon, (effectiveWindPush - spreadHalfAngle + 360) % 360, plumeLengthMiles),
    destinationPoint(fire.lat, fire.lon, effectiveWindPush, plumeLengthMiles * 1.12),
    destinationPoint(fire.lat, fire.lon, (effectiveWindPush + spreadHalfAngle) % 360, plumeLengthMiles),
  ];

  const evacDistance = Math.max(4, Math.min(9, fire.distanceMiles * 0.55 || 5));
  const evacuationTarget = destinationPoint(city.lat, city.lon, evacDeg, evacDistance);

  const commsWindow = computeCommsStatus(city, fire, sectors, threatLevel);

  return {
    fireToCityDeg: Math.round(fireToCity),
    evacuationBearingDeg: Math.round(evacDeg),
    evacuationLabel: compassLabelFull(evacDeg),
    evacuationTarget,
    downwindTowardCity,
    windPushDeg: Math.round(effectiveWindPush),
    windPushLabel: windDirectionLabel(effectiveWindPush),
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

function pm25ToEpaAqi(pm25) {
  const c = Math.max(0, Math.floor(pm25 * 10) / 10);
  const bp = [
    [0.0, 9.0, 0, 50, 'Good'],
    [9.1, 35.4, 51, 100, 'Moderate'],
    [35.5, 55.4, 101, 150, 'Unhealthy for Sensitive Groups'],
    [55.5, 125.4, 151, 200, 'Unhealthy'],
    [125.5, 225.4, 201, 300, 'Very Unhealthy'],
    [225.5, 500.4, 301, 500, 'Hazardous'],
  ];
  for (const [cLow, cHigh, iLow, iHigh, category] of bp) {
    if (c <= cHigh) {
      const aqi = Math.round(((iHigh - iLow) / (cHigh - cLow)) * (c - cLow) + iLow);
      return { epaAqi: aqi, category };
    }
  }
  return { epaAqi: 500, category: 'Hazardous' };
}

function airQualityAdvice(category) {
  switch (category) {
    case 'Good':
      return 'Air quality is clean with minimal smoke particulates. Safe for normal outdoor prep.';
    case 'Moderate':
      return 'Light haze or particulates detected. Sensitive individuals should monitor smoke shifts.';
    case 'Unhealthy for Sensitive Groups':
      return 'Smoke impacting air quality. People with asthma, children, and older adults should limit outdoor time.';
    case 'Unhealthy':
      return 'Unhealthy smoke levels. Close windows, run indoor HEPA filtration, and wear an N95 mask outdoors.';
    case 'Very Unhealthy':
      return 'Heavy wildfire smoke. Avoid outdoor exertion; use fitted N95/P100 masks and recirculate vehicle cabin air.';
    default:
      return 'Hazardous wildfire smoke. Stay indoors in a clean-air room or wear an N95/P100 respirator if evacuating.';
  }
}

async function fetchNwsAlerts(lat, lon) {
  const url = `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Embergency/1.0 (wildfire-comms-app)',
        Accept: 'application/geo+json',
      },
    });
    if (!response.ok) return [];
    const data = await response.json().catch(() => null);
    if (!Array.isArray(data?.features)) return [];

    return data.features.slice(0, 5).map((f) => {
      const p = f.properties || {};
      return {
        id: f.id || p.id || `${p.event}-${p.sent}`,
        event: p.event || 'Weather Alert',
        severity: p.severity || 'Moderate',
        urgency: p.urgency || 'Expected',
        headline: p.headline || p.event || 'Official NWS Alert',
        instruction: p.instruction || p.description?.slice(0, 260) || null,
        expires: p.expires || null,
        sender: p.senderName || 'National Weather Service',
        isHistorical: false,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNifcPerimeterRings(fireLat, fireLon) {
  const params = new URLSearchParams({
    where: '1=1',
    geometry: `${fireLon},${fireLat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '12000',
    units: 'esriSRUnit_Meter',
    outFields: 'poly_IncidentName,poly_GISAcres',
    returnGeometry: 'true',
    outSR: '4326',
    geometryPrecision: '4',
    maxAllowableOffset: '0.0012',
    resultRecordCount: '3',
    f: 'json',
  });
  const url = `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 6000);
  if (!res.ok || !Array.isArray(res.data?.features) || res.data.features.length === 0) {
    return [];
  }

  const rings = [];
  const feat = res.data.features[0];
  const rawRings = feat.geometry?.rings;
  if (Array.isArray(rawRings)) {
    // Keep up to 3 largest rings so payload stays fast
    const sorted = [...rawRings].sort((a, b) => b.length - a.length).slice(0, 3);
    for (const ring of sorted) {
      if (ring.length >= 4) {
        rings.push(ring.map(([lon, lat]) => [Number(lat.toFixed(4)), Number(lon.toFixed(4))]));
      }
    }
  }
  return rings;
}

async function fetchSafeHavens(city, fire) {
  const params = new URLSearchParams({
    where: "STATUS='OPEN' AND TYPE='GENERAL ACUTE CARE'",
    geometry: `${city.lon},${city.lat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: '48000',
    units: 'esriSRUnit_Meter',
    outFields: 'OBJECTID_1,NAME,ADDRESS,CITY,STATE,TELEPHONE,BEDS,TRAUMA,HELIPAD',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '20',
    f: 'json',
  });
  const url = `https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/Hospitals_hifld/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 6000);
  if (!res.ok || !Array.isArray(res.data?.features)) {
    return [];
  }

  const cityToFire = fire
    ? haversineMiles(city.lat, city.lon, fire.lat, fire.lon)
    : null;

  const havens = [];
  for (const feat of res.data.features) {
    const lon = feat.geometry?.x;
    const lat = feat.geometry?.y;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    const a = feat.attributes || {};
    const distFromCity = Number(haversineMiles(city.lat, city.lon, lat, lon).toFixed(1));
    const distFromFire = fire
      ? Number(haversineMiles(lat, lon, fire.lat, fire.lon).toFixed(1))
      : null;

    // Safer direction = hospital is farther from the fire than the user's city is
    const awayFromFire =
      distFromFire !== null && cityToFire !== null
        ? distFromFire > cityToFire + 1.5
        : true;

    const cleanName = (a.NAME || 'Medical Center')
      .replace(/(\S)-\s+/g, '$1 - ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const cleanCity = (a.CITY || '')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const cleanAddr = (a.ADDRESS || '')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const phone =
      a.TELEPHONE && a.TELEPHONE !== 'NOT AVAILABLE' ? a.TELEPHONE : null;
    const trauma =
      a.TRAUMA && a.TRAUMA !== 'NOT AVAILABLE' ? a.TRAUMA : null;

    havens.push({
      id: `hosp-${a.OBJECTID_1 || `${lat.toFixed(4)},${lon.toFixed(4)}`}`,
      name: cleanName,
      kind: 'Hospital',
      address: [cleanAddr, cleanCity, a.STATE].filter(Boolean).join(', '),
      phone,
      beds: typeof a.BEDS === 'number' && a.BEDS > 0 ? a.BEDS : null,
      trauma,
      helipad: a.HELIPAD === 'Y',
      lat: Number(lat.toFixed(5)),
      lon: Number(lon.toFixed(5)),
      distanceFromCityMiles: distFromCity,
      distanceFromFireMiles: distFromFire,
      awayFromFire,
      source: 'HIFLD',
    });
  }

  // Prioritize hospitals away from the fire, then closest to the city
  havens.sort((a, b) => {
    if (a.awayFromFire !== b.awayFromFire) return a.awayFromFire ? -1 : 1;
    return a.distanceFromCityMiles - b.distanceFromCityMiles;
  });

  return havens.slice(0, 5);
}

async function fetchPowerLines(centerLat, centerLon, radiusMeters = 22000) {
  const params = new URLSearchParams({
    where: "STATUS='IN SERVICE'",
    geometry: `${centerLon},${centerLat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: String(radiusMeters),
    units: 'esriSRUnit_Meter',
    outFields: 'OBJECTID_1,OWNER,VOLTAGE,VOLT_CLASS,SUB_1,SUB_2',
    returnGeometry: 'true',
    outSR: '4326',
    geometryPrecision: '4',
    maxAllowableOffset: '0.0012',
    resultRecordCount: '18',
    f: 'json',
  });
  const url = `https://services2.arcgis.com/LYMgRMwHfrWWEg3s/arcgis/rest/services/HIFLD_US_Electric_Power_Transmission_Lines/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 6000);
  if (!res.ok || !Array.isArray(res.data?.features)) {
    return [];
  }

  const lines = [];
  for (const feat of res.data.features) {
    const rawPaths = feat.geometry?.paths;
    if (!Array.isArray(rawPaths) || rawPaths.length === 0) continue;
    const a = feat.attributes || {};
    const paths = rawPaths
      .filter((p) => Array.isArray(p) && p.length >= 2)
      .map((p) => p.map(([lon, lat]) => [Number(lat.toFixed(4)), Number(lon.toFixed(4))]));
    if (paths.length === 0) continue;

    const cleanTitle = (str) =>
      str && str !== 'NOT AVAILABLE' && str !== 'UNKNOWN'
        ? str
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase())
        : null;

    lines.push({
      id: `pwr-${a.OBJECTID_1 || lines.length}`,
      owner: cleanTitle(a.OWNER) || 'Electric Transmission Utility',
      voltageKv: typeof a.VOLTAGE === 'number' && a.VOLTAGE > 0 ? Math.round(a.VOLTAGE) : null,
      sub1: cleanTitle(a.SUB_1),
      sub2: cleanTitle(a.SUB_2),
      paths,
    });
  }

  return lines;
}

async function fetchFccCellTowers(centerLat, centerLon, fire, radiusMeters = 26000) {
  const params = new URLSearchParams({
    where: '1=1',
    geometry: `${centerLon},${centerLat}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    distance: String(radiusMeters),
    units: 'esriSRUnit_Meter',
    outFields:
      'OBJECTID,Licensee,Callsign,LocAdd,LocCity,LocCounty,LocState,StrucType,AllStruc',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '40',
    f: 'json',
  });
  const url = `https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/Cellular_Towers_in_the_United_States_view/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 6500);
  if (!res.ok || !Array.isArray(res.data?.features)) {
    return [];
  }

  const seen = new Set();
  const towers = [];

  for (const feat of res.data.features) {
    const lon = feat.geometry?.x;
    const lat = feat.geometry?.y;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;

    const a = feat.attributes || {};
    const dedupeKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const distToFire = fire
      ? Number(haversineMiles(lat, lon, fire.lat, fire.lon).toFixed(1))
      : null;

    let status = 'Nominal';
    if (distToFire !== null) {
      if (distToFire <= 6) status = 'At Risk';
      else if (distToFire <= 14) status = 'Degraded';
    }

    const rawLicensee = (a.Licensee || 'Cellular License Holder').trim();
    const cleanCity = a.LocCity
      ? a.LocCity.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
      : '';
    const addressParts = [a.LocAdd, cleanCity, a.LocState].filter(Boolean);

    towers.push({
      id: `fcc-${a.OBJECTID || dedupeKey}`,
      name: rawLicensee,
      callsign: a.Callsign || null,
      address: addressParts.join(', ') || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      structureType: a.StrucType || 'TOWER',
      heightMeters: typeof a.AllStruc === 'number' && a.AllStruc > 0 ? Math.round(a.AllStruc) : null,
      lat: Number(lat.toFixed(5)),
      lon: Number(lon.toFixed(5)),
      distanceToFireMiles: distToFire,
      status,
      coverageRadiusMiles: 5.0,
      source: 'FCC ULS',
    });
  }

  towers.sort((a, b) => {
    const da = a.distanceToFireMiles ?? haversineMiles(a.lat, a.lon, centerLat, centerLon);
    const db = b.distanceToFireMiles ?? haversineMiles(b.lat, b.lon, centerLat, centerLon);
    return da - db;
  });

  return towers.slice(0, 12);
}

async function formatScenarioResponse(scenario, notice = null) {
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
  // Pull real physical FCC cell towers, real open acute-care hospitals, and real HIFLD transmission lines
  const midLat = (scenario.city.lat + scenario.fire.lat) / 2;
  const midLon = (scenario.city.lon + scenario.fire.lon) / 2;
  const [realTowers, safeHavens, powerLines] = await Promise.all([
    fetchFccCellTowers(midLat, midLon, fireWithDist, 28000).catch(() => []),
    fetchSafeHavens(scenario.city, fireWithDist).catch(() => []),
    fetchPowerLines(midLat, midLon, 24000).catch(() => []),
  ]);
  const sectors =
    realTowers.length > 0
      ? realTowers
      : buildCommsSectors(
          scenario.fire.lat,
          scenario.fire.lon,
          scenario.city.lat,
          scenario.city.lon,
          threat.level
        );

  const guidance = computeGuidance(
    scenario.city,
    fireWithDist,
    weatherWithDir,
    threat.level,
    sectors
  );

  const historicalAlert = {
    id: `hist-${scenario.id}`,
    event:
      threat.level === 'critical'
        ? 'Red Flag Warning & Evacuation Advisory'
        : 'Fire Weather Watch',
    severity: threat.level === 'critical' ? 'Extreme' : 'Severe',
    urgency: 'Immediate',
    headline: `${scenario.label}: High-wind wildfire threat along ${scenario.city.name} corridor.`,
    instruction:
      'Simulated historical event alert. In a real wildfire, follow official NWS, CAL FIRE, and local sheriff evacuation orders immediately.',
    expires: null,
    sender: 'Historical Scenario Advisory',
    isHistorical: true,
  };

  return {
    mode: 'demo',
    scenarioId: scenario.id,
    scenarioLabel: scenario.label,
    notice,
    city: scenario.city,
    weather: weatherWithDir,
    airQuality: scenario.airQuality,
    alerts: [historicalAlert],
    safeHavens,
    powerLines,
    fire: {
      ...fireWithDist,
      perimeterRings: [],
    },
    threat,
    guidance,
    comms: {
      corridorAddress: scenario.fire.corridorAddress,
      riskRadiusMiles,
      note: scenario.commsNote,
      towerSource: realTowers.length > 0 ? 'FCC ULS' : 'Estimated',
      sectors,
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

const US_STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia',
};

function parseCityQuery(raw) {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.+?),\s*([A-Za-z]{2})$/);
  if (match) {
    const code = match[2].toUpperCase();
    if (US_STATE_NAMES[code]) {
      return {
        query: `${match[1].trim()},${code},US`,
        expectedState: US_STATE_NAMES[code],
      };
    }
  }
  return { query: trimmed, expectedState: null };
}

async function fetchLiveHotspots(limit = 4) {
  const params = new URLSearchParams({
    where: "IncidentTypeCategory='WF' AND POOCity IS NOT NULL AND POOState IS NOT NULL",
    outFields: 'IncidentName,IncidentSize,POOCity,POOState,ModifiedOnDateTime_dt',
    orderByFields: 'IncidentSize DESC,ModifiedOnDateTime_dt DESC',
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '25',
    f: 'json',
  });
  const url = `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query?${params.toString()}`;
  const res = await fetchJsonWithTimeout(url, 6500);
  if (!res.ok || !Array.isArray(res.data?.features)) {
    return [];
  }

  const seenCities = new Set();
  const hotspots = [];

  for (const feat of res.data.features) {
    const lon = feat.geometry?.x;
    const lat = feat.geometry?.y;
    const a = feat.attributes || {};
    if (typeof lat !== 'number' || typeof lon !== 'number' || !a.POOCity) continue;

    const cleanCity = a.POOCity.trim().replace(/\b\w+/g, (w) =>
      w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    );
    const state = (a.POOState || '').replace(/^US-/, '').trim();
    const key = `${cleanCity.toLowerCase()}-${state.toLowerCase()}`;
    if (seenCities.has(key)) continue;
    seenCities.add(key);

    const rawName = (a.IncidentName || 'Active Fire')
      .replace(/^\d+\s+/, '')
      .trim();
    const cleanName = rawName.replace(/\b\w+/g, (w) =>
      w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
    );

    hotspots.push({
      id: `live-${key}`,
      label: state ? `${cleanCity}, ${state}` : cleanCity,
      fireName: cleanName,
      acres: typeof a.IncidentSize === 'number' ? Math.round(a.IncidentSize) : null,
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
    });

    if (hotspots.length >= limit) break;
  }

  return hotspots;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const urlObj = new URL(req.url, 'http://localhost');
  if (urlObj.searchParams.get('hotspots') === '1') {
    const hotspots = await fetchLiveHotspots(4).catch(() => []);
    return res.status(200).json({ hotspots });
  }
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
    return res.status(200).json(await formatScenarioResponse(SCENARIOS[scenarioParam]));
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
      await formatScenarioResponse(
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
      const { query: normalizedQuery, expectedState } = parseCityQuery(cityParam);
      const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        normalizedQuery
      )}&limit=5&appid=${encodeURIComponent(owmKey)}`;
      const geoRes = await fetchJsonWithTimeout(geoUrl);

      if (!geoRes.ok) {
        return res.status(200).json(
          await formatScenarioResponse(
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

      const place =
        (expectedState &&
          geoRes.data.find(
            (p) =>
              p.state &&
              p.state.toLowerCase() === expectedState.toLowerCase()
          )) ||
        geoRes.data[0];
      city = {
        name: place.name,
        state: place.state || '',
        country: place.country || '',
        lat: place.lat,
        lon: place.lon,
      };
    }

    // 2. Fetch live weather + air quality + nearest active wildfire in parallel
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&units=imperial&appid=${encodeURIComponent(
      owmKey
    )}`;
    const airUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${city.lat}&lon=${city.lon}&appid=${encodeURIComponent(
      owmKey
    )}`;

    const weatherPromise = fetchJsonWithTimeout(weatherUrl).catch(() => ({
      ok: false,
      data: null,
    }));
    const airPromise = fetchJsonWithTimeout(airUrl).catch(() => ({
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

    const [weatherRes, airRes, xweatherRes] = await Promise.all([
      weatherPromise,
      airPromise,
      xweatherPromise,
    ]);

    const airComp = airRes.ok ? airRes.data?.list?.[0]?.components : null;
    const airQuality =
      airComp && typeof airComp.pm2_5 === 'number'
        ? (() => {
            const { epaAqi, category } = pm25ToEpaAqi(airComp.pm2_5);
            return {
              epaAqi,
              category,
              pm25: Number(airComp.pm2_5.toFixed(1)),
              pm10:
                typeof airComp.pm10 === 'number'
                  ? Number(airComp.pm10.toFixed(1))
                  : null,
              co: typeof airComp.co === 'number' ? Math.round(airComp.co) : null,
              advice: airQualityAdvice(category),
            };
          })()
        : null;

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

    // 4. Fetch real FCC cell towers, real NWS active alerts, real HIFLD hospitals, and real NIFC fire perimeter in parallel
    const towerCenterLat = fire ? (fire.lat + city.lat) / 2 : city.lat;
    const towerCenterLon = fire ? (fire.lon + city.lon) / 2 : city.lon;
    const towerRadius = fire ? 28000 : 18000;

    const [realTowers, alerts, safeHavens, perimeterRings, powerLines] = await Promise.all([
      fetchFccCellTowers(towerCenterLat, towerCenterLon, fire, towerRadius).catch(
        () => []
      ),
      fetchNwsAlerts(city.lat, city.lon).catch(() => []),
      fetchSafeHavens(city, fire).catch(() => []),
      fire
        ? fetchNifcPerimeterRings(fire.lat, fire.lon).catch(() => [])
        : Promise.resolve([]),
      fetchPowerLines(towerCenterLat, towerCenterLon, 22000).catch(() => []),
    ]);

    if (fire) {
      fire.perimeterRings = perimeterRings;
    }

    const sectors =
      realTowers.length > 0
        ? realTowers
        : fire
          ? buildCommsSectors(fire.lat, fire.lon, city.lat, city.lon, threat.level)
          : [];

    const guidance = computeGuidance(city, fire, weather, threat.level, sectors);

    const atRiskCount = sectors.filter((s) => s.status === 'At Risk').length;
    const degradedCount = sectors.filter((s) => s.status === 'Degraded').length;

    const comms = fire
      ? {
          corridorAddress: fire.corridorAddress,
          riskRadiusMiles:
            threat.level === 'critical' ? 8 : threat.level === 'high' ? 5 : 3,
          towerSource: realTowers.length > 0 ? 'FCC ULS' : 'Estimated',
          note:
            atRiskCount > 0
              ? `${atRiskCount} registered cell ${atRiskCount === 1 ? 'tower is' : 'towers are'} within 6 miles of the fire perimeter. Send SMS check-ins now before coverage drops.`
              : degradedCount > 0
                ? `${degradedCount} registered cell ${degradedCount === 1 ? 'tower is' : 'towers are'} within the 14-mile smoke & power-shutoff corridor.`
                : 'Nearby registered cell towers are outside immediate thermal range; continue monitoring wind shifts.',
          sectors,
        }
      : {
          corridorAddress: `${city.name}${city.state ? `, ${city.state}` : ''}`,
          riskRadiusMiles: 0,
          towerSource: realTowers.length > 0 ? 'FCC ULS' : 'None',
          note:
            realTowers.length > 0
              ? `${realTowers.length} registered FCC cell towers operating normally near ${city.name}.`
              : 'All regional cellular corridors are operating normally with no active wildfire proximity.',
          sectors,
        };

    return res.status(200).json({
      mode: 'live',
      fireSource,
      notice,
      city,
      weather,
      airQuality,
      alerts,
      safeHavens,
      powerLines,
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
