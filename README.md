# Embergency

Wildfire proximity & communications corridor threat intelligence — originally built at **HackDavis 2025** for the California GovOps challenge, redesigned for production deployment on Vercel.

## What It Does

Given any city (or one of the built-in historical/simulated California & Hawaii wildfire scenarios), Embergency:
1. **Geocodes the city & pulls fire-weather telemetry** (temperature, wind speed/direction, humidity) via OpenWeatherMap over HTTPS.
2. **Locates the nearest active wildfire** within 150 miles using Xweather (when configured) with automatic free, zero-key fallback to **NIFC WFIGS** (National Interagency Fire Center) and **NASA EONET**, computing distance, burn area, containment, and an overall Threat Index (0–100).
3. **Maps the affected communications corridor** via Unwired Labs reverse geocoding and plots the city, fire perimeter, distance vector, and estimated relay exposure zones on an interactive dark Leaflet tactical map.

All API calls are proxied through a Vercel Serverless Function (`/api/lookup`) so API keys are never exposed in the frontend bundle. If live API keys are absent or a free trial expires, the app gracefully falls back to built-in historical scenarios (e.g., the 2018 Camp Fire).

---

## Deploying to Vercel

This repo includes a root [`vercel.json`](vercel.json) configured for zero-friction deployment:
- **Build Command**: `cd project && npm run build`
- **Output Directory**: `project/dist`
- **Serverless Function**: `api/lookup.js` → `/api/lookup`

Add the following environment variables in your Vercel project settings for live telemetry (optional — historical/simulated scenarios work out of the box without keys):

| Variable | Service | Sign-up |
|---|---|---|
| `OWM_API_KEY` | OpenWeatherMap (geocoding + weather) | https://home.openweathermap.org/users/sign_up |
| `XWEATHER_CLIENT_ID` | Xweather (closest active wildfire) | https://signup.xweather.com/developer |
| `XWEATHER_CLIENT_SECRET` | Xweather (closest active wildfire) | https://signup.xweather.com/developer |
| `UNWIREDLABS_TOKEN` | Unwired Labs (corridor reverse geocoding) | https://my.unwiredlabs.com/trial |

---

## Running Locally

```bash
cd project
cp .env.example .env   # optional: add your API keys
npm install
npm run dev
```

Vite automatically mounts `api/lookup.js` at `http://localhost:5173/api/lookup` during local development.

---

## Inspiration (HackDavis 2025)

During California's 2018 Camp Fire, **17 cell towers were downed** and **56% of the 4,272 initial emergency alert calls failed**, contributing to the loss of 85 lives. Embergency was built to give first responders and residents fast visibility into when active wildfires threaten local communications infrastructure.
