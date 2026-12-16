import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { getExerciseHistory, getStep } from '../../db/session';
import { exerciseInfo } from '../../data/exercises';
import { summarize } from '../../domain/summary';
import { formatKg } from '../../lib/dates';
import { useActiveProfile } from '../../lib/profile';
import { BarLoad } from '../../components/BarLoad';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

export function SummaryView({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const profile = useActiveProfile();
  const data = useLiveQuery(async () => {
    const session = await db.sessions.get(sessionId);
    if (!session) return null;
    const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
    const results = await Promise.all(session.plan.map(async (p) => {
      const info = exerciseInfo(p.exerciseId);
      const [history, step, fb] = await Promise.all([
        getExerciseHistory(session.profileId, p.exerciseId, sessionId),
        getStep(session.profileId, p.exerciseId),
        db.exerciseFeedback.get([sessionId, p.exerciseId]),
      ]);
      const mine = sets.filter((s) => s.exerciseId === p.exerciseId).sort((a, b) => a.setIndex - b.setIndex);
      return {
        exerciseId: p.exerciseId, name: info.name, perHand: info.equipment === 'haltères',
        target: { sets: p.sets, repMin: p.repMin, repMax: p.repMax, bodyPart: info.bodyPart, step },
        sets: mine.map((s) => ({ kg: s.kg, reps: s.reps })),
        ...(fb ? { rir: fb.rir } : {}),
        previous: history.flatMap((h) => h.sets),
      };
    }));
    return { session, summary: summarize(session.startedAt, session.endedAt ?? Date.now(), results, { short: session.kind === 'courte', weightKg: profile.weightKg }) };
  }, [sessionId, profile.weightKg]);

  useEffect(() => { if (data === null) onClose(); }, [data, onClose]);
  if (!data) return <div className="summary" />;
  const { session, summary } = data;

  return (
    <div className="summary" data-day={session.day} role="dialog" aria-modal="true" aria-label="Séance terminée">
      <p className="eyebrow">{session.kind === 'courte' ? 'Séance courte' : 'Bravo'}</p>
      <h1 className="display summary-title">Séance terminée</h1>

      <dl className="summary-stats">
        <div><dt className="eyebrow">Durée</dt><dd className="num">{summary.durationMin}<small>min</small></dd></div>
        <div><dt className="eyebrow">Volume</dt><dd className="num">{fmt(summary.volumeKg)}<small>kg</small></dd></div>
        <div><dt className="eyebrow">Séries</dt><dd className="num">{summary.setCount}</dd></div>
      </dl>

      {summary.records.length > 0 && (
        <section className="summary-records">
          <BarLoad label={`${summary.records.length} record${summary.records.length > 1 ? 's' : ''} battu${summary.records.length > 1 ? 's' : ''}`} />
          <h2 className="display summary-sub">{summary.records.length > 1 ? `${summary.records.length} records battus` : 'Record battu'}</h2>
          <ul className="list">
            {summary.records.map((r) => (
              <li key={r.exerciseId} className="row">
                <span>{r.name}</span>
                <span className="num summary-rec">
                  {r.hit.kind === 'Répétitions'
                    ? `${r.hit.value} reps`
                    : r.hit.kind === 'Charge'
                      ? `${formatKg(r.hit.set.kg)} kg × ${r.hit.set.reps}`
                      : `1RM ${formatKg(r.hit.value)} kg`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="summary-advice">
        <p className="eyebrow">Conseil</p>
        <p>{summary.advice}</p>
      </section>

      <button className="btn btn-primary" onClick={onClose}>Terminer</button>
    </div>
  );
}
