# embergency.

Live wildfire proximity, smoke, power-grid and cell-tower status for any US city — plus tools to act before the towers go down.

Built at HackDavis 2025 for the California GovOps challenge. During the 2018 Camp Fire, 17 cell towers failed and 56% of the first 4,272 emergency alert calls never connected. Embergency shows who is exposed, which way to leave, and what to do while there is still signal.

## What you get

Search a city, use GPS, or tap one of the active fires listed in the top bar.

| Panel | Shows |
|---|---|
| **Map** | Fire location and mapped perimeter, wind-driven ember plume, safe-exit direction, FCC cell towers, high-voltage power lines, hospitals, distance and scale. Streets / satellite basemap. |
| **Act Now** | Cell outage risk, one-tap SOS text with your GPS, directions to the nearest hospital away from the fire, 911, share, offline brief, read-aloud briefing, pre-blackout checklist. |
| **Towers & Care** | Nearby FCC-registered towers (carrier, address, height, distance to fire, risk status) and open acute-care hospitals with trauma level and call/route buttons. |
| **Smoke & Air** | US EPA AQI with PM2.5 / PM10 / CO, wildfire details, fire weather, official resources. |

**Auto-Watch** (header) polls your live location every 60 seconds and sounds a siren plus an OS notification when any of these hit:

- an official NWS alert is active for your coordinates
- an FCC cell tower sits inside the fire zone (≤ 6 mi)
- a wildfire is within 10 mi or the threat level is critical

Switching to a safe location silences it. Replays (Camp Fire 2018, Lahaina 2023, Palisades 2025) never trigger it.

## Run it

```bash
cd project
cp .env.example .env     # optional, see below
npm install
npm run dev              # http://localhost:5173
```

Vite serves `api/lookup.js` at `/api/lookup`, the same way Vercel does.

Only `OWM_API_KEY` is needed for live city lookups. Without it the app falls back to the Camp Fire replay.

| Variable | Used for | Required |
|---|---|---|
| `OWM_API_KEY` | Geocoding, weather, air quality ([OpenWeatherMap](https://home.openweathermap.org/users/sign_up)) | For live search |
| `UNWIREDLABS_TOKEN` | Street address of the fire corridor ([Unwired Labs](https://my.unwiredlabs.com/trial)) | No |
| `XWEATHER_CLIENT_ID`, `XWEATHER_CLIENT_SECRET` | Wildfire feed ([Xweather](https://signup.xweather.com/developer), 30-day trial) | No |

## Deploy to Vercel

Import the repo. [`vercel.json`](vercel.json) builds `project/`, serves `project/dist`, and exposes `api/lookup.js` as a serverless function. Add the variables above in project settings. Keys stay server-side and never reach the browser bundle.

## Data sources

| Data | Source | Key |
|---|---|---|
| Active wildfires and perimeters | NIFC WFIGS, then NASA EONET (Xweather first if configured) | None |
| Cell towers | FCC licensing data via HIFLD | None |
| Power transmission lines | HIFLD | None |
| Hospitals | HIFLD (open acute-care) | None |
| Official alerts | National Weather Service | None |
| Weather, air quality, geocoding | OpenWeatherMap | Yes |

## Limits

- **US only.** Towers, power lines, hospitals and alerts are US datasets.
- **Cell tower status is a proximity estimate** (distance to the fire), not live carrier outage data. Towers are FCC-registered locations, not signal coverage.
- **Safe-exit direction is a compass bearing** away from the fire and wind plume, not road routing. Use the hospital directions link for roads.
- **The ember plume and threat score are heuristics**, not a fire-spread simulation.
- **Replays use fixed fire, wind and smoke snapshots.** Towers and hospitals in them are real.
- Auto-Watch only runs while the page is open.
- Always follow official evacuation orders from local authorities.

## Contributing

Issues and PRs welcome. The frontend is React, TypeScript and Tailwind in `project/`; the lookup logic is a single file, `api/lookup.js`.

```bash
cd project
npm run lint
npm run build
```

## License

None specified yet.
