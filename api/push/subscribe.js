// POST /api/push/subscribe   { subscription, places: [{ label, lat, lon }] }
// DELETE /api/push/subscribe { endpoint }
const { putSub, getSub, deleteSub, vapidConfig } = require('../_lib/push');

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return {};
  }
}

const validPlace = (p) =>
  p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!vapidConfig()) return res.status(503).json({ error: 'Push alerts are not configured on this server.' });
  const body = await readBody(req);

  if (req.method === 'DELETE') {
    if (typeof body.endpoint !== 'string') return res.status(400).json({ error: 'endpoint required' });
    await deleteSub(body.endpoint);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST or DELETE' });

  const sub = body.subscription;
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint)) return res.status(400).json({ error: 'subscription required' });
  const places = (Array.isArray(body.places) ? body.places : []).filter(validPlace).slice(0, 5).map((p) => ({
    label: String(p.label || 'Saved place').slice(0, 60),
    lat: Number(Number(p.lat).toFixed(4)),
    lon: Number(Number(p.lon).toFixed(4)),
  }));
  if (!places.length) return res.status(400).json({ error: 'at least one place required' });

  const existing = await getSub(sub.endpoint);
  await putSub({
    subscription: { endpoint: sub.endpoint, keys: sub.keys || {} },
    places,
    // Keep alert history so re-subscribing doesn't re-send the same alert.
    state: existing?.state || {},
    latest: existing?.latest || null,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return res.status(200).json({ ok: true, places });
};
