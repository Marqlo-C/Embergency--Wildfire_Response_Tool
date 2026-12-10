// Web Push without dependencies.
//
// We send "empty" pushes (no encrypted payload): the push only wakes the
// service worker, which then fetches the message from /api/push/latest. That
// avoids implementing payload encryption and keeps the server dependency-free.
// Only the VAPID signature (an ES256 JWT) is needed.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function vapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:alerts@example.com';
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

function vapidJwt(audience, { publicKey, privateKey, subject }) {
  const pub = fromB64url(publicKey); // 65 bytes: 0x04 || x || y
  const key = crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: privateKey, x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33, 65)) },
    format: 'jwk',
  });
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64url(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const signature = crypto.sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${header}.${claims}.${b64url(signature)}`;
}

/** Sends a payload-less push. Returns the push service's HTTP status (0 on network error). */
async function sendWakeupPush(subscription, vapid) {
  const endpoint = subscription.endpoint;
  const audience = new URL(endpoint).origin;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${vapidJwt(audience, vapid)}, k=${vapid.publicKey}`,
        TTL: '43200',
        Urgency: 'high',
        'Content-Length': '0',
      },
    });
    return res.status;
  } catch {
    return 0;
  }
}

/** Fresh VAPID key pair (used once by scripts/generate-vapid.js). */
function generateVapidKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const raw = Buffer.concat([Buffer.from([4]), fromB64url(pubJwk.x), fromB64url(pubJwk.y)]);
  return { publicKey: b64url(raw), privateKey: jwk.d };
}

// ---------------------------------------------------------------------------
// Subscription store: Upstash Redis / Vercel KV over REST in production,
// a local JSON file in development.
// ---------------------------------------------------------------------------

const REDIS_URL = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const HASH = 'embergency:push-subs';
const LOCAL_FILE = path.join(__dirname, '..', '..', '.data', 'push-subs.json');

async function redis(command) {
  const res = await fetch(REDIS_URL(), {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!res.ok) throw new Error(`Redis ${res.status}`);
  return (await res.json()).result;
}

const storeIsDurable = () => Boolean(REDIS_URL() && REDIS_TOKEN());

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  } catch {
    return {};
  }
}
function writeLocal(all) {
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(all, null, 2));
}

const subId = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);

async function putSub(record) {
  const id = subId(record.subscription.endpoint);
  if (storeIsDurable()) await redis(['HSET', HASH, id, JSON.stringify(record)]);
  else writeLocal({ ...readLocal(), [id]: record });
  return id;
}

async function getSub(endpoint) {
  const id = subId(endpoint);
  if (storeIsDurable()) {
    const raw = await redis(['HGET', HASH, id]);
    return raw ? JSON.parse(raw) : null;
  }
  return readLocal()[id] || null;
}

async function deleteSub(endpoint) {
  const id = subId(endpoint);
  if (storeIsDurable()) await redis(['HDEL', HASH, id]);
  else {
    const all = readLocal();
    delete all[id];
    writeLocal(all);
  }
}

async function allSubs() {
  if (storeIsDurable()) {
    const flat = (await redis(['HGETALL', HASH])) || [];
    const out = [];
    for (let i = 0; i < flat.length; i += 2) out.push(JSON.parse(flat[i + 1]));
    return out;
  }
  return Object.values(readLocal());
}

module.exports = {
  vapidConfig,
  sendWakeupPush,
  generateVapidKeys,
  storeIsDurable,
  putSub,
  getSub,
  deleteSub,
  allSubs,
};
