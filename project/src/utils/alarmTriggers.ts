import type { LookupResult } from '../types/telemetry';
import { getLang } from './i18n';

// Alarm text in the user's language.
const say = (en: string, es: string) => (getLang() === 'es' ? es : en);

/**
 * Auto-Watch trigger rules.
 *
 * Two tiers so the siren stays meaningful:
 *  - "siren": leave-now situations. Plays the alarm and sends an OS notification.
 *  - "notify": get-ready situations. OS notification + banner, no siren.
 *
 * `rank` lets the app avoid re-sounding a siren the user already silenced,
 * unless the situation gets worse (a higher rank).
 */
export type TriggerLevel = 'siren' | 'notify';

export interface AlarmTrigger {
  level: TriggerLevel;
  rank: number;
  reason: string;
}

// NWS events that mean "act now" vs "be ready". Anything else (heat, wind,
// marine, flood) is ignored by Auto-Watch.
const SIREN_EVENTS = ['evacuation immediate', 'fire warning', 'civil emergency', 'shelter in place'];
const NOTIFY_EVENTS = ['red flag warning', 'fire weather watch', 'evacuation warning', 'extreme fire'];

// Distance thresholds in miles.
export const ALARM_THRESHOLDS = {
  sirenAnyWind: 3, // this close, wind direction doesn't matter
  sirenDownwind: 8, // closer than this AND wind pushing fire toward you
  sirenCritical: 15, // critical threat level within this range
  notify: 10, // heads-up range
} as const;

const matches = (event: string, list: string[]) => list.some((e) => event.toLowerCase().includes(e));

export function evaluateAutoTriggers(result: LookupResult): AlarmTrigger | null {
  if (result.mode !== 'live') return null;

  const alerts = (result.alerts || []).filter((a) => !a.isHistorical);
  const sirenAlert = alerts.find((a) => matches(a.event, SIREN_EVENTS));
  if (sirenAlert) {
    return { level: 'siren', rank: 5, reason: say(`Official NWS alert: ${sirenAlert.event}. Leave now.`, `Alerta oficial del NWS: ${sirenAlert.event}. Sal ahora.`) };
  }

  const fire = result.fire;
  const miles = fire?.distanceMiles ?? Infinity;
  const downwind = result.guidance.downwindTowardCity;

  if (fire && miles <= ALARM_THRESHOLDS.sirenAnyWind) {
    return { level: 'siren', rank: 4, reason: say(`${fire.name} is ${miles} mi away. Leave now.`, `${fire.name} está a ${miles} mi. Sal ahora.`) };
  }
  if (fire && downwind && miles <= ALARM_THRESHOLDS.sirenDownwind) {
    return {
      level: 'siren',
      rank: 4,
      reason: say(
        `${fire.name} is ${miles} mi away and the wind is pushing it toward you. Leave now.`,
        `${fire.name} está a ${miles} mi y el viento lo empuja hacia ti. Sal ahora.`
      ),
    };
  }
  if (fire && result.threat.level === 'critical' && miles <= ALARM_THRESHOLDS.sirenCritical) {
    return { level: 'siren', rank: 3, reason: say(`${fire.name} is a critical threat ${miles} mi away. Be ready to go.`, `${fire.name} es una amenaza crítica a ${miles} mi. Prepárate para salir.`) };
  }

  const notifyAlert = alerts.find((a) => matches(a.event, NOTIFY_EVENTS));
  if (notifyAlert) {
    return { level: 'notify', rank: 2, reason: say(`NWS: ${notifyAlert.event}. Pack and plan your exit.`, `NWS: ${notifyAlert.event}. Empaca y planea tu salida.`) };
  }
  if (fire && miles <= ALARM_THRESHOLDS.notify) {
    return { level: 'notify', rank: 2, reason: say(`${fire.name} is ${miles} mi away. Get ready to evacuate.`, `${fire.name} está a ${miles} mi. Prepárate para evacuar.`) };
  }
  const atRisk = result.comms.sectors.filter((s) => s.status === 'At Risk').length;
  if (atRisk > 0) {
    return {
      level: 'notify',
      rank: 1,
      reason: say(
        `${atRisk} nearby cell ${atRisk === 1 ? 'tower is' : 'towers are'} in the fire zone. Send texts now.`,
        `${atRisk} ${atRisk === 1 ? 'antena cercana está' : 'antenas cercanas están'} en la zona del incendio. Envía mensajes ahora.`
      ),
    };
  }
  return null;
}
