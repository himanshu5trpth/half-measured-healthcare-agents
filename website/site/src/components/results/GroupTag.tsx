import type { GroupKey } from '../../lib/studies';

const META: Record<GroupKey, { cls: string; shape: string; label: string }> = {
  canDo: { cls: 'can-do', shape: 'circle', label: 'Can do' },
  tested: { cls: 'tested', shape: 'square', label: 'Tested' },
  safe: { cls: 'safe', shape: 'diamond', label: 'Safe' },
};

export default function GroupTag({
  group,
  extra,
}: {
  group: GroupKey;
  extra?: string;
}) {
  const m = META[group];
  return (
    <span className={`hm-group-badge ${m.cls}`}>
      <span className={`hm-shape ${m.shape}`} aria-hidden="true" />
      <span>{extra ? `${m.label}: ${extra}` : m.label}</span>
    </span>
  );
}
