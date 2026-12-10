// GET /api/push/latest?endpoint=...  The service worker calls this when a push
// arrives (pushes carry no payload) to get the alert text to show.
const { getSub } = require('../_lib/push');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const endpoint = new URL(req.url, 'http://localhost').searchParams.get('endpoint');
  const sub = endpoint ? await getSub(endpoint).catch(() => null) : null;
  return res.status(200).json(
    sub?.latest || { title: 'Embergency', body: 'Open Embergency for the latest wildfire conditions.', url: '/' }
  );
};
