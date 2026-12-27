import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const worldPath = resolve(root, 'public/geo/world_110m.json');
const studiesPath = resolve(root, 'src/data/studies.json');
const outPath = resolve(root, 'src/lib/globeSnapshot.json');

const world = JSON.parse(readFileSync(worldPath, 'utf8'));
const studies = JSON.parse(readFileSync(studiesPath, 'utf8'));
const places = JSON.parse(readFileSync(resolve(root, 'src/lib/studyCities.json'), 'utf8'));

// Center of each country. Only for studies that do not state a city.
const COORDS = {
  USA: [39.8, -98.6],
  China: [35.9, 104.2],
  UK: [54.0, -2.5],
  India: [22.3, 79.0],
  Germany: [51.1, 10.4],
  Italy: [42.8, 12.6],
  Canada: [56.1, -106.3],
  Singapore: [1.35, 103.82],
  'South Korea': [36.5, 127.9],
  Ireland: [53.2, -8.1],
  Australia: [-25.6, 134.3],
  France: [46.6, 2.5],
  Finland: [64.5, 26.3],
  Pakistan: [30.4, 69.3],
  UAE: [24.0, 54.3],
  Morocco: [31.8, -6.3],
  Switzerland: [46.8, 8.2],
  Japan: [36.5, 138.2],
  'Hong Kong': [22.32, 114.17],
  Turkiye: [39.0, 35.5],
  Taiwan: [23.7, 121.0],
  Sweden: [62.9, 16.7],
  Spain: [40.4, -3.5],
  Luxembourg: [49.8, 6.1],
  Ukraine: [49.0, 31.4],
  Portugal: [39.7, -8.0],
  Vietnam: [16.6, 106.3],
  Tunisia: [34.1, 9.6],
  Greece: [39.5, 22.6],
  Thailand: [15.2, 101.0],
  Netherlands: [52.3, 5.7],
  Poland: [52.1, 19.4],
  Israel: [31.5, 34.9],
  Brazil: [-10.8, -53.1],
  'New Zealand': [-41.8, 172.8],
};

const DISPLAY_NAMES = {
  USA: 'United States',
  UK: 'United Kingdom',
  UAE: 'United Arab Emirates',
};

// Decode TopoJSON arcs into [lon, lat] rings
const { scale, translate } = world.transform;
const decodedArcs = world.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
});

function stitchRing(arcIndices) {
  const ring = [];
  for (const idx of arcIndices) {
    const pts = idx >= 0 ? decodedArcs[idx] : [...decodedArcs[~idx]].reverse();
    for (let i = ring.length > 0 ? 1 : 0; i < pts.length; i++) {
      ring.push(pts[i]);
    }
  }
  return ring;
}

const polygons = [];
for (const geom of world.objects.countries.geometries) {
  if (geom.id === 'ATA') continue;
  if (geom.type === 'Polygon') {
    polygons.push(geom.arcs.map(stitchRing));
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.arcs) {
      polygons.push(poly.map(stitchRing));
    }
  }
}

function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function computeBbox(ring) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLon, minLat, maxLon, maxLat];
}

const polyWithBounds = polygons.map((rings) => ({
  rings,
  bbox: computeBbox(rings[0]),
}));

function isLand(lon, lat) {
  for (const poly of polyWithBounds) {
    const [minLon, minLat, maxLon, maxLat] = poly.bbox;
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) continue;
    if (!pointInRing(lon, lat, poly.rings[0])) continue;
    let inHole = false;
    for (let h = 1; h < poly.rings.length; h++) {
      if (pointInRing(lon, lat, poly.rings[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

// Uniform spherical lattice sampled against real world country outlines
const dots = [];
const latStep = 2.6;
for (let lat = -56; lat <= 78; lat += latStep) {
  const cosLat = Math.max(0.22, Math.cos((lat * Math.PI) / 180));
  const lonStep = latStep / cosLat;
  const rowOffset = ((Math.round((lat + 56) / latStep) % 2) * lonStep) / 2;
  for (let lon = -180 + rowOffset; lon < 180; lon += lonStep) {
    if (isLand(lon, lat)) {
      dots.push(Math.round(lat * 2) / 2, Math.round(lon * 2) / 2);
    }
  }
}

// Aggregate all 32 study locations directly from data/studies.json
const hubMap = new Map();
const arcCounts = new Map();

for (const s of studies) {
  const countries = Array.isArray(s.countries) ? s.countries.filter(Boolean) : [];
  for (const c of countries) {
    if (!hubMap.has(c)) {
      hubMap.set(c, {
        id: c,
        name: DISPLAY_NAMES[c] || c,
        count: 0,
        canDoSum: 0,
        testedSum: 0,
        safeSum: 0,
        realData: 0,
        prospective: 0,
        humanRoute: 0,
        acts: 0,
        tasks: new Map(),
      });
    }
    const h = hubMap.get(c);
    h.count += 1;
    h.canDoSum += Number(s.canDoShare || 0);
    h.testedSum += Number(s.testedShare || 0);
    h.safeSum += Number(s.safeShare || 0);
    if (s.realData) h.realData += 1;
    if (s.prospective) h.prospective += 1;
    if (s.pathToHuman) h.humanRoute += 1;
    if (s.acts) h.acts += 1;
    if (s.task) h.tasks.set(s.task, (h.tasks.get(s.task) || 0) + 1);
  }
  for (let i = 0; i < countries.length; i++) {
    for (let j = i + 1; j < countries.length; j++) {
      const pair = [countries[i], countries[j]].sort().join('||');
      arcCounts.set(pair, (arcCounts.get(pair) || 0) + 1);
    }
  }
}

// One mark for each city of a first author, and one for each country with studies that state no city
const cityRows = places.cities.map((c) => ({ ...c, count: c.studies.length }));
for (const c of new Set(places.countryOnly.map((x) => x.country))) {
  const n = places.countryOnly.filter((x) => x.country === c).length;
  cityRows.push({ city: '', country: c, lat: COORDS[c][0], lon: COORDS[c][1], count: n });
}
const D = Math.PI / 180;
function middleOf(country) {
  let x = 0, y = 0, z = 0;
  for (const c of cityRows.filter((r) => r.country === country)) {
    x += c.count * Math.cos(c.lat * D) * Math.cos(c.lon * D);
    y += c.count * Math.cos(c.lat * D) * Math.sin(c.lon * D);
    z += c.count * Math.sin(c.lat * D);
  }
  if (!x && !y && !z) return COORDS[country];
  return [Math.atan2(z, Math.hypot(x, y)) / D, Math.atan2(y, x) / D].map((v) => Math.round(v * 100) / 100);
}

const hubs = [...hubMap.values()]
  .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
  .map((h) => {
    const coord = middleOf(h.id);
    if (!coord) throw new Error(`Missing coordinates for country: ${h.id}`);
    const topTaskEntry = [...h.tasks.entries()].sort((a, b) => b[1] - a[1])[0] || ['Not stated', 0];
    return {
      id: h.id,
      name: h.name,
      lat: coord[0],
      lon: coord[1],
      count: h.count,
      canDoPct: Math.round((h.canDoSum / h.count) * 100),
      testedPct: Math.round((h.testedSum / h.count) * 100),
      safePct: Math.round((h.safeSum / h.count) * 100),
      topTask: topTaskEntry[0],
      topTaskCount: topTaskEntry[1],
      realDataCount: h.realData,
      prospectiveCount: h.prospective,
      humanRouteCount: h.humanRoute,
      actsCount: h.acts,
    };
  });

const idxById = new Map(hubs.map((h, i) => [h.id, i]));
const arcs = [...arcCounts.entries()]
  .map(([pair, weight]) => {
    const [a, b] = pair.split('||');
    return [idxById.get(a), idxById.get(b), weight];
  })
  .sort((a, b) => b[2] - a[2]);

const cities = cityRows
  .filter((c) => idxById.has(c.country))
  .map((c) => [c.city, idxById.get(c.country), c.lat, c.lon, c.count])
  .sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]));

const snapshot = {
  hubs,
  cities,
  arcs,
  dotCount: dots.length / 2,
  dots,
};

writeFileSync(outPath, JSON.stringify(snapshot), 'utf8');
console.log(
  `Wrote globeSnapshot.json: ${hubs.length} hubs, ${arcs.length} arcs, ${dots.length / 2} land dots (${JSON.stringify(snapshot).length} bytes)`
);
