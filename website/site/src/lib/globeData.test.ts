import { describe, expect, it } from 'vitest';
import {
  FEATURED_HUBS,
  GLOBE_ARCS,
  GLOBE_CITIES,
  GLOBE_DOT_COUNT,
  GLOBE_HUBS,
  formatCityLine,
  formatHubMetricLine,
  latLonToUnitVec,
  shortestLonDelta,
} from './globeData';

describe('globeData', () => {
  it('contains all 35 exact study countries/regions and 50 collaboration arcs', () => {
    expect(GLOBE_HUBS.length).toBe(35);
    expect(GLOBE_ARCS.length).toBe(50);
    expect(GLOBE_DOT_COUNT).toBeGreaterThan(1200);
    expect(FEATURED_HUBS.length).toBe(8);
  });

  it('matches known headline country counts from the 147 studies', () => {
    const byId = new Map(GLOBE_HUBS.map((h) => [h.id, h]));
    expect(byId.get('USA')?.count).toBe(80);
    expect(byId.get('China')?.count).toBe(36);
    expect(byId.get('UK')?.count).toBe(11);
    expect(byId.get('Singapore')?.count).toBe(6);
    expect(byId.get('Hong Kong')?.count).toBe(5);
    expect(formatHubMetricLine(byId.get('USA')!)).toMatch(/Top: Diagnosis \(18\)/);
  });

  it('puts every city on the map under a known country', () => {
    expect(GLOBE_CITIES.reduce((sum, c) => sum + c[4], 0)).toBe(147);
    for (const [, hub, lat, lon, count] of GLOBE_CITIES) {
      expect(GLOBE_HUBS[hub]).toBeDefined();
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
      expect(count).toBeGreaterThan(0);
    }
    expect(formatCityLine('USA')).toMatch(/^First authors: Boston \(5\)/);
    expect(formatCityLine('Japan')).toMatch(/another country/);
  });

  it('produces unit-length vectors', () => {
    const v = latLonToUnitVec(35.9, 104.2);
    expect(Math.hypot(v[0], v[1], v[2])).toBeCloseTo(1, 5);
  });

  it('computes shortest longitude wrap delta correctly', () => {
    expect(shortestLonDelta(170, -170)).toBeCloseTo(20, 5);
    expect(shortestLonDelta(-170, 170)).toBeCloseTo(-20, 5);
    expect(shortestLonDelta(-40, 10)).toBeCloseTo(50, 5);
  });
});
