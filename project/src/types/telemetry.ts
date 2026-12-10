export type ThreatLevel = 'critical' | 'high' | 'moderate' | 'clear';

export interface CityInfo {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
  /** True when the search was a street address rather than a city. */
  isAddress?: boolean;
}

export interface WeatherInfo {
  tempF: number;
  humidity: number;
  windMph: number;
  windDeg: number | null;
  windDir: string;
  condition: string;
}

export interface FireInfo {
  name: string;
  lat: number;
  lon: number;
  acres: number | null;
  containment: number | null;
  updatedAt: string | null;
  distanceMiles: number;
  corridorAddress: string;
  source?: string | null;
  perimeterRings?: [number, number][][];
}

export interface OfficialAlert {
  id: string;
  event: string;
  severity: string;
  urgency: string;
  headline: string;
  instruction: string | null;
  expires: string | null;
  sender: string;
  isHistorical: boolean;
}

export interface SafeHaven {
  id: string;
  name: string;
  kind: 'Hospital';
  address: string;
  phone: string | null;
  beds: number | null;
  trauma: string | null;
  helipad: boolean;
  lat: number;
  lon: number;
  distanceFromCityMiles: number;
  distanceFromFireMiles: number | null;
  awayFromFire: boolean;
  source: string;
  /** Has an emergency department (Medicare data); null when unknown. */
  er?: boolean | null;
  /** Confirmed operating on Medicare's current hospital list. */
  verified?: boolean;
}

export interface EvacShelter {
  id: string;
  name: string;
  address: string;
  operator: string | null;
  capacity: number | null;
  population: number | null;
  petsAllowed: boolean | null;
  wheelchairAccessible: boolean | null;
  lat: number;
  lon: number;
  distanceMiles: number;
}

export interface SatelliteHotspot {
  lat: number;
  lon: number;
  hoursOld: number;
  frp: number;
}

export interface AnimalRefuge {
  id: string;
  name: string;
  kind: 'Animal shelter' | 'Fairgrounds';
  lat: number;
  lon: number;
  distanceMiles: number;
}

export interface FuelStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  offRouteMiles: number;
  routeProgress: number;
}

export interface RoadClosure {
  id: string;
  route: string;
  description: string;
  type: string;
  facility: string;
  full: boolean;
  lat: number;
  lon: number;
  distanceMiles: number;
}

export interface AirSensor {
  id: string;
  name: string;
  lat: number;
  lon: number;
  pm25: number;
  aqi: number;
  distanceMiles: number;
}

export interface ThreatAssessment {
  level: ThreatLevel;
  score: number;
  label: string;
  summary: string;
}

export interface CommsWindowInfo {
  minutesEstimate: number | null;
  status: 'imminent' | 'degrading' | 'stable';
  label: string;
  detail: string;
}

export interface GuidanceInfo {
  fireToCityDeg: number | null;
  evacuationBearingDeg: number | null;
  evacuationLabel: string | null;
  evacuationTarget: [number, number] | null;
  /** Road route to the chosen destination, when routing succeeded. */
  evacuationRoute?: [number, number][];
  evacuationDestination?: string;
  evacuationVia?: string | null;
  evacuationRouteMiles?: number;
  evacuationRouteMinutes?: number;
  evacuationCrossesPlume?: boolean;
  evacuationAllExitsCompromised?: boolean;
  evacuationClosureOnRoute?: string | null;
  downwindTowardCity: boolean;
  windPushDeg: number | null;
  windPushLabel: string | null;
  plumeCone: [number, number][];
  commsWindow: CommsWindowInfo;
}

export interface AirQualityInfo {
  epaAqi: number;
  category:
    | 'Good'
    | 'Moderate'
    | 'Unhealthy for Sensitive Groups'
    | 'Unhealthy'
    | 'Very Unhealthy'
    | 'Hazardous';
  pm25: number;
  pm10: number | null;
  co: number | null;
  advice: string;
}

export interface PowerLine {
  id: string;
  owner: string;
  voltageKv: number | null;
  sub1: string | null;
  sub2: string | null;
  paths: [number, number][][];
}

export interface CommsSector {
  id: string;
  name: string;
  callsign?: string | null;
  address?: string;
  structureType?: string;
  heightMeters?: number | null;
  lat: number;
  lon: number;
  distanceToFireMiles?: number | null;
  status: 'At Risk' | 'Degraded' | 'Nominal';
  coverageRadiusMiles: number;
  source?: string;
}

export interface CommsInfo {
  corridorAddress: string;
  riskRadiusMiles: number;
  towerSource?: string;
  note: string;
  sectors: CommsSector[];
}

export interface LookupResult {
  mode: 'live' | 'demo';
  fireSource?: string | null;
  scenarioId?: string;
  scenarioLabel?: string;
  notice?: string | null;
  city: CityInfo;
  weather: WeatherInfo | null;
  airQuality: AirQualityInfo | null;
  alerts: OfficialAlert[];
  safeHavens: SafeHaven[];
  powerLines?: PowerLine[];
  fire: FireInfo | null;
  threat: ThreatAssessment;
  guidance: GuidanceInfo;
  comms: CommsInfo;
  shelters?: EvacShelter[];
  hotspots?: SatelliteHotspot[];
  animalRefuges?: AnimalRefuge[];
  fuelStops?: FuelStop[];
  roadClosures?: RoadClosure[];
  localAir?: AirSensor[];
  fireWeather?: FireWeather | null;
  alertSignup?: { county: string; label: string; url: string; official: boolean } | null;
  fireTrend?: FireTrend | null;
}

export interface FireTrend {
  freshDetections: number;
  olderDetections: number;
  activity: 'increasing' | 'steady' | 'decreasing' | null;
  shift: { miles: number; direction: string; towardYou: boolean } | null;
  daysBurning: number | null;
  avgAcresPerDay: number | null;
}

export interface FireWeatherHour {
  t: string;
  gustMph: number | null;
  windMph: number | null;
  rh: number | null;
  redFlag: boolean;
}

export interface FireWeather {
  hours: FireWeatherHour[];
  worst: FireWeatherHour | null;
  redFlagHours: number;
  source: string;
}

export interface ScenarioPreset {
  id: string;
  label: string;
  region: string;
  tag: string;
}

export interface LiveHotspot {
  id: string;
  label: string;
  fireName: string;
  acres: number | null;
  lat: number;
  lon: number;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  { id: 'paradise', label: 'Camp Fire · Paradise', region: 'Butte County, CA', tag: '2018' },
  { id: 'lahaina', label: 'Lahaina · Maui', region: 'West Maui, HI', tag: '2023' },
  { id: 'palisades', label: 'Palisades · LA', region: 'Los Angeles, CA', tag: '2025' },
];
