import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Radio, Wind, Layers, Zap, Satellite } from 'lucide-react';
import type { LookupResult } from '../types/telemetry';
import { CompassHud } from './CompassHud';

interface TacticalMapProps {
  data: LookupResult | null;
  loading: boolean;
  focusedTowerId?: string | null;
}

export function TacticalMap({ data, loading, focusedTowerId }: TacticalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const towerMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const [basemap, setBasemap] = useState<'dark' | 'satellite'>('dark');
  const [showComms, setShowComms] = useState(true);
  const [showPowerGrid, setShowPowerGrid] = useState(true);
  const [showPlume, setShowPlume] = useState(true);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [39.7596, -121.6219],
      zoom: 10,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ imperial: true, metric: true, position: 'bottomright' }).addTo(map);

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = tiles;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Swap tile layer when switching between Dark Tactical and Aerial Satellite
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const nextTiles =
      basemap === 'satellite'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              attribution: '&copy; Esri, Maxar, Earthstar Geographics',
              maxZoom: 18,
            }
          )
        : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          });
    nextTiles.addTo(map);
    nextTiles.bringToBack();
    tileLayerRef.current = nextTiles;
  }, [basemap]);

  const fitView = () => {
    const map = mapRef.current;
    if (!map || !data) return;

    if (data.fire) {
      const points: [number, number][] = [
        [data.city.lat, data.city.lon],
        [data.fire.lat, data.fire.lon],
      ];
      if (data.guidance.evacuationTarget) {
        points.push(data.guidance.evacuationTarget);
      }
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, {
        paddingTopLeft: [48, 64],
        paddingBottomRight: [48, 48],
        maxZoom: 12,
        animate: true,
        duration: 0.65,
      });
    } else {
      map.setView([data.city.lat, data.city.lon], 12, { animate: true });
    }
  };

  const focusTown = () => {
    const map = mapRef.current;
    if (!map || !data) return;
    map.setView([data.city.lat, data.city.lon], 12, { animate: true, duration: 0.65 });
  };

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !data) return;

    group.clearLayers();
    towerMarkersRef.current.clear();

    // Recommended egress vector (emerald directional path away from fire & plume)
    if (data.fire && data.guidance.evacuationTarget) {
      L.polyline(
        [[data.city.lat, data.city.lon], data.guidance.evacuationTarget],
        {
          color: '#34D399',
          weight: 2.5,
          dashArray: '8 5',
          opacity: 0.9,
        }
      ).addTo(group);

      const egressIcon = L.divIcon({
        className: '',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        html: `
          <div style="width:18px;height:18px;border-radius:9999px;background:#064E3B;border:2px solid #34D399;display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(52,211,153,0.75);">
            <div style="width:5px;height:5px;border-radius:9999px;background:#6EE7B7;"></div>
          </div>
        `,
      });

      L.marker(data.guidance.evacuationTarget, { icon: egressIcon })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;">
            <div style="font-weight:600;color:#34D399;">Safe Exit</div>
            <div>Head ${data.guidance.evacuationLabel} (${data.guidance.evacuationBearingDeg}°)</div>
            <div style="color:#a1a1aa;font-size:11px;margin-top:2px;">Oriented away from fire &amp; downwind ember plume</div>
          </div>`
        )
        .addTo(group);
    }

    // City beacon marker
    const cityIcon = L.divIcon({
      className: '',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `
        <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
          <div style="width:12px;height:12px;border-radius:9999px;background:#38BDF8;border:2px solid #08090C;box-shadow:0 0 14px rgba(56,189,248,0.9);"></div>
        </div>
      `,
    });

    L.marker([data.city.lat, data.city.lon], { icon: cityIcon })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.4;">
          <div style="font-weight:600;color:#38BDF8;">Target Location</div>
          <div>${data.city.name}${data.city.state ? `, ${data.city.state}` : ''}</div>
          <div style="color:#a1a1aa;font-family:monospace;font-size:11px;margin-top:2px;">${data.city.lat.toFixed(4)}, ${data.city.lon.toFixed(4)}</div>
        </div>`
      )
      .addTo(group);

    if (data.fire) {
      const fireColor =
        data.threat.level === 'critical'
          ? '#EF4444'
          : data.threat.level === 'high'
            ? '#FF5420'
            : '#F59E0B';

      // Downwind smoke & ember-cast plume cone
      if (showPlume && data.guidance.plumeCone.length >= 3) {
        L.polygon(data.guidance.plumeCone, {
          color: '#FB923C',
          weight: 1,
          dashArray: '3 5',
          fillColor: '#FF5420',
          fillOpacity: data.guidance.downwindTowardCity ? 0.18 : 0.1,
        })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;">
              <div style="font-weight:600;color:#FB923C;">Downwind Ember Plume</div>
              <div>Pushing ${data.guidance.windPushLabel} (${data.weather?.windMph ?? 0} mph wind)</div>
              <div style="color:#a1a1aa;font-size:11px;margin-top:2px;">${
                data.guidance.downwindTowardCity
                  ? 'Warning: Plume is aligned toward target city.'
                  : 'Plume is angled away from target city.'
              }</div>
            </div>`
          )
          .addTo(group);
      }

      // Actual mapped NIFC fire perimeter polygons (or estimated heat radius circle if unmapped)
      if (data.fire.perimeterRings && data.fire.perimeterRings.length > 0) {
        data.fire.perimeterRings.forEach((ring) => {
          L.polygon(ring, {
            color: fireColor,
            weight: 2,
            fillColor: fireColor,
            fillOpacity: 0.28,
          })
            .bindPopup(
              `<div style="font-size:12px;line-height:1.45;">
                <div style="font-weight:600;color:#FF7A3D;">Mapped Fire Perimeter (NIFC)</div>
                <div>${data.fire?.name}</div>
              </div>`
            )
            .addTo(group);
        });
      } else {
        const heatRadiusMeters = Math.max(
          1800,
          Math.min(13000, data.fire.acres ? Math.sqrt(data.fire.acres) * 42 : 3200)
        );

        L.circle([data.fire.lat, data.fire.lon], {
          radius: heatRadiusMeters,
          color: fireColor,
          weight: 1.5,
          fillColor: fireColor,
          fillOpacity: 0.16,
        }).addTo(group);
      }

      // Real HIFLD high-voltage electric power transmission lines
      if (showPowerGrid && data.powerLines && data.powerLines.length > 0) {
        data.powerLines.forEach((line) => {
          const isHighVoltage = (line.voltageKv ?? 0) >= 200;
          line.paths.forEach((path) => {
            L.polyline(path, {
              color: isHighVoltage ? '#FACC15' : '#CA8A04',
              weight: isHighVoltage ? 2.25 : 1.5,
              opacity: isHighVoltage ? 0.78 : 0.6,
            })
              .bindPopup(
                `<div style="font-size:12px;line-height:1.45;max-width:220px;">
                  <div style="font-weight:600;color:#FACC15;">${line.voltageKv ? `${line.voltageKv} kV ` : ''}Power Transmission Line</div>
                  <div style="font-weight:500;margin-top:2px;">${line.owner}</div>
                  ${
                    line.sub1 && line.sub2
                      ? `<div style="color:#a1a1aa;font-size:11px;margin-top:2px;">${line.sub1} → ${line.sub2}</div>`
                      : ''
                  }
                  <div style="color:#71717a;font-size:10px;margin-top:3px;">Source: HIFLD Electric Grid</div>
                </div>`
              )
              .addTo(group);
          });
        });
      }

      // Dashed vector line between city and fire + midpoint distance label
      if (data.fire.distanceMiles >= 0.2) {
        L.polyline(
          [
            [data.city.lat, data.city.lon],
            [data.fire.lat, data.fire.lon],
          ],
          {
            color: 'rgba(255, 122, 61, 0.75)',
            weight: 1.75,
            dashArray: '4 6',
          }
        ).addTo(group);

        const midLat = (data.city.lat + data.fire.lat) / 2;
        const midLon = (data.city.lon + data.fire.lon) / 2;
        const distBadge = L.divIcon({
          className: '',
          iconSize: [68, 22],
          iconAnchor: [34, 11],
          html: `
            <div style="display:inline-flex;align-items:center;justify-content:center;width:68px;height:22px;border-radius:6px;background:rgba(8,9,12,0.92);border:1px solid rgba(255,122,61,0.5);color:#FDBA74;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,0.5);">
              ${data.fire.distanceMiles} mi
            </div>
          `,
        });
        L.marker([midLat, midLon], { icon: distBadge, interactive: false }).addTo(group);
      }

      // Pulsing fire epicenter marker
      const fireIcon = L.divIcon({
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `
          <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
            <div class="ember-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:${fireColor};"></div>
            <div style="position:relative;width:14px;height:14px;border-radius:9999px;background:${fireColor};border:2px solid #FFF7ED;box-shadow:0 0 16px ${fireColor};"></div>
          </div>
        `,
      });

      L.marker([data.fire.lat, data.fire.lon], { icon: fireIcon })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;">
            <div style="font-weight:600;color:#FF7A3D;">Active Wildfire</div>
            <div style="font-weight:500;">${data.fire.name}</div>
            <div style="color:#a1a1aa;margin-top:2px;">${data.fire.distanceMiles} mi from ${data.city.name}</div>
            ${
              data.fire.acres
                ? `<div style="color:#d4d4d8;font-family:monospace;font-size:11px;">${data.fire.acres.toLocaleString()} acres</div>`
                : ''
            }
          </div>`
        )
        .addTo(group);
    }

    // Render real FCC cell towers (even when no active fire is nearby)
    if (showComms && data.comms.sectors.length > 0) {
      data.comms.sectors.forEach((tower) => {
        const dotColor =
          tower.status === 'At Risk'
            ? '#EF4444'
            : tower.status === 'Degraded'
              ? '#F59E0B'
              : '#10B981';

        const towerIcon = L.divIcon({
          className: '',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `
            <div style="width:22px;height:22px;border-radius:6px;background:rgba(16,18,23,0.94);border:1.5px solid ${dotColor};display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px ${dotColor}55;">
              <div style="width:6px;height:6px;border-radius:9999px;background:${dotColor};"></div>
            </div>
          `,
        });

        const marker = L.marker([tower.lat, tower.lon], { icon: towerIcon })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;max-width:220px;">
              <div style="font-weight:600;color:${dotColor};">${tower.status} · ${tower.source === 'FCC ULS' ? 'FCC Cell Tower' : 'Estimated Sector'}</div>
              <div style="font-weight:500;margin-top:2px;">${tower.name}</div>
              ${tower.address ? `<div style="color:#a1a1aa;font-size:11px;margin-top:2px;">${tower.address}</div>` : ''}
              ${
                tower.distanceToFireMiles !== null && tower.distanceToFireMiles !== undefined
                  ? `<div style="color:#e4e4e7;font-family:monospace;font-size:11px;margin-top:3px;">${tower.distanceToFireMiles} mi from fire${tower.callsign ? ` · ${tower.callsign}` : ''}</div>`
                  : tower.callsign
                    ? `<div style="color:#a1a1aa;font-family:monospace;font-size:11px;margin-top:3px;">Callsign: ${tower.callsign}</div>`
                    : ''
              }
            </div>`
          )
          .addTo(group);

        towerMarkersRef.current.set(tower.id, marker);
      });
    }

    // Render real open acute-care hospitals (Safe Havens)
    if (data.safeHavens && data.safeHavens.length > 0) {
      data.safeHavens.forEach((hosp) => {
        const badgeColor = hosp.awayFromFire ? '#34D399' : '#F59E0B';
        const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${data.city.lat},${data.city.lon}&destination=${hosp.lat},${hosp.lon}&travelmode=driving`;
        const hospIcon = L.divIcon({
          className: '',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `
            <div style="width:22px;height:22px;border-radius:9999px;background:rgba(16,18,23,0.95);border:1.5px solid ${badgeColor};display:flex;align-items:center;justify-content:center;color:${badgeColor};font-weight:700;font-size:13px;line-height:1;box-shadow:0 0 12px ${badgeColor}55;">+</div>
          `,
        });

        const marker = L.marker([hosp.lat, hosp.lon], { icon: hospIcon })
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;max-width:230px;">
              <div style="font-weight:600;color:${badgeColor};">Hospital · ${hosp.awayFromFire ? 'Away from Fire' : 'Near Fire Corridor'}</div>
              <div style="font-weight:500;margin-top:2px;">${hosp.name}</div>
              <div style="color:#a1a1aa;font-size:11px;margin-top:2px;">${hosp.address}</div>
              <div style="color:#e4e4e7;font-family:monospace;font-size:11px;margin-top:3px;">${hosp.distanceFromCityMiles} mi away${hosp.trauma ? ` · ${hosp.trauma}` : ''}</div>
              <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#34D399;font-weight:600;text-decoration:underline;">Open Driving Directions →</a>
            </div>`
          )
          .addTo(group);

        towerMarkersRef.current.set(hosp.id, marker);
      });
    }

    fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, showComms, showPowerGrid, showPlume]);

  // Pan to focused tower when user clicks a tower row
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedTowerId) return;
    const marker = towerMarkersRef.current.get(focusedTowerId);
    if (marker) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 12), { animate: true });
      marker.openPopup();
    }
  }, [focusedTowerId]);

  return (
    <div
      className={`relative flex h-[480px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101217] lg:h-[600px] ${
        basemap === 'satellite' ? 'map-mode-satellite' : 'map-mode-dark'
      }`}
    >
      {/* Map top overlay bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex items-center justify-between gap-2 p-2.5 sm:p-3.5">
        <div className="pointer-events-auto hidden shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-[#08090C]/90 px-3 py-1.5 text-xs backdrop-blur-md md:flex">
          <Layers className="h-3.5 w-3.5 text-[#FF5420]" />
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-zinc-200">
            Corridor Map
          </span>
          {data?.fire && (
            <span className="ml-1 rounded bg-[#FF5420]/15 px-1.5 py-0.5 font-mono-tech text-[10px] text-[#FF7A3D]">
              {data.fire.distanceMiles} mi
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() =>
              setBasemap((b) => (b === 'dark' ? 'satellite' : 'dark'))
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
              basemap === 'satellite'
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                : 'border-white/10 bg-[#08090C]/90 text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <Satellite className="h-3 w-3" />
            <span>{basemap === 'satellite' ? 'Satellite' : 'Streets'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPlume((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
              showPlume
                ? 'border-orange-500/40 bg-orange-500/15 text-orange-200 hover:bg-orange-500/25'
                : 'border-white/10 bg-[#08090C]/90 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Wind className="h-3 w-3" />
            <span>Plume</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPowerGrid((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
              showPowerGrid
                ? 'border-yellow-400/40 bg-yellow-400/15 text-yellow-200 hover:bg-yellow-400/25'
                : 'border-white/10 bg-[#08090C]/90 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Zap className="h-3 w-3" />
            <span>Grid</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComms((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md transition ${
              showComms
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                : 'border-white/10 bg-[#08090C]/90 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Radio className="h-3 w-3" />
            <span>Towers</span>
          </button>

          <button
            type="button"
            onClick={focusTown}
            title="Zoom in on town streets"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08090C]/90 px-2 py-1 text-[11px] text-zinc-300 backdrop-blur-md transition hover:border-sky-400/40 hover:text-sky-200"
          >
            <span>Town</span>
          </button>

          <button
            type="button"
            onClick={fitView}
            title="Fit town and fire corridor"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08090C]/90 px-2 py-1 text-[11px] text-zinc-300 backdrop-blur-md transition hover:border-white/25 hover:text-white"
          >
            <Crosshair className="h-3 w-3" />
            <span className="hidden sm:inline">Fit All</span>
          </button>
        </div>
      </div>

      {/* Leaflet mount + floating Compass HUD */}
      <div className="relative flex-1">
        <div ref={containerRef} className="relative z-0 h-full w-full isolate" />

        {data?.fire && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-[600]">
            <CompassHud
              windPushDeg={data.guidance.windPushDeg}
              windMph={data.weather?.windMph ?? null}
              evacuationBearingDeg={data.guidance.evacuationBearingDeg}
              evacuationLabel={data.guidance.evacuationLabel}
              downwindTowardCity={data.guidance.downwindTowardCity}
            />
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-[#08090C]/65 backdrop-blur-sm">
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101217] px-4 py-3 text-sm text-zinc-200 shadow-xl">
              <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#FF5420]" />
              <span className="font-mono-tech text-xs uppercase tracking-wider">
                Acquiring corridor telemetry...
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Legend Footer Bar (never overlaps zoom, scale, or attribution) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0B0D11] px-3.5 py-2 text-[11px] text-zinc-400">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Location
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF5420]" />
            Wildfire
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Safe Exit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm border border-amber-400 bg-amber-400/20" />
            Cell Tower
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 rounded bg-yellow-400" />
            Power Grid
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-3 w-3 items-center justify-center rounded-full border border-emerald-400 text-[9px] font-bold leading-none text-emerald-400">
              +
            </span>
            Hospital
          </span>
        </div>
        {data?.fire && (
          <span className="font-mono-tech text-[10px] text-zinc-500">
            {data.fire.distanceMiles} mi fire vector
          </span>
        )}
      </div>
    </div>
  );
}
