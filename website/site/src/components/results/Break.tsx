import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import {
  ABILITY_OPTIONS,
  PAPER_DEFAULT_ABILITIES,
  PAPER_DEFAULT_TESTS,
  TEST_OPTIONS,
  allPartCombinations,
} from '../../lib/graph';
import { studies } from '../../lib/studies';
import GroupTag from './GroupTag';

function labelOf(key: string): string {
  return (
    ABILITY_OPTIONS.find((o) => o.key === key)?.label ??
    TEST_OPTIONS.find((o) => o.key === key)?.label ??
    key
  );
}

function sameSelection(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((item) => b.includes(item));
}

export default function Break() {
  const summary = useMemo(() => allPartCombinations(studies), []);
  const nonAheadList = useMemo(
    () => summary.combinations.filter((c) => !c.ahead),
    [summary]
  );

  const [abilities, setAbilities] = useState<string[]>(PAPER_DEFAULT_ABILITIES);
  const [tests, setTests] = useState<string[]>(PAPER_DEFAULT_TESTS);
  const [nonAheadCursor, setNonAheadCursor] = useState(0);

  const activeCombo = useMemo(() => {
    return (
      summary.combinations.find(
        (c) => sameSelection(c.abilities, abilities) && sameSelection(c.tests, tests)
      ) ?? summary.combinations.find((c) => c.isDefault)!
    );
  }, [summary, abilities, tests]);

  const toggleKey = (
    current: string[],
    setCurrent: (next: string[]) => void,
    key: string
  ) => {
    if (current.includes(key)) {
      if (current.length <= 1) return;
      setCurrent(current.filter((k) => k !== key));
      return;
    }
    if (current.length < 3) {
      setCurrent([...current, key]);
      return;
    }
    setCurrent([...current.slice(1), key]);
  };

  const pickOneOfSixteen = () => {
    if (!nonAheadList.length) return;
    const target = nonAheadList[nonAheadCursor % nonAheadList.length];
    setAbilities(target.abilities);
    setTests(target.tests);
    setNonAheadCursor((n) => (n + 1) % nonAheadList.length);
  };

  const resetDefault = () => {
    setAbilities(PAPER_DEFAULT_ABILITIES);
    setTests(PAPER_DEFAULT_TESTS);
  };

  const aPct = Math.round(activeCombo.abilityShare * 100);
  const tPct = Math.round(activeCombo.testShare * 100);
  const gapPts = Math.round(activeCombo.lead * 100);

  return (
    <div className="hm-card" style={{ padding: 'clamp(18px, 3vw, 28px)', display: 'grid', gap: 22 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div style={{ display: 'grid', gap: 6 }}>
          <span className="res-pill-count hm-num" style={{ width: 'fit-content' }}>
            {summary.aheadCount} of {summary.total} choices keep abilities ahead
          </span>
          <h2 style={{ fontSize: 'var(--text-2xl)' }}>Try to break this result</h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.96rem', maxWidth: '62ch' }}>
            Pick any three of seven abilities and any three of six forms of testing.
            Each dot in the grid represents one of the 700 choices.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="hm-btn hm-btn-sm"
            onClick={pickOneOfSixteen}
          >
            <Search size={14} aria-hidden="true" />
            <span>Find one of the {summary.nonAheadCount}</span>
          </button>
          <button
            type="button"
            className="hm-btn hm-btn-sm"
            onClick={resetDefault}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset to paper choice</span>
          </button>
        </div>
      </div>

      <div className="res-break-grid">
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <GroupTag group="canDo" extra={`${abilities.length} of 3 selected`} />
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Click to swap
              </span>
            </div>
            <div className="res-chip-row" role="group" aria-label="Choose three of seven abilities">
              {ABILITY_OPTIONS.map((opt) => {
                const pressed = abilities.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={pressed}
                    className="res-chip can-do"
                    onClick={() => toggleKey(abilities, setAbilities, opt.key)}
                  >
                    <span className="hm-shape circle" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <GroupTag group="tested" extra={`${tests.length} of 3 selected`} />
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Click to swap
              </span>
            </div>
            <div className="res-chip-row" role="group" aria-label="Choose three of six forms of testing">
              {TEST_OPTIONS.map((opt) => {
                const pressed = tests.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={pressed}
                    className="res-chip tested"
                    onClick={() => toggleKey(tests, setTests, opt.key)}
                  >
                    <span className="hm-shape square" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="res-subpanel"
            style={{
              background: activeCombo.ahead ? 'var(--well)' : 'var(--safe-tint)',
              borderColor: activeCombo.ahead ? 'var(--border)' : 'var(--safe-border)',
            }}
            aria-live="polite"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ fontSize: '0.96rem', color: 'var(--ink)' }}>
                {activeCombo.ahead
                  ? 'Abilities lead testing'
                  : gapPts === 0
                    ? 'Abilities and testing tie'
                    : 'Testing leads abilities'}
              </strong>
              <span
                className="hm-num"
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: activeCombo.ahead ? 'var(--can-do)' : 'var(--safe-ink)',
                }}
              >
                {gapPts > 0 ? `+${gapPts}` : gapPts} pts
              </span>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span>Abilities ({abilities.map(labelOf).join(', ')})</span>
                  <strong className="hm-num" style={{ color: 'var(--can-do)' }}>
                    {aPct}%
                  </strong>
                </div>
                <div style={{ height: 14, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(2, activeCombo.abilityShare * 100)}%`,
                      height: '100%',
                      background: 'var(--can-do)',
                      borderRadius: 999,
                      transition: 'width 260ms var(--ease-spring)',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                  <span>Testing ({tests.map(labelOf).join(', ')})</span>
                  <strong className="hm-num" style={{ color: 'var(--tested)' }}>
                    {tPct}%
                  </strong>
                </div>
                <div style={{ height: 14, borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(2, activeCombo.testShare * 100)}%`,
                      height: '100%',
                      background: 'var(--tested)',
                      borderRadius: 999,
                      transition: 'width 260ms var(--ease-spring)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Choice {activeCombo.index + 1} of {summary.total}
              {activeCombo.isDefault ? ' (paper default choice)' : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 650, color: 'var(--ink)' }}>
              All 700 choices (35 ability triples by 20 test triples)
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--can-do)', opacity: 0.7 }} />
                684 ahead
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--safe)' }} />
                16 tie or behind
              </span>
            </div>
          </div>

          <div className="res-dot-matrix-scroll">
            <div
              className="res-dot-matrix"
              role="group"
              aria-label="Matrix of all 700 part combinations"
            >
              {summary.combinations.map((combo) => {
                const isActive = combo.index === activeCombo.index;
                const diff = Math.round(combo.lead * 100);
                const tip = `${combo.abilities.map(labelOf).join(' + ')} vs ${combo.tests.map(labelOf).join(' + ')}: ${diff > 0 ? `+${diff}` : diff} pts`;
                return (
                  <button
                    key={combo.index}
                    type="button"
                    className="res-matrix-dot"
                    data-ahead={String(combo.ahead)}
                    data-active={String(isActive)}
                    data-default={String(combo.isDefault)}
                    title={tip}
                    aria-label={tip}
                    onClick={() => {
                      setAbilities(combo.abilities);
                      setTests(combo.tests);
                    }}
                  />
                );
              })}
            </div>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            Rows are 35 choices of three abilities. Columns are 20 choices of three tests.
            Click any cell to inspect its scores.
          </p>
        </div>
      </div>
    </div>
  );
}
