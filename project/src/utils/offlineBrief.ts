import type { LookupResult } from '../types/telemetry';
import { loadPlan, planBriefLines, smsLink } from './householdPlan';
import { getLang } from './i18n';

const CACHE_KEY = 'embergency:last-corridor-brief:v1';

export function buildSosMessage(data: LookupResult): string {
  const cityLabel = `${data.city.name}${data.city.state ? `, ${data.city.state}` : ''}`;
  const coords = `${data.city.lat.toFixed(4)}, ${data.city.lon.toFixed(4)}`;

  if (data.fire) {
    const egress = data.guidance.evacuationLabel
      ? ` Escape direction: Head ${data.guidance.evacuationLabel} (${data.guidance.evacuationBearingDeg}°).`
      : '';
    if (getLang() === 'es')
      return `EMBERGENCY (${data.threat.label}): Estoy cerca de ${cityLabel} (${coords}). Incendio más cercano: ${data.fire.name}, a ${data.fire.distanceMiles} mi.${data.guidance.evacuationLabel ? ` Salida: hacia ${data.guidance.evacuationLabel} (${data.guidance.evacuationBearingDeg}°).` : ''} Envío esto antes de que se caiga la señal.`;
    return `EMBERGENCY CHECK-IN (${data.threat.label}): I am near ${cityLabel} (${coords}). Nearest wildfire: ${data.fire.name}, ${data.fire.distanceMiles} mi away near ${data.comms.corridorAddress}.${egress} Sending now before local cell towers may go down.`;
  }

  if (getLang() === 'es')
    return `EMBERGENCY (${data.threat.label}): Estoy cerca de ${cityLabel} (${coords}). No hay incendios activos a menos de 150 mi.`;
  return `EMBERGENCY CHECK-IN (${data.threat.label}): I am near ${cityLabel} (${coords}). No active wildfires within 150 mi. Local corridor comms normal.`;
}

/** "I'm safe and heading to X" message with an ETA and a map link family can open. */
export function buildHeadingMessage(data: LookupResult): string | null {
  const g = data.guidance;
  if (!g.evacuationTarget) return null;
  const [lat, lon] = g.evacuationTarget;
  const where = g.evacuationDestination || `the ${g.evacuationLabel?.toLowerCase() ?? 'safe'} side`;
  const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const driveMin = g.evacuationRouteMinutes ?? null;
  const arriveAt = driveMin != null ? Date.now() + driveMin * 60_000 : null;
  const eta = arriveAt ? ` ETA ${clock(arriveAt)}` : '';
  // Check-in deadline: the drive plus slack for evacuation traffic (half the drive,
  // at least 45 min), rounded up to the next quarter hour.
  const slackMin = driveMin != null ? Math.max(45, driveMin * 0.5) : 60;
  const quarter = 15 * 60_000;
  const deadline = Math.ceil((Date.now() + ((driveMin ?? 0) + slackMin) * 60_000) / quarter) * quarter;
  const miles = g.evacuationRouteMiles ? ` (${g.evacuationRouteMiles} mi)` : '';
  const meet = loadPlan().meetingSpot.trim();
  const route = `https://www.google.com/maps/dir/?api=1&origin=${data.city.lat},${data.city.lon}&destination=${lat},${lon}&travelmode=driving`;
  if (getLang() === 'es') {
    return (
      `Estoy bien y salgo de ${data.city.name} ahora, rumbo a ${where}${miles}.${arriveAt ? ` Llego aprox. a las ${clock(arriveAt)}.` : ''} ` +
      `Ruta: ${route} ` +
      (meet ? `Luego nos vemos en ${meet}. ` : '') +
      `Si no sabes de mí antes de las ${clock(deadline)}, llámame y después llama al 911.`
    );
  }
  return (
    `I'm OK and leaving ${data.city.name} now, heading to ${where}${miles}.${eta}. ` +
    `Route: ${route} ` +
    (meet ? `Then meeting at ${meet}. ` : '') +
    `If you haven't heard from me by ${clock(deadline)}, call me, then call 911.`
  );
}

export function buildHeadingSmsHref(data: LookupResult): string | null {
  const text = buildHeadingMessage(data);
  return text ? smsLink(text) : null;
}

export function buildSmsHref(data: LookupResult): string {
  return smsLink(buildSosMessage(data));
}

export function buildOfflineEscapeText(data: LookupResult): string {
  const timestamp = new Date().toLocaleString();
  const cityLabel = `${data.city.name}${data.city.state ? `, ${data.city.state}` : ''}`;
  const lines = [
    '============================================================',
    'EMBERGENCY — OFFLINE WILDFIRE & COMMS ESCAPE BRIEF',
    `Generated: ${timestamp}`,
    '============================================================',
    '',
    `LOCATION:        ${cityLabel}`,
    `COORDINATES:     ${data.city.lat.toFixed(5)}, ${data.city.lon.toFixed(5)}`,
    `THREAT LEVEL:    ${data.threat.label} (${data.threat.score}/100)`,
    `COMMS WINDOW:    ${data.guidance.commsWindow.label}`,
    '',
    ...planBriefLines(loadPlan()),
  ];

  if (data.fire) {
    lines.push(
      '--- ACTIVE WILDFIRE ---',
      `Name:            ${data.fire.name}`,
      `Distance:        ${data.fire.distanceMiles} miles`,
      `Fire Coords:     ${data.fire.lat.toFixed(5)}, ${data.fire.lon.toFixed(5)}`,
      `Burn Area:       ${data.fire.acres !== null ? `${data.fire.acres.toLocaleString()} acres` : 'Unreported'}`,
      `Containment:     ${data.fire.containment !== null ? `${data.fire.containment}%` : 'Unreported'}`,
      `Affected Area:   ${data.comms.corridorAddress}`,
      `Escape Dir:      Head ${data.guidance.evacuationLabel || 'Away from fire'} (${data.guidance.evacuationBearingDeg ?? 'N/A'}°)`,
      ''
    );
  }

  if (data.weather) {
    lines.push(
      '--- FIRE WEATHER ---',
      `Conditions:      ${data.weather.condition}`,
      `Temperature:     ${data.weather.tempF}°F`,
      `Wind:            ${data.weather.windMph} mph from ${data.weather.windDir}`,
      `Humidity:        ${data.weather.humidity}%`,
      ''
    );
  }

  if (data.airQuality) {
    lines.push(
      '--- SMOKE & AIR QUALITY ---',
      `EPA AQI:         ${data.airQuality.epaAqi} (${data.airQuality.category})`,
      `PM2.5:           ${data.airQuality.pm25} ug/m3`,
      `Health Advice:   ${data.airQuality.advice}`,
      ''
    );
  }

  if (data.safeHavens && data.safeHavens.length > 0) {
    const h = data.safeHavens[0];
    lines.push(
      '--- NEAREST SAFE HOSPITAL ---',
      `Facility:        ${h.name}`,
      `Address:         ${h.address}`,
      `Distance:        ${h.distanceFromCityMiles} miles (${h.awayFromFire ? 'away from fire' : 'nearest acute care'})`,
      `Phone:           ${h.phone || 'Dial 911'}`,
      ''
    );
  }

  lines.push(
    '--- IF CELL TOWERS FAIL ---',
    '1. Switch to SMS (text uses far less bandwidth than voice calls).',
    '2. Enable Airplane Mode briefly, then reconnect to force roaming to surviving towers.',
    '3. Use iPhone/Android Satellite SOS in clear sky if cellular shows "SOS / No Service".',
    '4. Tune NOAA Weather Radio: 162.400 / 162.425 / 162.450 / 162.475 / 162.550 MHz.',
    '5. Emergency Dial: 911 | Non-emergency info: 211 (California).',
    '============================================================'
  );

  return lines.join('\n');
}

export function downloadOfflineBrief(data: LookupResult) {
  const text = buildOfflineEscapeText(data);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = data.city.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const a = document.createElement('a');
  a.href = url;
  a.download = `embergency-escape-brief-${slug}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function cacheCorridorBrief(data: LookupResult): string {
  const savedAt = new Date().toISOString();
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt, data }));
  } catch {
    // ignore storage quota errors
  }
  return savedAt;
}

export function loadCachedCorridorBrief(): { savedAt: string; data: LookupResult } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { savedAt: string; data: LookupResult };
  } catch {
    return null;
  }
}
