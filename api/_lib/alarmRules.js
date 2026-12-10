// Server copy of the Auto-Watch rules in project/src/utils/alarmTriggers.ts.
// Keep the two in sync: same events, distances and ranks.

const SIREN_EVENTS = ['evacuation immediate', 'fire warning', 'civil emergency', 'shelter in place'];
const NOTIFY_EVENTS = ['red flag warning', 'fire weather watch', 'evacuation warning', 'extreme fire'];
const T = { sirenAnyWind: 3, sirenDownwind: 8, sirenCritical: 15, notify: 10 };
const matches = (event, list) => list.some((e) => String(event || '').toLowerCase().includes(e));

/** Same shape as the frontend: { level: 'siren'|'notify', rank, reason } or null. */
function evaluate({ alerts = [], fire, threat, downwindTowardCity }) {
  const live = alerts.filter((a) => !a.isHistorical);
  const sirenAlert = live.find((a) => matches(a.event, SIREN_EVENTS));
  if (sirenAlert) return { level: 'siren', rank: 5, reason: `Official NWS alert: ${sirenAlert.event}. Leave now.` };

  const miles = fire?.distanceMiles ?? Infinity;
  if (fire && miles <= T.sirenAnyWind) return { level: 'siren', rank: 4, reason: `${fire.name} is ${miles} mi away. Leave now.` };
  if (fire && downwindTowardCity && miles <= T.sirenDownwind)
    return { level: 'siren', rank: 4, reason: `${fire.name} is ${miles} mi away and the wind is pushing it toward you. Leave now.` };
  if (fire && threat?.level === 'critical' && miles <= T.sirenCritical)
    return { level: 'siren', rank: 3, reason: `${fire.name} is a critical threat ${miles} mi away. Be ready to go.` };

  const notifyAlert = live.find((a) => matches(a.event, NOTIFY_EVENTS));
  if (notifyAlert) return { level: 'notify', rank: 2, reason: `NWS: ${notifyAlert.event}. Pack and plan your exit.` };
  if (fire && miles <= T.notify) return { level: 'notify', rank: 2, reason: `${fire.name} is ${miles} mi away. Get ready to evacuate.` };
  return null;
}

module.exports = { evaluate };
