import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getStudyById, openStudyCard, type Study } from '../../lib/studies';

export interface StudyListProps {
  title: string;
  studyIds: number[];
  onClose: () => void;
}

export default function StudyList({ title, studyIds, onClose }: StudyListProps) {
  const uniqueIds = [...new Set(studyIds)];
  const rows = uniqueIds
    .map((id) => getStudyById(id))
    .filter((s): s is Study => Boolean(s))
    .sort((a, b) => b.year - a.year || a.cite.localeCompare(b.cite));

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="hm-overlay hm-drawer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="hm-dialog hm-drawer">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'grid', gap: 4 }}>
            <h3 style={{ fontSize: '1.1rem' }}>{title}</h3>
            <span className="hm-num" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {rows.length} {rows.length === 1 ? 'study' : 'studies'}
            </span>
          </div>
          <button
            type="button"
            className="hm-icon-btn"
            aria-label="Close study list"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: '12px 16px', display: 'grid', gap: 8 }}>
          {rows.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem', padding: '12px 4px' }}>
              No individual study records match this selection.
            </p>
          ) : (
            rows.map((study) => (
              <button
                key={study.id}
                type="button"
                onClick={() => openStudyCard(study.id)}
                className="hm-card"
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '12px 14px',
                  display: 'grid',
                  gap: 6,
                  cursor: 'pointer',
                  borderColor: 'var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>
                    {study.cite}
                  </strong>
                  <span
                    className="hm-num"
                    style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}
                  >
                    ID {study.id} | {study.year}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                  {study.task} | {study.evidence}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
