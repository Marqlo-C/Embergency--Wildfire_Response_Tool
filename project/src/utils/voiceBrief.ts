import type { LookupResult } from '../types/telemetry';

export function buildSpokenBrief(data: LookupResult): string {
  const city = `${data.city.name}${data.city.state ? `, ${data.city.state}` : ''}`;

  if (!data.fire) {
    const aqiPart = data.airQuality
      ? ` Air quality is ${data.airQuality.category}, A Q I ${data.airQuality.epaAqi}.`
      : '';
    return `All clear for ${city}. No active wildfires detected within 150 miles. Nearby cell towers are operating normally.${aqiPart}`;
  }

  const parts: string[] = [];
  if (data.mode === 'demo') {
    parts.push(`Historical replay for ${city}.`);
  } else {
    parts.push(`${data.threat.label} wildfire alert for ${city}.`);
  }

  parts.push(
    `${data.fire.name} is ${data.fire.distanceMiles} miles away. ${data.guidance.commsWindow.label}.`
  );

  if (data.weather && data.guidance.windPushLabel) {
    parts.push(
      data.guidance.downwindTowardCity
        ? `Wind is pushing smoke and embers toward town at ${data.weather.windMph} miles per hour.`
        : `Wind is ${data.weather.windMph} miles per hour, pushing ${data.guidance.windPushLabel}.`
    );
  }

  if (data.guidance.evacuationLabel) {
    parts.push(`Safe exit direction is ${data.guidance.evacuationLabel}.`);
  }

  const hosp = data.safeHavens?.[0];
  if (hosp) {
    parts.push(
      `Nearest open hospital is ${hosp.name}, ${hosp.distanceFromCityMiles} miles away.`
    );
  }

  if (data.airQuality && data.airQuality.epaAqi > 100) {
    parts.push(
      `Air quality is ${data.airQuality.category} at ${data.airQuality.epaAqi}. Wear an N 95 mask outdoors.`
    );
  }

  return parts.join(' ');
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakBrief(data: LookupResult, onEnd: () => void): boolean {
  if (!isSpeechSupported()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(buildSpokenBrief(data));
  utterance.rate = 1.02;
  utterance.pitch = 1.0;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}
