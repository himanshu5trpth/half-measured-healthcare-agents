import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Globe2, Pause, Play } from 'lucide-react';
import {
  DEG2RAD,
  FEATURED_HUBS,
  GLOBE_ARCS,
  GLOBE_CITIES,
  GLOBE_CITY_COUNT,
  GLOBE_DOTS,
  GLOBE_HUBS,
  formatCityLine,
  formatHubMetricLine,
  latLonToUnitVec,
  shortestLonDelta,
  slerpArcUnitVecs,
} from '../../lib/globeData';

function useLocalIsDark(): boolean {
  const [isDark, setIsDark] = useState(false);
  const useIsoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
  useIsoLayout(() => {
    const sync = () => setIsDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('hm-theme-change', sync);
    return () => {
      obs.disconnect();
      window.removeEventListener('hm-theme-change', sync);
    };
  }, []);
  return isDark;
}

interface PrecomputedArc {
  fromIdx: number;
  toIdx: number;
  weight: number;
  points: Array<[number, number, number]>;
  alt: number;
  phase: number;
}

// Precompute spherical unit vectors once at module load for silky-smooth 60fps rotation
const DOT_VECS: Array<[number, number, number]> = (() => {
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i < GLOBE_DOTS.length; i += 2) {
    out.push(latLonToUnitVec(GLOBE_DOTS[i], GLOBE_DOTS[i + 1]));
  }
  return out;
})();

const HUB_VECS: Array<[number, number, number]> = GLOBE_HUBS.map((h) =>
  latLonToUnitVec(h.lat, h.lon)
);

const CITY_VECS: Array<[number, number, number]> = GLOBE_CITIES.map((c) => latLonToUnitVec(c[2], c[3]));
const MAX_CITY_COUNT = Math.max(1, ...GLOBE_CITIES.map((c) => c[4]));

// Arcs link countries, so each end sits on the city with the most studies there
const ARC_END_VECS = GLOBE_HUBS.map((_, hi) => {
  const ci = GLOBE_CITIES.findIndex((c) => c[1] === hi && c[0]);
  return ci >= 0 ? CITY_VECS[ci] : HUB_VECS[hi];
});

// Country names in a fixed order, so that a name never changes its place in the queue
const LABEL_HUBS = GLOBE_HUBS.map((_, hi) => hi)
  .filter((hi) => GLOBE_HUBS[hi].count >= 5)
  .sort((a, b) => GLOBE_HUBS[b].count - GLOBE_HUBS[a].count);
const TOP_CITIES = GLOBE_HUBS.map((_, hi) =>
  GLOBE_CITIES.map((_c, ci) => ci)
    .filter((ci) => GLOBE_CITIES[ci][1] === hi && GLOBE_CITIES[ci][0])
    .slice(0, 3)
);
const DEPTH_STEPS = 8;

// Grid lines: four parallels and twelve meridians
const GRATICULE_LINES: Array<Array<[number, number, number]>> = [-30, 0, 30, 60].map((lat) => {
  const ring: Array<[number, number, number]> = [];
  for (let lon = -180; lon <= 180; lon += 10) ring.push(latLonToUnitVec(lat, lon));
  return ring;
});
for (let lon = -180; lon < 180; lon += 30) {
  const mer: Array<[number, number, number]> = [];
  for (let lat = -76; lat <= 76; lat += 8) mer.push(latLonToUnitVec(lat, lon));
  GRATICULE_LINES.push(mer);
}

const PRECOMPUTED_ARCS: PrecomputedArc[] = GLOBE_ARCS.map(([a, b, weight], i) => {
  const va = ARC_END_VECS[a];
  const vb = ARC_END_VECS[b];
  const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const angle = Math.acos(dot);
  const alt = 0.08 + Math.min(0.32, (angle / Math.PI) * 0.36);
  return {
    fromIdx: a,
    toIdx: b,
    weight,
    points: slerpArcUnitVecs(va, vb, 26),
    alt,
    phase: (i * 0.173) % 1,
  };
});

export function HomeGlobeCanvas({
  activeHubId,
  pinnedHubId,
  paused,
  allowMotionOverride = false,
  reducedMotion = false,
  onSelectFrontHub,
  onPinHub,
  onClearPin,
}: {
  activeHubId: string;
  pinnedHubId: string | null;
  paused: boolean;
  allowMotionOverride?: boolean;
  reducedMotion?: boolean;
  onSelectFrontHub: (hubId: string) => void;
  onPinHub: (hubId: string) => void;
  onClearPin?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDark = useLocalIsDark();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const activeHubIdRef = useRef(activeHubId);
  activeHubIdRef.current = activeHubId;

  const pinnedHubIdRef = useRef(pinnedHubId);
  pinnedHubIdRef.current = pinnedHubId;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const allowMotionOverrideRef = useRef(allowMotionOverride);
  allowMotionOverrideRef.current = allowMotionOverride;

  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const onSelectFrontHubRef = useRef(onSelectFrontHub);
  onSelectFrontHubRef.current = onSelectFrontHub;

  const onPinHubRef = useRef(onPinHub);
  onPinHubRef.current = onPinHub;

  const onClearPinRef = useRef(onClearPin);
  onClearPinRef.current = onClearPin;

  // Motion & drag-inertia state
  const rotLonRef = useRef(-38);
  const tiltLatRef = useRef(22);
  const velLonRef = useRef(0);
  const velLatRef = useRef(0);
  const draggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastSwitchRef = useRef(0);
  const screenHubsRef = useRef<Array<{ id: string; ci: number; x: number; y: number }>>([]);
  const hoverCityRef = useRef(-1);
  const wakeLoopRef = useRef<() => void>(() => {});
  const [draggingUi, setDraggingUi] = useState(false);

  useEffect(() => {
    wakeLoopRef.current();
  }, [activeHubId, pinnedHubId, paused, allowMotionOverride, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 680;
    let height = 560;
    let dpr = 1;
    let rafId = 0;
    let visible = true;
    let hidden = document.hidden;
    let lastTime = performance.now();

    // Halo, sphere and rim never change while the globe turns, so they are drawn once
    const backdrop = document.createElement('canvas');
    let cachedDark: boolean | null = null;
    // A name tag is drawn once as a picture. Drawing the text again in each frame makes
    // Edge and Firefox snap the letters to pixels while the box glides, and the tag shakes.
    const tagCache = new Map<string, { img: HTMLCanvasElement; w: number; h: number }>();
    const tagAlpha = new Map<string, number>();
    const shownCities = new Set<number>();
    let radius = 220;
    let cx = 340;
    let cy = 280;

    const hasReducedMotion = () =>
      reducedMotionRef.current && !allowMotionOverrideRef.current;

    const shouldKeepSpinning = () => {
      if (draggingRef.current) return true;
      if (Math.abs(velLonRef.current) > 0.1 || Math.abs(velLatRef.current) > 0.05) return true;
      for (const a of tagAlpha.values()) if (a > 0 && a < 1) return true;
      const pinned = pinnedHubIdRef.current;
      const pinnedHub = pinned ? GLOBE_HUBS.find((h) => h.id === pinned) : null;
      if (pinnedHub) {
        const targetLat = Math.max(-18, Math.min(36, pinnedHub.lat * 0.46 + 8));
        if (
          Math.abs(shortestLonDelta(rotLonRef.current, pinnedHub.lon)) > 0.15 ||
          Math.abs(targetLat - tiltLatRef.current) > 0.15
        ) {
          return true;
        }
      }
      if (!pausedRef.current && (!reducedMotionRef.current || allowMotionOverrideRef.current)) {
        return true;
      }
      return false;
    };

    const ensureBackdrop = (dark: boolean) => {
      if (cachedDark === dark) return;
      cachedDark = dark;
      tagCache.clear();

      cx = width * 0.5;
      cy = height * 0.54;
      // The highest arcs rise to 1.4 times the radius, and they stay inside the pane
      radius = Math.max(90, Math.min(width * 0.37, height * 0.375));

      backdrop.width = canvas.width;
      backdrop.height = canvas.height;
      const b = backdrop.getContext('2d')!;
      b.setTransform(dpr, 0, 0, dpr, 0, 0);

      const halo = b.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.32);
      const sphere = b.createRadialGradient(cx - radius * 0.34, cy - radius * 0.34, radius * 0.06, cx, cy, radius);
      if (dark) {
        halo.addColorStop(0, 'rgba(92, 160, 255, 0.30)');
        halo.addColorStop(0.55, 'rgba(56, 114, 214, 0.14)');
        halo.addColorStop(1, 'rgba(7, 13, 24, 0)');
        sphere.addColorStop(0, '#214785');
        sphere.addColorStop(0.5, '#0F2547');
        sphere.addColorStop(1, '#071122');
      } else {
        halo.addColorStop(0, 'rgba(24, 88, 184, 0.17)');
        halo.addColorStop(0.55, 'rgba(24, 88, 184, 0.06)');
        halo.addColorStop(1, 'rgba(244, 247, 250, 0)');
        sphere.addColorStop(0, '#FFFFFF');
        sphere.addColorStop(0.52, '#E2EDF9');
        sphere.addColorStop(1, '#C1D6EE');
      }
      b.fillStyle = halo;
      b.fillRect(0, 0, width, height);
      b.fillStyle = sphere;
      b.strokeStyle = dark ? 'rgba(130, 184, 255, 0.50)' : 'rgba(24, 88, 184, 0.30)';
      b.lineWidth = dark ? 1.8 : 1.4;
      b.beginPath();
      b.arc(cx, cy, radius, 0, Math.PI * 2);
      b.fill();
      b.stroke();
    };

    const getTag = (text: string, kind: 'country' | 'active' | 'city', dark: boolean) => {
      const key = `${kind}|${text}`;
      const hit = tagCache.get(key);
      if (hit) return hit;
      const img = document.createElement('canvas');
      const t = img.getContext('2d')!;
      const size = kind === 'city' ? 10.5 : 11.5;
      const font = `${kind === 'city' ? 560 : 650} ${size}px "Public Sans Variable", "Public Sans", system-ui, sans-serif`;
      t.font = font;
      const h = kind === 'city' ? 18 : 21;
      const w = Math.ceil(t.measureText(text).width) + 16;
      // Twice the screen sharpness, so the tag stays crisp between two pixels
      const k = dpr * 2;
      img.width = Math.round((w + 2) * k);
      img.height = Math.round((h + 2) * k);
      t.setTransform(k, 0, 0, k, k, k);
      t.beginPath();
      if (typeof t.roundRect === 'function') t.roundRect(0, 0, w, h, h / 2);
      else t.rect(0, 0, w, h);
      if (kind === 'active') t.fillStyle = dark ? '#5A3212' : '#FDF0E5';
      else t.fillStyle = dark ? '#0D182A' : '#FFFFFF';
      t.fill();
      if (kind === 'country') t.strokeStyle = dark ? 'rgba(92, 160, 255, 0.55)' : 'rgba(24, 88, 184, 0.35)';
      else t.strokeStyle = dark ? '#F29B58' : 'rgba(180, 87, 20, 0.88)';
      t.lineWidth = kind === 'active' ? 1.4 : 1;
      t.stroke();
      t.fillStyle = dark ? '#F4F8FD' : '#0E1A2B';
      t.font = font;
      t.textBaseline = 'middle';
      t.fillText(text, 8, h / 2 + 0.5);
      const made = { img, w, h };
      tagCache.set(key, made);
      return made;
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(260, Math.round(rect.width));
      height = Math.max(260, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cachedDark = null;
    };

    const drawFrame = (nowMs: number) => {
      const dark = isDarkRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;
      ensureBackdrop(dark);

      const pinned = pinnedHubIdRef.current;
      const pinnedHub = pinned ? GLOBE_HUBS.find((h) => h.id === pinned) : null;

      const reduceVisuals = hasReducedMotion();

      if (!draggingRef.current) {
        if (Math.abs(velLonRef.current) > 0.1 || Math.abs(velLatRef.current) > 0.05) {
          rotLonRef.current = (rotLonRef.current + velLonRef.current * dt) % 360;
          tiltLatRef.current = Math.max(-35, Math.min(48, tiltLatRef.current + velLatRef.current * dt));
          const damp = Math.exp(-3.4 * dt);
          velLonRef.current *= damp;
          velLatRef.current *= damp;
          if (Math.abs(velLonRef.current) <= 0.1) velLonRef.current = 0;
          if (Math.abs(velLatRef.current) <= 0.05) velLatRef.current = 0;
        } else if (pinnedHub) {
          const deltaLon = shortestLonDelta(rotLonRef.current, pinnedHub.lon);
          const targetLat = Math.max(-18, Math.min(36, pinnedHub.lat * 0.46 + 8));
          const deltaLat = targetLat - tiltLatRef.current;
          if (Math.abs(deltaLon) <= 0.15 && Math.abs(deltaLat) <= 0.15) {
            rotLonRef.current = pinnedHub.lon;
            tiltLatRef.current = targetLat;
          } else {
            const easeLon = 1 - Math.exp(-5.0 * dt);
            rotLonRef.current = (rotLonRef.current + deltaLon * easeLon) % 360;
            tiltLatRef.current += deltaLat * (1 - Math.exp(-4.4 * dt));
          }
        } else if (!pausedRef.current && (!reducedMotionRef.current || allowMotionOverrideRef.current)) {
          // Silky continuous rotation (~9.5 deg/s)
          rotLonRef.current = (rotLonRef.current + dt * 9.5) % 360;
          tiltLatRef.current += (22 - tiltLatRef.current) * (1 - Math.exp(-1.4 * dt));
        }
      }

      const rotLonRad = rotLonRef.current * DEG2RAD;
      const tiltLatRad = tiltLatRef.current * DEG2RAD;
      const isCompact = width < 440;

      const cosY = Math.cos(-rotLonRad);
      const sinY = Math.sin(-rotLonRad);
      const cosX = Math.cos(tiltLatRad);
      const sinX = Math.sin(tiltLatRad);
      // Turned x, y and depth of a point, in shared numbers so that no frame leaves garbage behind
      let rx = 0;
      let ry = 0;
      let rz = 0;
      const turn = (v: [number, number, number]) => {
        rx = v[0] * cosY + v[2] * sinY;
        const z1 = v[2] * cosY - v[0] * sinY;
        ry = v[1] * cosX - z1 * sinX;
        rz = v[1] * sinX + z1 * cosX;
      };

      // 1. Halo, sphere and rim
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(backdrop, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 2. Grid lines
      ctx.strokeStyle = dark ? 'rgba(122, 166, 232, 0.12)' : 'rgba(24, 88, 184, 0.09)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (const line of GRATICULE_LINES) {
        let started = false;
        for (const u of line) {
          turn(u);
          if (rz <= 0) {
            started = false;
          } else if (started) {
            ctx.lineTo(cx + rx * radius, cy - ry * radius);
          } else {
            ctx.moveTo(cx + rx * radius, cy - ry * radius);
            started = true;
          }
        }
      }
      ctx.stroke();

      // 3. Land dots, one path for each step of depth
      const baseDotR = isCompact ? 1.05 : 1.45;
      const front: number[][] = Array.from({ length: DEPTH_STEPS }, () => []);
      ctx.fillStyle = dark ? 'rgba(92, 160, 255, 0.08)' : 'rgba(24, 88, 184, 0.05)';
      for (const v of DOT_VECS) {
        turn(v);
        if (rz <= -0.22) continue;
        const px = cx + rx * radius;
        const py = cy - ry * radius;
        if (rz < 0) ctx.fillRect(px - 0.75, py - 0.75, 1.5, 1.5);
        else front[Math.min(DEPTH_STEPS - 1, Math.floor(rz * DEPTH_STEPS))].push(px, py);
      }
      front.forEach((xy, step) => {
        const z = (step + 0.5) / DEPTH_STEPS;
        const depth = 0.3 + z * 0.7;
        const r = baseDotR * (0.72 + z * 0.42);
        ctx.fillStyle = dark
          ? `rgba(176, 214, 255, ${(depth * 0.84).toFixed(2)})`
          : `rgba(24, 88, 184, ${(depth * 0.48).toFixed(2)})`;
        ctx.beginPath();
        for (let i = 0; i < xy.length; i += 2) {
          ctx.moveTo(xy[i] + r, xy[i + 1]);
          ctx.arc(xy[i], xy[i + 1], r, 0, Math.PI * 2);
        }
        ctx.fill();
      });

      // 4. Co-author arcs with travelling light points
      const activeId = activeHubIdRef.current;
      const activeIdx = GLOBE_HUBS.findIndex((h) => h.id === activeId);
      const tPulseBase = reduceVisuals ? 0 : nowMs * 0.00018;

      for (let ai = 0; ai < PRECOMPUTED_ARCS.length; ai++) {
        const arc = PRECOMPUTED_ARCS[ai];
        const touchesActive = arc.fromIdx === activeIdx || arc.toIdx === activeIdx;
        const major = arc.weight >= 2 || touchesActive;
        const last = arc.points.length - 1;
        const pFrac = (tPulseBase * (0.75 + (ai % 5) * 0.14) + arc.phase) % 1;
        const pulseAt = !reduceVisuals && (major || ai < 14) ? pFrac * last : -1;
        let pulseX = NaN;
        let pulseY = NaN;
        let prevX = 0;
        let prevY = 0;
        let penDown = false;

        ctx.beginPath();
        for (let pi = 0; pi <= last; pi++) {
          const elev = 1 + Math.sin((pi / last) * Math.PI) * arc.alt;
          turn(arc.points[pi]);
          if (rz < 0 && Math.hypot(rx, ry) * elev < 1) {
            penDown = false;
            continue;
          }
          const x = cx + rx * radius * elev;
          const y = cy - ry * radius * elev;
          if (penDown) {
            ctx.lineTo(x, y);
            const t = pulseAt - (pi - 1);
            if (t >= 0 && t < 1) {
              pulseX = prevX + (x - prevX) * t;
              pulseY = prevY + (y - prevY) * t;
            }
          } else {
            ctx.moveTo(x, y);
            penDown = true;
          }
          prevX = x;
          prevY = y;
        }
        if (dark) {
          ctx.strokeStyle = touchesActive
            ? 'rgba(242, 155, 88, 0.90)'
            : major
              ? 'rgba(244, 138, 178, 0.58)'
              : 'rgba(92, 160, 255, 0.24)';
        } else {
          ctx.strokeStyle = touchesActive
            ? 'rgba(180, 87, 20, 0.80)'
            : major
              ? 'rgba(11, 122, 104, 0.44)'
              : 'rgba(24, 88, 184, 0.20)';
        }
        ctx.lineWidth = touchesActive ? 1.9 : arc.weight >= 3 ? 1.55 : 0.95;
        ctx.stroke();

        if (!Number.isNaN(pulseX)) {
          if (dark) ctx.fillStyle = touchesActive ? '#FFE0B8' : '#FFC0DC';
          else ctx.fillStyle = touchesActive ? '#D96B1F' : '#0B7A68';
          ctx.beginPath();
          ctx.arc(pulseX, pulseY, touchesActive ? 3 : 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. One light beam for each city of the author institutions
      const hitList: Array<{ id: string; ci: number; x: number; y: number }> = [];
      const maxPillar = Math.min(46, radius * 0.22);
      const cityXY = new Map<number, [number, number, number]>();
      ctx.lineCap = 'round';
      for (const lit of [false, true]) {
        const tips: number[] = [];
        const bases: number[] = [];
        ctx.beginPath();
        for (let ci = 0; ci < GLOBE_CITIES.length; ci++) {
          const [, hi, , , count] = GLOBE_CITIES[ci];
          if ((hi === activeIdx) !== lit) continue;
          turn(CITY_VECS[ci]);
          if (rz <= 0.04) continue;
          const bx = cx + rx * radius;
          const by = cy - ry * radius;
          const rise = 1 + (4 + Math.sqrt(count / MAX_CITY_COUNT) * maxPillar) / radius;
          const tx = cx + rx * radius * rise;
          const ty = cy - ry * radius * rise;
          ctx.moveTo(bx, by);
          ctx.lineTo(tx, ty);
          bases.push(bx, by);
          tips.push(tx, ty, count);
          cityXY.set(ci, [tx, ty, rz]);
          hitList.push({ id: GLOBE_HUBS[hi].id, ci, x: tx, y: ty }, { id: GLOBE_HUBS[hi].id, ci, x: bx, y: by });
        }
        if (dark) ctx.strokeStyle = lit ? 'rgba(242, 155, 88, 0.80)' : 'rgba(53, 201, 176, 0.62)';
        else ctx.strokeStyle = lit ? 'rgba(180, 87, 20, 0.70)' : 'rgba(11, 122, 104, 0.52)';
        ctx.lineWidth = lit ? 2 : 1.4;
        ctx.stroke();
        if (dark) ctx.fillStyle = lit ? '#F29B58' : '#A0CDFF';
        else ctx.fillStyle = lit ? '#B45714' : '#1858B8';
        ctx.beginPath();
        for (let i = 0; i < bases.length; i += 2) {
          ctx.moveTo(bases[i] + 1.5, bases[i + 1]);
          ctx.arc(bases[i], bases[i + 1], 1.5, 0, Math.PI * 2);
        }
        ctx.fill();
        if (dark) ctx.fillStyle = lit ? '#FFE1BD' : '#8EF2DF';
        else ctx.fillStyle = lit ? '#D96B1F' : '#0B7A68';
        ctx.beginPath();
        for (let i = 0; i < tips.length; i += 3) {
          const r = 1.4 + Math.sqrt(tips[i + 2] / MAX_CITY_COUNT) * (lit ? 2.6 : 1.9);
          ctx.moveTo(tips[i] + r, tips[i + 1]);
          ctx.arc(tips[i], tips[i + 1], r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      screenHubsRef.current = hitList;

      // 6. The country in front lights up by itself
      if (!pinned && !pausedRef.current && !draggingRef.current && nowMs - lastSwitchRef.current > 3200) {
        let best = '';
        let bestScore = -Infinity;
        for (const hi of LABEL_HUBS) {
          turn(HUB_VECS[hi]);
          if (rz <= 0.04) continue;
          const score = rz * 1.4 - Math.abs(rx) * 0.35 + Math.log(GLOBE_HUBS[hi].count + 1) * 0.08;
          if (score > bestScore) {
            bestScore = score;
            best = GLOBE_HUBS[hi].id;
          }
        }
        if (best && best !== activeId) {
          lastSwitchRef.current = nowMs;
          onSelectFrontHubRef.current(best);
        }
      }

      // 7. Name tags. Each keeps its place next to its point and fades in and out
      const placed: number[][] = [];
      const drawTag = (
        key: string,
        text: string,
        kind: 'country' | 'active' | 'city',
        x: number,
        y: number,
        wanted: boolean
      ) => {
        const tag = getTag(text, kind, dark);
        const lx = Math.max(4, Math.min(width - tag.w - 4, kind === 'city' ? x + 7 : x - tag.w / 2));
        const ly = Math.max(4, Math.min(height - tag.h - 4, y - (kind === 'city' ? tag.h / 2 : tag.h + 20)));
        const free =
          wanted &&
          !placed.some(
            (p) => lx < p[0] + p[2] + 5 && lx + tag.w + 5 > p[0] && ly < p[1] + p[3] + 4 && ly + tag.h + 4 > p[1]
          );
        if (free) placed.push([lx, ly, tag.w, tag.h]);
        const before = tagAlpha.get(key) ?? 0;
        const step = reduceVisuals ? 1 : dt * 4;
        const alpha = free ? Math.min(1, before + step) : Math.max(0, before - step);
        tagAlpha.set(key, alpha);
        if (alpha <= 0) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(tag.img, lx - 0.5, ly - 0.5, tag.w + 1, tag.h + 1);
        ctx.globalAlpha = 1;
      };

      if (!isCompact) {
        const hover = hoverCityRef.current;
        const hoverAt = cityXY.get(hover);
        if (hoverAt) {
          const [city, hi, , , count] = GLOBE_CITIES[hover];
          tagAlpha.set('hover', 1);
          drawTag('hover', `${city || GLOBE_HUBS[hi].name} · ${count}`, 'city', hoverAt[0], hoverAt[1], true);
        }
        for (const hi of LABEL_HUBS) {
          const hub = GLOBE_HUBS[hi];
          turn(HUB_VECS[hi]);
          drawTag(
            hub.id,
            `${hub.id} · ${hub.count}`,
            hi === activeIdx ? 'active' : 'country',
            cx + rx * radius,
            cy - ry * radius,
            rz > 0.3
          );
        }
        // Cities of the country before stay in the list until they have faded out
        const top = TOP_CITIES[activeIdx] ?? [];
        top.forEach((ci) => shownCities.add(ci));
        for (const ci of shownCities) {
          const at = cityXY.get(ci);
          if (!at || (!top.includes(ci) && !tagAlpha.get(`city-${ci}`))) {
            tagAlpha.delete(`city-${ci}`);
            shownCities.delete(ci);
            continue;
          }
          if (ci === hover) continue;
          const [city, , , , count] = GLOBE_CITIES[ci];
          drawTag(`city-${ci}`, `${city} · ${count}`, 'city', at[0], at[1], at[2] > 0.35 && top.includes(ci));
        }
      }
    };

    const loop = (nowMs: number) => {
      if (!visible || hidden) {
        rafId = 0;
        return;
      }
      drawFrame(nowMs);
      if (shouldKeepSpinning()) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!visible || hidden) return;
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    };

    wakeLoopRef.current = () => {
      if (!visible || hidden) return;
      lastTime = performance.now();
      drawFrame(lastTime);
      if (shouldKeepSpinning()) {
        startLoop();
      }
    };

    resize();
    drawFrame(performance.now());
    if (shouldKeepSpinning()) startLoop();

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
          drawFrame(performance.now());
        })
      : null;
    ro?.observe(host);

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            visible = entries.some((e) => e.isIntersecting);
            if (visible) {
              lastTime = performance.now();
              drawFrame(lastTime);
              if (shouldKeepSpinning()) startLoop();
            } else if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
            }
          },
          { rootMargin: '60px' }
        )
      : null;
    io?.observe(host);

    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!hidden && visible) {
        lastTime = performance.now();
        drawFrame(lastTime);
        if (shouldKeepSpinning()) startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onTheme = () => drawFrame(performance.now());
    window.addEventListener('hm-theme-change', onTheme);
    const themeObs = new MutationObserver(() => drawFrame(performance.now()));
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      wakeLoopRef.current = () => {};
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('hm-theme-change', onTheme);
      themeObs.disconnect();
    };
  }, []);

  const nearestCity = (px: number, py: number, reach: number) => {
    let best: { id: string; ci: number; d: number } | null = null;
    for (const h of screenHubsRef.current) {
      const d = Math.hypot(h.x - px, h.y - py);
      if (d < reach && (!best || d < best.d)) best = { id: h.id, ci: h.ci, d };
    }
    return best;
  };

  const handlePointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    draggingRef.current = true;
    setDraggingUi(true);
    velLonRef.current = 0;
    velLatRef.current = 0;
    dragStartRef.current = { x: ev.clientX, y: ev.clientY, moved: false };
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore pointer capture failures
    }
    wakeLoopRef.current();
  };

  const handlePointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || !dragStartRef.current) {
      const rect = ev.currentTarget.getBoundingClientRect();
      const near = nearestCity(ev.clientX - rect.left, ev.clientY - rect.top, 12);
      const next = near ? near.ci : -1;
      if (next !== hoverCityRef.current) {
        hoverCityRef.current = next;
        wakeLoopRef.current();
      }
      return;
    }
    const dx = ev.clientX - dragStartRef.current.x;
    const dy = ev.clientY - dragStartRef.current.y;
    if (!dragStartRef.current.moved && Math.hypot(dx, dy) > 4) {
      dragStartRef.current.moved = true;
      onClearPinRef.current?.();
    }
    dragStartRef.current.x = ev.clientX;
    dragStartRef.current.y = ev.clientY;

    // Spin directly under the cursor
    rotLonRef.current = (rotLonRef.current - dx * 0.38) % 360;
    tiltLatRef.current = Math.max(-35, Math.min(48, tiltLatRef.current + dy * 0.25));
    velLonRef.current = -dx * 16;
    velLatRef.current = dy * 10;
    wakeLoopRef.current();
  };

  const handlePointerUp = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    draggingRef.current = false;
    setDraggingUi(false);
    dragStartRef.current = null;
    try {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
    if (start && !start.moved) {
      // Click directly on a globe beacon to pin that country
      const rect = ev.currentTarget.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const nearest = nearestCity(px, py, 22);
      if (nearest) {
        velLonRef.current = 0;
        velLatRef.current = 0;
        onPinHubRef.current(nearest.id);
      }
    }
    wakeLoopRef.current();
  };

  const hintText =
    paused && reducedMotion && !allowMotionOverride
      ? 'Drag to spin · Click a city · Press Play to rotate'
      : 'Drag to spin · Click a city';

  return (
    <div
      ref={containerRef}
      className={`hm-globe-pane${draggingUi ? ' is-dragging' : ''}`}
      data-testid="home-globe-bg"
    >
      <canvas
        ref={canvasRef}
        className="hm-globe-canvas"
        role="img"
        aria-label="Turning globe with the home city of 147 studies, by first author, and lines between countries that wrote a study together. Drag to spin or use the country buttons above."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          hoverCityRef.current = -1;
        }}
      />
      <span className="hm-globe-drag-hint">
        {GLOBE_CITY_COUNT} cities of first authors · {hintText}
      </span>
    </div>
  );
}

export function HomeGlobeCallout({
  activeHubId,
  pinnedHubId,
  paused,
  onSelectHub,
  onTogglePause,
}: {
  activeHubId: string;
  pinnedHubId: string | null;
  paused: boolean;
  onSelectHub: (hubId: string) => void;
  onTogglePause: () => void;
}) {
  const hub = useMemo(
    () => GLOBE_HUBS.find((h) => h.id === activeHubId) ?? GLOBE_HUBS[0],
    [activeHubId]
  );

  return (
    <div
      className="hm-globe-callout"
      role="region"
      aria-label="Global research locations highlighted on the rotating globe"
      data-testid="home-globe-callout"
    >
      <div className="hm-globe-callout-main">
        <span className="hm-globe-badge">
          <Globe2 size={13} strokeWidth={2.2} aria-hidden="true" />
          <span className="hm-globe-live-dot" aria-hidden="true" />
          <span>{hub.name}</span>
          <strong className="hm-num">{hub.count} of 147</strong>
        </span>

        <span className="hm-globe-metrics" aria-live="polite">
          <span>{formatHubMetricLine(hub)}</span>
          <span>{formatCityLine(hub.id)}</span>
        </span>

        <div className="hm-globe-mini-shares" aria-label={`Reported shares for ${hub.name}`}>
          <span className="hm-globe-share can-do">
            <span className="hm-shape circle" aria-hidden="true" />
            <span>Can do</span>
            <span className="hm-num">{hub.canDoPct}%</span>
          </span>
          <span className="hm-globe-share tested">
            <span className="hm-shape square" aria-hidden="true" />
            <span>Tested</span>
            <span className="hm-num">{hub.testedPct}%</span>
          </span>
          <span className="hm-globe-share safe">
            <span className="hm-shape diamond" aria-hidden="true" />
            <span>Safe</span>
            <span className="hm-num">{hub.safePct}%</span>
          </span>
        </div>

        <button
          type="button"
          className="hm-globe-pause-btn"
          onClick={onTogglePause}
          aria-pressed={paused}
          aria-label={paused ? 'Resume globe rotation' : 'Pause globe rotation'}
          title={paused ? 'Resume globe rotation' : 'Pause globe rotation'}
        >
          {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
        </button>
      </div>

      <div className="hm-globe-hub-strip" role="group" aria-label="Pin a country on the globe">
        {FEATURED_HUBS.map((item) => {
          const isActive = item.id === activeHubId;
          const isPinned = item.id === pinnedHubId;
          return (
            <button
              key={item.id}
              type="button"
              className={`hm-globe-hub-pill ${isActive ? 'is-active' : ''} ${isPinned ? 'is-pinned' : ''}`}
              aria-pressed={isActive}
              onClick={() => onSelectHub(item.id)}
              data-testid={`globe-hub-${item.id.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <span>{item.id}</span>
              <span className="hm-num">{item.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
