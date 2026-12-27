import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { getStudyById, openStudyCard, type Study } from '../../../lib/studies';

interface MatchedStudiesDrawerProps {
  title: string;
  ids: number[];
  onClose: () => void;
}

/** Drawer listing matching studies from a clicked graph mark. Clicking a study opens StudyCard. */
export function MatchedStudiesDrawer({ title, ids, onClose }: MatchedStudiesDrawerProps) {
  const [filter, setFilter] = useState('');

  const rows = useMemo(() => {
    const seen = new Set<number>();
    const list: Study[] = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const st = getStudyById(id);
      if (st) list.push(st);
    }
    const q = filter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.cite.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.task.toLowerCase().includes(q) ||
        String(s.id).includes(q)
    );
  }, [ids, filter]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="hm-overlay hm-drawer-overlay" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="hm-dialog hm-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="hmb-drawer-head">
          <div>
            <h3 className="hmb-drawer-title">{title}</h3>
            <p className="hmb-drawer-sub hm-num">{ids.length} studies</p>
          </div>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close study list">
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="hmb-drawer-search">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter matching studies"
            aria-label="Filter matching studies"
          />
        </div>

        <div className="hmb-drawer-body">
          {rows.length === 0 ? (
            <p className="hmb-drawer-empty">No matching studies for that search.</p>
          ) : (
            rows.map((study) => (
              <button
                key={study.id}
                type="button"
                className="hmb-study-row"
                onClick={() => openStudyCard(study.id)}
              >
                <div className="hmb-study-row-top">
                  <span className="hmb-study-cite">{study.cite}</span>
                  <span className="hm-num hmb-study-id">#{study.id}</span>
                </div>
                <span className="hmb-study-title">{study.title}</span>
                <div className="hmb-study-meta">
                  <span>{study.task}</span>
                  <span>{study.design}</span>
                  <span>{study.evidence}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
