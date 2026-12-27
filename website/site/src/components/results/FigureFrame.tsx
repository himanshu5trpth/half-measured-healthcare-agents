import { useEffect, useState, type ReactNode } from 'react';
import { Image as ImageIcon, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { withBase } from '../../lib/base';

export interface FigureFrameProps {
  id: string;
  number: string;
  title: string;
  caption: string;
  countLabel?: string;
  note?: ReactNode;
  controls?: ReactNode;
  children: ReactNode;
}

export default function FigureFrame({
  id,
  number,
  title,
  caption,
  countLabel,
  note,
  controls,
  children,
}: FigureFrameProps) {
  const [openOriginal, setOpenOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!openOriginal) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setOpenOriginal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openOriginal]);

  const originalSrc = withBase(`figures/${id}.svg`);

  return (
    <article id={`fig-${id}`} className="res-figure-card">
      <div className="res-figure-head">
        <div style={{ display: 'grid', gap: 6, minWidth: 0, flex: '1 1 280px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span className="res-figure-num">{number}</span>
            {countLabel && <span className="res-pill-count">{countLabel}</span>}
          </div>
          <h3 style={{ fontSize: '1.22rem', lineHeight: 1.2 }}>{title}</h3>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem', maxWidth: '64ch' }}>
            {caption}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {controls}
          <button
            type="button"
            className="hm-btn hm-btn-sm"
            onClick={() => {
              setZoom(1);
              setOpenOriginal(true);
            }}
          >
            <ImageIcon size={14} aria-hidden="true" />
            <span>Original figure</span>
          </button>
        </div>
      </div>

      <div className="res-figure-body">
        {note && <div className="res-note">{note}</div>}
        {children}
      </div>

      {openOriginal && (
        <div
          className="res-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Original figure: ${number} ${title}`}
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) setOpenOriginal(false);
          }}
        >
          <div className="res-modal-dialog">
            <div className="res-modal-head">
              <div style={{ display: 'grid', gap: 2 }}>
                <strong style={{ fontSize: '1rem' }}>
                  {number}: {title}
                </strong>
                <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{caption}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="hm-icon-btn"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span className="hm-num" style={{ minWidth: 46, textAlign: 'center', fontSize: '0.8rem' }}>
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  className="hm-icon-btn"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="hm-icon-btn"
                  aria-label="Reset zoom"
                  onClick={() => setZoom(1)}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="hm-icon-btn"
                  aria-label="Close original figure"
                  onClick={() => setOpenOriginal(false)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="res-modal-canvas">
              <img
                src={originalSrc}
                alt={`Original paper figure ${number}: ${title}`}
                style={{
                  width: `${zoom * 100}%`,
                  maxWidth: zoom === 1 ? '100%' : 'none',
                  height: 'auto',
                  display: 'block',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
