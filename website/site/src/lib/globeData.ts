import snapshotRaw from './globeSnapshot.json';

export interface GlobeHub {
  id: string;
  name: string;
  lat: number;
  lon: number;
  count: number;
  canDoPct: number;
  testedPct: number;
  safePct: number;
  topTask: string;
  topTaskCount: number;
  realDataCount: number;
  prospectiveCount: number;
  humanRouteCount: number;
  actsCount: number;
}

export type GlobeArc = [number, number, number];

/** City name (empty when the study states only a country), hub index, latitude, longitude, studies */
export type GlobeCity = [string, number, number, number, number];

interface GlobeSnapshot {
  hubs: GlobeHub[];
  cities: GlobeCity[];
  arcs: GlobeArc[];
  dotCount: number;
  dots: number[];
}

const snapshot = snapshotRaw as GlobeSnapshot;

export const GLOBE_HUBS: GlobeHub[] = snapshot.hubs;
export const GLOBE_CITIES: GlobeCity[] = snapshot.cities;
export const GLOBE_CITY_COUNT = GLOBE_CITIES.filter((c) => c[0]).length;
export const GLOBE_ARCS: GlobeArc[] = snapshot.arcs;
export const GLOBE_DOTS: number[] = snapshot.dots;
export const GLOBE_DOT_COUNT: number = snapshot.dotCount;

export const FEATURED_HUB_IDS = [
  'USA',
  'China',
  'UK',
  'India',
  'Germany',
  'Singapore',
  'South Korea',
  'Canada',
] as const;

export const FEATURED_HUBS: GlobeHub[] = FEATURED_HUB_IDS.map((id) =>
  GLOBE_HUBS.find((h) => h.id === id)
).filter((h): h is GlobeHub => Boolean(h));

export const DEG2RAD = Math.PI / 180;

export function latLonToUnitVec(latDeg: number, lonDeg: number): [number, number, number] {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.sin(lon), Math.sin(lat), cosLat * Math.cos(lon)];
}

export function slerpArcUnitVecs(
  a: [number, number, number],
  b: [number, number, number],
  segments = 28
): Array<[number, number, number]> {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let x: number;
    let y: number;
    let z: number;
    if (sinOmega < 1e-4) {
      x = a[0] + (b[0] - a[0]) * t;
      y = a[1] + (b[1] - a[1]) * t;
      z = a[2] + (b[2] - a[2]) * t;
    } else {
      const s0 = Math.sin((1 - t) * omega) / sinOmega;
      const s1 = Math.sin(t * omega) / sinOmega;
      x = a[0] * s0 + b[0] * s1;
      y = a[1] * s0 + b[1] * s1;
      z = a[2] * s0 + b[2] * s1;
    }
    const len = Math.hypot(x, y, z) || 1;
    out.push([x / len, y / len, z / len]);
  }
  return out;
}

export function shortestLonDelta(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

export function formatHubMetricLine(hub: GlobeHub): string {
  const parts: string[] = [];
  parts.push(`Top: ${hub.topTask} (${hub.topTaskCount})`);
  if (hub.realDataCount > 0) parts.push(`Real data: ${hub.realDataCount}`);
  if (hub.humanRouteCount > 0) parts.push(`Path to a human: ${hub.humanRouteCount}`);
  if (hub.prospectiveCount > 0) parts.push(`Prospective: ${hub.prospectiveCount}`);
  return parts.join(' · ');
}

export function formatCityLine(hubId: string): string {
  const hi = GLOBE_HUBS.findIndex((h) => h.id === hubId);
  const cities = GLOBE_CITIES.filter((c) => c[1] === hi && c[0]);
  if (cities.length === 0) return 'First author works in another country';
  const names = cities.slice(0, 3).map((c) => (c[4] > 1 ? `${c[0]} (${c[4]})` : c[0]));
  const rest = cities.length - names.length;
  return `First authors: ${names.join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`;
}
