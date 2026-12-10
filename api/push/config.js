// GET /api/push/config: the VAPID public key the browser needs to subscribe.
const { vapidConfig, storeIsDurable } = require('../_lib/push');

module.exports = async function handler(req, res) {
  const vapid = vapidConfig();
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    enabled: Boolean(vapid),
    publicKey: vapid?.publicKey ?? null,
    durableStore: storeIsDurable(),
  });
};
