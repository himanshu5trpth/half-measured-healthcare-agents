import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { getFieldDisplayLabel, getGroupedPlottableFields } from '../../../lib/builder';
import type { Mode } from '../../../lib/mode';

interface SearchableSelectProps {
  label: string;
  value: string | null;
  onChange: (key: string | null) => void;
  mode: Mode;
  placeholder?: string;
  allowClear?: boolean;
  helperText?: string;
}

const TYPE_BADGE: Record<string, string> = {
  cat: 'Category',
  multi: 'List',
  bool: 'Yes/No',
  num: 'Number',
};

/** Accessible searchable grouped column selector covering all 70 plottable fields. */
export function SearchableSelect({
  label,
  value,
  onChange,
  mode,
  placeholder = 'None',
  allowClear = true,
  helperText,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const labelId = useId();
  const triggerId = useId();

  const grouped = useMemo(() => getGroupedPlottableFields(), []);

  const selectedField = useMemo(() => {
    if (!value) return null;
    for (const g of grouped) {
      const hit = g.fields.find((f) => f.key === value);
      if (hit) return hit;
    }
    return null;
  }, [grouped, value]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return grouped;
    return grouped
      .map((g) => ({
        group: g.group,
        fields: g.fields.filter(
          (f) =>
            f.simple.toLowerCase().includes(q) ||
            f.label.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            g.group.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.fields.length > 0);
  }, [grouped, query]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  return (
    <div className="hmb-select" ref={rootRef}>
      <span id={labelId} className="hmb-field-label">
        {label}
      </span>
      <div className="hmb-select-trigger-row">
        <button
          id={triggerId}
          type="button"
          className="hmb-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={`${labelId} ${triggerId}`}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={selectedField ? 'hmb-select-val' : 'hmb-select-placeholder'}>
            {selectedField ? getFieldDisplayLabel(selectedField, mode) : placeholder}
          </span>
          {selectedField && (
            <span className="hmb-type-tag">{TYPE_BADGE[selectedField.type] ?? selectedField.type}</span>
          )}
          <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className={open ? 'hmb-rot' : ''} />
        </button>
        {allowClear && value && (
          <button
            type="button"
            className="hmb-select-clear"
            aria-label={`Clear ${label}`}
            onClick={() => onChange(null)}
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {helperText && <span className="hmb-field-help">{helperText}</span>}

      {open && (
        <div className="hmb-select-pop" role="dialog" aria-label={`Choose ${label} column`}>
          <div className="hmb-select-search">
            <Search size={14} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 70 columns"
              aria-label={`Search ${label} columns`}
            />
          </div>
          <div className="hmb-select-list" role="listbox" id={listId}>
            {allowClear && (
              <button
                type="button"
                role="option"
                aria-selected={value === null}
                className={`hmb-select-opt ${value === null ? 'is-selected' : ''}`}
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                <span>{placeholder}</span>
              </button>
            )}
            {filteredGroups.length === 0 ? (
              <div className="hmb-select-empty">No matching columns.</div>
            ) : (
              filteredGroups.map((g) => (
                <div key={g.group} className="hmb-select-group">
                  <div className="hmb-select-group-head">{g.group}</div>
                  {g.fields.map((f) => {
                    const selected = f.key === value;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`hmb-select-opt ${selected ? 'is-selected' : ''}`}
                        onClick={() => {
                          onChange(f.key);
                          setOpen(false);
                        }}
                      >
                        <span className="hmb-select-opt-name">{getFieldDisplayLabel(f, mode)}</span>
                        <span className="hmb-type-tag">{TYPE_BADGE[f.type] ?? f.type}</span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
