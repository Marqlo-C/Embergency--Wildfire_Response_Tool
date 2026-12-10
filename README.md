# embergency.

Wildfire warnings, a real escape route, and the tools to act before the cell towers go down. For any US address or city.

Built at HackDavis 2025 for the California GovOps challenge. During the 2018 Camp Fire, 17 cell towers failed and 56% of the first 4,272 emergency alert calls never connected. Embergency shows how close the fire is, which road to take out, and what to do while there is still signal.

![Embergency at Big Sur Village: the escape route along Highway 1 to Monterey, closures, hospitals and cell towers on the map, with the Act Now panel](docs/screenshots/overview.webp)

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

<p>
  <img src="docs/screenshots/mobile-act-now.webp" width="32%" alt="Act Now on a phone: SOS and 911, evacuation route to Monterey, nearest ER, sharing and county alerts">
  <img src="docs/screenshots/mobile-smoke-air.webp" width="32%" alt="Smoke and Air on a phone: 48-hour gust and humidity forecast, AQI, wildfire details">
  <img src="docs/screenshots/auto-watch.webp" width="32%" alt="Auto-Watch: siren rules and background alerts for saved places">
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



None specified yet.
