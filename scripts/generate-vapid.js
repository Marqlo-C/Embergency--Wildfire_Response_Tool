// Prints a new VAPID key pair for Web Push. Run once:
//   node scripts/generate-vapid.js >> project/.env
// then add the same three values to your Vercel project's environment variables.
const { generateVapidKeys } = require('../api/_lib/push');
const { publicKey, privateKey } = generateVapidKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log('VAPID_SUBJECT=mailto:you@example.com');
