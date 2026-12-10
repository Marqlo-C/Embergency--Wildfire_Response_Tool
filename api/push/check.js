// POST /api/push/check  (Authorization: Bearer $CRON_SECRET)
// Runs on a schedule (GitHub Actions, every 10 min). For every subscribed
// browser and each of its places, evaluates the Auto-Watch rules and sends a
// push when the situation is new or worse than what we last sent.
const { allSubs, putSub, deleteSub, sendWakeupPush, vapidConfig } = require('../_lib/push');
const { evaluate } = require('../_lib/alarmRules');
const { quickCheck } = require('../lookup');

const RENOTIFY_MS = 6 * 3600_000; // repeat an unchanged siren-level alert every 6h

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET;
  const auth = req.headers?.authorization || '';
  if (!secret || auth !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const vapid = vapidConfig();
  if (!vapid) return res.status(503).json({ error: 'VAPID keys not configured' });

  const subs = await allSubs();
  const checks = new Map(); // one check per ~1 km cell per run, shared across subscribers
  const checkPlace = (p) => {
    const key = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
    if (!checks.has(key)) checks.set(key, quickCheck(p.lat, p.lon).catch(() => null));
    return checks.get(key);
  };

  let sent = 0;
  let removed = 0;
  for (const sub of subs) {
    let worst = null;
    const state = { ...(sub.state || {}) };
    for (const place of sub.places || []) {
      const input = await checkPlace(place);
      if (!input) continue;
      const trigger = evaluate(input);
      const key = `${place.lat},${place.lon}`;
      const prev = state[key] || { rank: 0, at: 0 };
      if (!trigger) {
        state[key] = { rank: 0, at: 0 };
        continue;
      }
      const worse = trigger.rank > prev.rank;
      const repeat = trigger.level === 'siren' && Date.now() - prev.at > RENOTIFY_MS;
      if ((worse || repeat) && (!worst || trigger.rank > worst.trigger.rank)) worst = { trigger, place };
      state[key] = { rank: Math.max(prev.rank, trigger.rank), at: worse || repeat ? Date.now() : prev.at };
    }

    let latest = sub.latest;
    if (worst) {
      const { trigger, place } = worst;
      latest = {
        title: `${trigger.level === 'siren' ? 'LEAVE NOW' : 'Wildfire alert'} · ${place.label}`,
        body: trigger.reason,
        url: `/?lat=${place.lat}&lon=${place.lon}&label=${encodeURIComponent(place.label)}`,
        level: trigger.level,
        at: new Date().toISOString(),
      };
    }
    await putSub({ ...sub, state, latest });

    if (worst) {
      const status = await sendWakeupPush(sub.subscription, vapid);
      if (status === 404 || status === 410) {
        await deleteSub(sub.subscription.endpoint); // browser unsubscribed
        removed += 1;
      } else if (status >= 200 && status < 300) sent += 1;
    }
  }

  return res.status(200).json({ subscribers: subs.length, placesChecked: checks.size, sent, removed });
};
