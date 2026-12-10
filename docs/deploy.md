# Deploying Embergency

## The app

1. Import the repo into Vercel. `vercel.json` builds `project/` and serves `api/*.js` as functions.
2. Add the environment variables from the README in **Settings → Environment Variables**. Only `OWM_API_KEY` is required.

## Alerts when the app is closed

Push alerts need keys, somewhere to keep subscriptions, and a clock.

1. **Keys.** Generate a VAPID key pair once:

   ```bash
   node scripts/generate-vapid.js
   ```

   Add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a `mailto:` address) to Vercel. Also add `CRON_SECRET`, any long random string.

2. **Storage.** In Vercel, **Storage → Upstash Redis** (free tier). It sets `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`), which the app reads automatically. Without it, subscriptions are kept in `.data/push-subs.json`, which only works locally.

3. **Schedule.** Vercel's free plan only allows daily cron jobs, so `.github/workflows/wildfire-watch.yml` calls `POST /api/push/check` every 10 minutes. In the GitHub repo, **Settings → Secrets and variables → Actions**, add:
   - `EMBERGENCY_URL`: your deployment, e.g. `https://embergency.vercel.app`
   - `CRON_SECRET`: the same value as in Vercel

   Run it once from the Actions tab to check; it prints how many subscribers and places it checked.

### How it works

- The browser subscribes with the VAPID public key and sends its watched places to `/api/push/subscribe`.
- `/api/push/check` runs the same rules as the in-app siren for each place, and sends a push only when the situation is new or worse (sirens repeat every 6 hours at most).
- Pushes carry no payload. The service worker wakes up, fetches the message from `/api/push/latest`, and shows it. This keeps the server free of encryption dependencies.
- The server copy of the rules is `api/_lib/alarmRules.js`; keep it in sync with `project/src/utils/alarmTriggers.ts`.
