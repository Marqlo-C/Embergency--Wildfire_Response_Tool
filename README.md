# embergency.

**Live:** https://embergency.marqlott.dev/

Wildfire warnings, a real escape route, and the tools to act before the cell towers go down. For any US address or city.

Built at HackDavis 2025 for the California GovOps challenge. During the 2018 Camp Fire, 17 cell towers failed and 56% of the first 4,272 emergency alert calls never connected. Embergency shows how close the fire is, which road to take out, and what to do while there is still signal.

![Embergency at Big Sur: the escape route north along Highway 1, closures, hospitals and cell towers on the map, with the Act Now panel](docs/screenshots/overview.webp)

## What it does

Search an address or city (suggestions appear as you type), use GPS, or tap an active fire in the top bar.

| | |
|---|---|
| **Escape route** | Picks a real town to drive to and routes there on roads, avoiding the fire, the wind-driven ember plume and Caltrans full closures. Shows miles, minutes and the nearest ER. |
| **Act Now** | One-tap SOS text with GPS, 911, "Tell family" (destination, ETA and a check-in time sized to the drive), live location through Google Maps, your county's emergency-alert sign-up. |
| **Map layers** | Fire and perimeter, satellite heat from the last 24 h, ember plume, cell towers, power lines, hospitals with ERs, open evacuation shelters, places that take animals, gas on your route, road closures, neighborhood air sensors. |
| **Smoke & Air** | 48-hour gust and humidity forecast with red-flag hours, which way the fire is growing, AQI. |
| **Alerts when closed** | Watches up to 5 places every 10 minutes and sends a push notification when a fire gets close or an evacuation order is issued, even with the app closed. |
| **Works offline** | Installable. "Save offline" keeps the map along your escape route and your brief on the device. |
| **Household plan** | Contacts (pick from your phone on Android, import a contact card on iPhone), meeting spot, pets, medications. Used by every text the app sends. Stays on the device. |
| **Spanish, large text** | ES and Aa in the header. |

![Smoke & Air: the 48-hour gust and humidity forecast, AQI and wildfire details](docs/screenshots/smoke-air.webp)

<p>
  <img src="docs/screenshots/mobile-act-now.webp" width="40%" alt="Act Now on a phone: SOS and 911, evacuation route, nearest ER, sharing and county alerts">
  <img src="docs/screenshots/auto-watch.webp" width="40%" alt="Auto-Watch on a phone: siren rules and alerts for saved places when the app is closed">
</p>

### When it sounds the alarm

| Situation | Siren | Quiet notification |
|---|:---:|:---:|
| Evacuation order or fire warning from the National Weather Service | ✓ | |
| Fire within 3 mi, or within 8 mi with the wind pushing it toward you | ✓ | |
| Critical threat within 15 mi | ✓ | |
| Red Flag warning, fire weather watch, evacuation warning | | ✓ |
| Fire within 10 mi | | ✓ |
| Cell towers in the fire zone | | ✓ |

Silencing the siren sticks until things get worse. Replays (Camp Fire 2018, Lahaina 2023, Palisades 2025) never trigger it.

## Run it

```bash
cd project
cp .env.example .env     # add keys, see below
npm install
npm run dev              # http://localhost:5173
```

The dev server runs every function in `api/` the same way Vercel does.

Only `OWM_API_KEY` is needed for live lookups. Without it the app opens the Camp Fire replay. Everything else is optional and the app works without it.

| Variable | Adds | Free? |
|---|---|---|
| `OWM_API_KEY` | City search, weather, air quality ([OpenWeatherMap](https://home.openweathermap.org/users/sign_up)) | Yes |
| `OPENCELLID_TOKEN` | Cell sites from every carrier ([OpenCelliD](https://opencellid.org)) | Yes, ~1,000 credits/day |
| `PURPLEAIR_API_KEY` | Neighborhood air sensors ([PurpleAir](https://develop.purpleair.com)) | 1M free points, then paid |
| `XWEATHER_CLIENT_ID`, `XWEATHER_CLIENT_SECRET` | Alternate wildfire feed ([Xweather](https://signup.xweather.com/developer)) | 30-day trial |
| `UNWIREDLABS_TOKEN` | Street address of the fire corridor ([Unwired Labs](https://my.unwiredlabs.com/trial)) | Trial |
| `VAPID_*`, `CRON_SECRET`, `UPSTASH_REDIS_*` | Alerts when the app is closed. See [docs/deploy.md](docs/deploy.md) | Yes |

## Deploy

Import the repo into Vercel; [`vercel.json`](vercel.json) builds `project/` and serves `api/` as functions. Add the variables above. Keys stay on the server. Background alerts need two more steps (a Redis store and a GitHub Actions schedule): [docs/deploy.md](docs/deploy.md).

## Data sources

| Data | Source |
|---|---|
| Active wildfires, perimeters | NIFC WFIGS, NASA EONET (Xweather if configured) |
| Satellite heat, growth direction | NASA FIRMS VIIRS via Esri Living Atlas |
| Escape routes | OSRM road routing, Census TIGERweb places |
| Road closures | Caltrans lane-closure feed (California) |
| Fire-weather forecast, official alerts | National Weather Service |
| Hospitals | OpenStreetMap, checked against Medicare's current hospital list (CMS) |
| Evacuation shelters | FEMA National Shelter System (includes Red Cross) |
| Cell towers | FCC licensing data via HIFLD, OpenCelliD |
| Power lines | HIFLD |
| Addresses | US Census geocoder, Esri World Geocoder |
| County alert sign-up | Census county lookup, [CalAlerts](https://calalerts.org/signup.html) in California |

## Limits

- **US only**, and road closures are California only.
- **The escape route is a suggestion.** It avoids the fire, the plume and known closures, but knows nothing about traffic or official evacuation routes. Follow official orders; in California the route popup links to your evacuation zone.
- **Cell tower status is distance from the fire**, not live outage data. No public source has live outages.
- **The ember plume, threat score and growth direction are estimates** from wind and satellite heat, not a fire-spread model.
- **Background alerts check every 10 minutes**, and iPhones only receive them after "Add to Home Screen".
- **Free services have limits.** OpenStreetMap search, OSRM and OpenCelliD are shared or capped; the app falls back quietly when they don't answer.
- **Spanish** covers the app and its own messages; official NWS alert text stays as published.

## Contributing

Issues and PRs welcome. The frontend is React, TypeScript and Tailwind in `project/`; server functions are in `api/` (`lookup.js` plus helpers in `api/_lib/`).

```bash
cd project
npm run lint
npm run build
```

## License

None specified yet.
