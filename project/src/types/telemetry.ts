export type ThreatLevel = 'critical' | 'high' | 'moderate' | 'clear';

export interface CityInfo {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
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
  downwindTowardCity: boolean;
  windPushDeg: number | null;
  windPushLabel: string | null;
  plumeCone: [number, number][];
  commsWindow: CommsWindowInfo;
}

export interface CommsSector {
  id: string;
  name: string;
  lat: number;
  lon: number;
  status: 'At Risk' | 'Degraded' | 'Nominal';
  coverageRadiusMiles: number;
}

export interface CommsInfo {
  corridorAddress: string;
  riskRadiusMiles: number;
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
  fire: FireInfo | null;
  threat: ThreatAssessment;
  guidance: GuidanceInfo;
  comms: CommsInfo;
}

export interface ScenarioPreset {
  id: string;
  label: string;
  region: string;
  tag: string;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  { id: 'paradise', label: 'Paradise, CA', region: 'Camp Fire 2018', tag: '2018' },
  { id: 'palisades', label: 'Pacific Palisades', region: 'Santa Ana Corridor', tag: 'Sim' },
  { id: 'lahaina', label: 'Lahaina, HI', region: 'West Maui 2023', tag: '2023' },
  { id: 'redding', label: 'Redding, CA', region: 'Shasta / Hwy 299', tag: 'Sim' },
];
