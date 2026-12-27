import { ExternalLink } from 'lucide-react';
import {
  BLUEPRINT_15_NAMES,
  formatCellValue,
  type Field,
  type Study,
} from '../../lib/studies';

export type GroupTone = 'can-do' | 'tested' | 'safe' | 'neutral';

/** Segment group tone for each of the 15 blueprint positions. */
export const BLUEPRINT_TONES: Array<'can-do' | 'tested' | 'safe'> = [
  'can-do', // 0 FHIR or HL7 link
  'can-do', // 1 Consent checked in system
  'can-do', // 2 Memory beyond one call
  'can-do', // 3 Separate verifier check
  'safe',   // 4 Permissions required
  'safe',   // 5 Approval before acting
  'safe',   // 6 Path to a human
  'tested', // 7 Expert review
  'safe',   // 8 Rule built in
  'safe',   // 9 Audit trail log
  'tested', // 10 Benchmark or simulation
  'tested', // 11 Shadow mode
  'tested', // 12 Prospective data
  'tested', // 13 Pilot test
  'safe',   // 14 Maintenance addressed
];

/** Map any field in fields.json to its semantic tri-group color tone. */
export function getFieldTone(field: Field): GroupTone {
  if (field.key === 'canDoShare' || field.key === 'capabilityScore') return 'can-do';
  if (field.key === 'testedShare') return 'tested';
  if (field.key === 'safeShare' || field.key === 'assuranceScore') return 'safe';
  if (field.key === 'nineParts' || field.key === 'blueprintParts') return 'neutral';
  if (field.group === 'The tests') return 'tested';
  if (field.group === 'The safety net' || field.group === 'What went wrong') return 'safe';
  if (field.group === 'The agent' || field.group === 'The task' || field.group === 'The paper') {
    return 'can-do';
  }
  return 'neutral';
}

/** Convert zero-based column index to spreadsheet letter (0 -> A, 25 -> Z, 26 -> AA). */
export function colIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

const SCORE_MAX: Record<string, number> = {
  capabilityScore: 7,
  assuranceScore: 7,
  nineParts: 9,
  blueprintParts: 15,
};

function isShareField(key: string): boolean {
  return key === 'canDoShare' || key === 'testedShare' || key === 'safeShare';
}

export function BlueprintBarcode({
  blueprint,
  count,
  compact = false,
}: {
  blueprint: boolean[];
  count: number;
  compact?: boolean;
}) {
  return (
    <span className="hm-barcode-wrap" title={`${count} of 15 blueprint parts reported`}>
      <span className="hm-barcode" role="img" aria-label={`${count} of 15 blueprint parts reported`}>
        {BLUEPRINT_15_NAMES.map((name, idx) => {
          const on = Boolean(blueprint[idx]);
          const tone = BLUEPRINT_TONES[idx];
          return (
            <span
              key={name}
              title={`${idx + 1}. ${name}: ${on ? 'Reported' : 'Not reported'}`}
              className={`hm-barcode-seg ${on ? `on-${tone}` : ''}`}
              style={compact ? { width: 4, height: 12 } : undefined}
            />
          );
        })}
      </span>
      <span className="hm-num" style={{ fontSize: '0.74rem', fontWeight: 650 }}>
        {count}/15
      </span>
    </span>
  );
}

export function SemanticCell({
  field,
  study,
  value,
}: {
  field: Field;
  study: Study;
  value: unknown;
}) {
  const tone = getFieldTone(field);

  // Blueprint 15-segment barcode
  if (field.key === 'blueprintParts') {
    const count = typeof value === 'number' ? value : 0;
    return <BlueprintBarcode blueprint={study.blueprint} count={count} />;
  }

  // Null / undefined / empty string / empty array -> italic Not stated
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return <span className="hm-cell-not-stated">Not stated</span>;
  }

  // Booleans -> crisp semantic pill or calm Not reported
  if (field.type === 'bool' || typeof value === 'boolean') {
    if (value === true) {
      const pillTone = tone === 'neutral' ? 'can-do' : tone;
      return (
        <span className={`hm-cell-pill reported-${pillTone}`}>
          <span
            className={`hm-shape ${
              pillTone === 'can-do' ? 'circle' : pillTone === 'tested' ? 'square' : 'diamond'
            }`}
            aria-hidden="true"
            style={{ width: 6, height: 6 }}
          />
          Reported
        </span>
      );
    }
    return <span className="hm-cell-not-reported">Not reported</span>;
  }

  // Share fields (0..1) -> luminous precision percentage bar
  if (isShareField(field.key) && typeof value === 'number') {
    const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
    return (
      <span className="hm-cell-bar-wrap" title={`${pct}%`}>
        <span className="hm-cell-bar-track" aria-hidden="true">
          <span
            className={`hm-cell-bar-fill ${tone}`}
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="hm-cell-bar-val">{pct}%</span>
      </span>
    );
  }

  // Bounded score fields -> inline precision value bar
  if (field.key in SCORE_MAX && typeof value === 'number') {
    const max = SCORE_MAX[field.key];
    const pct = Math.max(0, Math.min(100, (value / max) * 100));
    return (
      <span className="hm-cell-bar-wrap" title={`${value} of ${max}`}>
        <span className="hm-cell-bar-track" aria-hidden="true">
          <span
            className={`hm-cell-bar-fill ${tone}`}
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="hm-cell-bar-val">
          {value}/{max}
        </span>
      </span>
    );
  }

  // Multi arrays -> compact pill chips
  if (Array.isArray(value)) {
    const items = value.map((v) => String(v));
    const shown = items.slice(0, 2);
    const extra = items.length - shown.length;
    return (
      <span className="hm-chip-list" title={items.join(', ')}>
        {shown.map((item) => (
          <span key={item} className="hm-mini-chip">
            {item}
          </span>
        ))}
        {extra > 0 && <span className="hm-mini-more">+{extra}</span>}
      </span>
    );
  }

  // External links
  if (field.type === 'link' && typeof value === 'string') {
    const safeUrl = /^https?:\/\//i.test(value) ? value : null;
    if (!safeUrl) return <span className="hm-cell-not-stated">Not stated</span>;
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.78rem' }}
        title={safeUrl}
      >
        Open
        <ExternalLink size={12} aria-hidden="true" />
      </a>
    );
  }

  // Numeric fields (non-score)
  if (field.type === 'num' && typeof value === 'number') {
    return <span className="hm-num">{value.toLocaleString()}</span>;
  }

  if (field.type === 'id') {
    return <span className="hm-num" style={{ color: 'var(--ink-muted)' }}>{String(value)}</span>;
  }

  const text = formatCellValue(value, field.type);
  return <span title={text}>{text}</span>;
}

function toneCssColor(tone: GroupTone): string {
  if (tone === 'can-do') return 'var(--can-do)';
  if (tone === 'tested') return 'var(--tested)';
  if (tone === 'safe') return 'var(--safe)';
  return 'var(--ink-muted)';
}

/** Tiny inline SVG distribution chart rendered inside every visible column header. */
export function HeaderMicroChart({
  field,
  rows,
}: {
  field: Field;
  rows: Study[];
}) {
  const total = rows.length;
  const color = toneCssColor(getFieldTone(field));

  if (total === 0) {
    return (
      <div className="hm-micro-chart" aria-hidden="true">
        <svg width="54" height="14" viewBox="0 0 54 14">
          <rect x="0" y="9" width="54" height="4" rx="2" fill="var(--border)" />
        </svg>
        <span className="hm-micro-meta">0</span>
      </div>
    );
  }

  // Boolean -> proportional fill bar showing % Reported
  if (field.type === 'bool') {
    let yes = 0;
    for (const r of rows) {
      if (r[field.key] === true) yes += 1;
    }
    const pct = Math.round((yes / total) * 100);
    const barW = Math.round((yes / total) * 52);
    return (
      <div className="hm-micro-chart" aria-hidden="true" title={`${yes} of ${total} reported (${pct}%)`}>
        <svg width="52" height="10" viewBox="0 0 52 10">
          <rect x="0" y="2" width="52" height="6" rx="3" fill="var(--border)" opacity="0.55" />
          {barW > 0 && <rect x="0" y="2" width={barW} height="6" rx="3" fill={color} />}
        </svg>
        <span className="hm-micro-meta">{pct}%</span>
      </div>
    );
  }

  // Numeric -> 6-bin mini histogram
  if (field.type === 'num') {
    const nums: number[] = [];
    for (const r of rows) {
      const v = r[field.key];
      if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
    }
    if (nums.length === 0) {
      return (
        <div className="hm-micro-chart" aria-hidden="true">
          <svg width="52" height="14" viewBox="0 0 52 14">
            <rect x="0" y="10" width="52" height="3" rx="1.5" fill="var(--border)" />
          </svg>
          <span className="hm-micro-meta">0%</span>
        </div>
      );
    }
    const min = isShareField(field.key) ? 0 : Math.min(...nums);
    const max = isShareField(field.key)
      ? 1
      : field.key in SCORE_MAX
        ? SCORE_MAX[field.key]
        : Math.max(...nums);
    const bins = [0, 0, 0, 0, 0, 0];
    const span = max - min || 1;
    for (const v of nums) {
      const idx = Math.min(5, Math.max(0, Math.floor(((v - min) / span) * 6)));
      bins[idx] += 1;
    }
    const peak = Math.max(...bins, 1);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const label = isShareField(field.key)
      ? `${Math.round(mean * 100)}%`
      : mean >= 100
        ? Math.round(mean).toLocaleString()
        : mean.toFixed(1);

    return (
      <div className="hm-micro-chart" aria-hidden="true" title={`Mean ${label} across ${nums.length} stated`}>
        <svg width="52" height="14" viewBox="0 0 52 14">
          {bins.map((count, i) => {
            const h = count === 0 ? 1.5 : Math.max(2.5, Math.round((count / peak) * 13));
            return (
              <rect
                key={i}
                x={i * 9}
                y={14 - h}
                width="7"
                height={h}
                rx="1.5"
                fill={count === 0 ? 'var(--border)' : color}
                opacity={count === 0 ? 0.5 : 0.9}
              />
            );
          })}
        </svg>
        <span className="hm-micro-meta">{label}</span>
      </div>
    );
  }

  // Cat / multi -> top 5 value frequency bars
  if (field.type === 'cat' || field.type === 'multi') {
    const freq = new Map<string, number>();
    let stated = 0;
    for (const r of rows) {
      const v = r[field.key];
      if (Array.isArray(v)) {
        if (v.length > 0) stated += 1;
        for (const item of v) {
          const k = String(item);
          freq.set(k, (freq.get(k) ?? 0) + 1);
        }
      } else if (v !== null && v !== undefined && String(v).trim() !== '') {
        stated += 1;
        const k = String(v);
        freq.set(k, (freq.get(k) ?? 0) + 1);
      }
    }
    const sorted = [...freq.values()].sort((a, b) => b - a).slice(0, 5);
    const peak = Math.max(...sorted, 1);
    while (sorted.length < 5) sorted.push(0);
    return (
      <div
        className="hm-micro-chart"
        aria-hidden="true"
        title={`${freq.size} values, ${stated} of ${total} stated`}
      >
        <svg width="46" height="14" viewBox="0 0 46 14">
          {sorted.map((c, i) => {
            const h = c === 0 ? 1.5 : Math.max(2.5, Math.round((c / peak) * 13));
            return (
              <rect
                key={i}
                x={i * 9.5}
                y={14 - h}
                width="7"
                height={h}
                rx="1.5"
                fill={c === 0 ? 'var(--border)' : color}
                opacity={c === 0 ? 0.45 : 0.85}
              />
            );
          })}
        </svg>
        <span className="hm-micro-meta">{freq.size}v</span>
      </div>
    );
  }

  // id / text / link -> fill rate bar
  let stated = 0;
  for (const r of rows) {
    const v = r[field.key];
    if (v !== null && v !== undefined && String(v).trim() !== '') stated += 1;
  }
  const pct = Math.round((stated / total) * 100);
  const barW = Math.round((stated / total) * 52);
  return (
    <div className="hm-micro-chart" aria-hidden="true" title={`${stated} of ${total} stated (${pct}%)`}>
      <svg width="52" height="10" viewBox="0 0 52 10">
        <rect x="0" y="2" width="52" height="6" rx="3" fill="var(--border)" opacity="0.55" />
        {barW > 0 && <rect x="0" y="2" width={barW} height="6" rx="3" fill="var(--ink-muted)" />}
      </svg>
      <span className="hm-micro-meta">{pct}%</span>
    </div>
  );
}
