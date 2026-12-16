import { useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getChecklist, toggleChecklist, type ChecklistKey } from '../../db/coach';
import type { Profile } from '../../db/types';
import { CREATINE_G, proteinRange, SLEEP_H } from '../../domain/nutrition';
import { waterLiters } from '../../domain/coach';
import { IconCheck } from '../../components/Icons';
import { formatKg, isoDay } from '../../lib/dates';

export function Checklist({ profile, focusCreatine }: { profile: Profile; focusCreatine: boolean }) {
  const today = isoDay();
  const c = useLiveQuery(() => getChecklist(profile.id, today), [profile.id, today]);
  const creatineRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusCreatine && c && creatineRef.current) {
      creatineRef.current.scrollIntoView({ block: 'center' });
      creatineRef.current.focus({ preventScroll: true });
    }
  }, [focusCreatine, c]);
  if (!c) return null;
  const prot = proteinRange(profile.weightKg);
  const rows: { key: ChecklistKey; label: string; hint: string }[] = [
    { key: 'creatine', label: 'Créatine', hint: `${CREATINE_G.min} à ${CREATINE_G.max} g` },
    { key: 'protein', label: 'Protéines', hint: `${prot.min} à ${prot.max} g sur la journée` },
    { key: 'water', label: 'Eau', hint: `environ ${formatKg(waterLiters(profile.weightKg))} L` },
    { key: 'sleep', label: 'Sommeil', hint: `${SLEEP_H.min} à ${SLEEP_H.max} h cette nuit` },
  ];
  const done = rows.filter((r) => c[r.key]).length;

  return (
    <section className="co-section" aria-labelledby="co-check">
      <div className="co-head">
        <h2 id="co-check" className="eyebrow">Check-list du jour</h2>
        <p className="muted num co-count">{done}/4</p>
      </div>
      <ul className="co-checks">
        {rows.map((r) => (
          <li key={r.key}>
            <button
              ref={r.key === 'creatine' ? creatineRef : undefined}
              id={`check-${r.key}`}
              className={`co-check${focusCreatine && r.key === 'creatine' ? ' co-check-focus' : ''}`}
              role="checkbox" aria-checked={c[r.key]}
              onClick={() => void toggleChecklist(profile.id, r.key, !c[r.key], today)}
            >
              <span className="co-box" aria-hidden="true">{c[r.key] && <IconCheck />}</span>
              <span className="co-check-text"><span className="co-check-label">{r.label}</span><span className="muted">{r.hint}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
