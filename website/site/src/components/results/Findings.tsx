import { useState } from 'react';
import resultsContent from '../../content-in/results.json';
import BalanceSculpture from './BalanceSculpture';
import StudyList from './StudyList';

export default function Findings() {
  const [picked, setPicked] = useState<{ title: string; ids: number[] } | null>(null);

  return (
    <>
      <BalanceSculpture onPickStudies={(title, ids) => setPicked({ title, ids })} />
      {picked && (
        <StudyList
          title={picked.title}
          studyIds={picked.ids}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}

export { resultsContent };
