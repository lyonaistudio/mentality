import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { applyAdvice, loadAdvice } from '../../db/coach';
import type { ProfileId } from '../../db/types';
import type { Advice } from '../../domain/coach';
import { Sheet } from '../../components/Sheet';
import { db } from '../../db/schema';

export function AdviceList({ profileId }: { profileId: ProfileId }) {
  // Recalculé dès qu'une séance, une pesée ou un MMA change.
  const advice = useLiveQuery(async () => {
    await Promise.all([db.sets.count(), db.bodyMetrics.count(), db.mma.count(), db.meta.count(), db.checklist.count()]);
    return loadAdvice(profileId);
  }, [profileId]);
  const [confirm, setConfirm] = useState<Advice | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (!advice) return null;

  return (
    <section className="co-section" aria-labelledby="co-adv">
      <h2 id="co-adv" className="eyebrow">Ce que te dit le coach</h2>
      {advice.length === 0 ? (
        <p className="co-calm">Rien à corriger pour l’instant : continue comme ça. Le coach réagit à tes séances, tes pesées et ton MMA.</p>
      ) : (
        <ul className="co-advice">
          {advice.map((a) => (
            <li key={a.id} className={`co-adv co-adv-${a.tone}`}>
              <p className="co-adv-title">{a.title}</p>
              <p className="co-adv-body">{a.body}</p>
              {a.action && <button className="btn btn-quiet" onClick={() => setConfirm(a)}>{a.action.label}</button>}
            </li>
          ))}
        </ul>
      )}
      {done && <p className="muted co-note" role="status">{done}</p>}
      {confirm?.action && (
        <Sheet title={confirm.action.label} onClose={() => setConfirm(null)}>
          <p className="co-sheet-text">
            {confirm.action.kind === 'deload'
              ? 'Cette semaine devient la semaine allégée : moitié des séries sur chaque exercice. Le cycle de 7 semaines repart ensuite.'
              : confirm.action.kind === 'kcal-plus'
                ? 'Ton objectif de calories augmente de 150 kcal par jour. Le coach attendra 3 semaines avant de juger la balance.'
                : 'Ton objectif de calories baisse de 150 kcal par jour. Le coach attendra 3 semaines avant de juger la balance.'}
          </p>
          <button className="btn btn-primary" onClick={async () => {
            await applyAdvice(profileId, confirm.action!.kind);
            setDone(confirm.action!.kind === 'deload' ? 'Semaine allégée activée.' : 'Objectif de calories mis à jour.');
            setConfirm(null);
          }}>Confirmer</button>
          <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Annuler</button>
        </Sheet>
      )}
    </section>
  );
}
