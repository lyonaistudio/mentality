import { useLiveQuery } from 'dexie-react-hooks';
import type { Session } from '../../db/types';
import { getExerciseHistory, getStep, updateCursor } from '../../db/session';
import { exerciseInfo } from '../../data/exercises';
import { computeVerdict, floorToStep } from '../../domain/progression';
import { formatKg } from '../../lib/dates';

/** Échauffement conservé avant chaque séance, même courte. */
export function WarmupView({ session }: { session: Session }) {
  const first = session.plan[0]!;
  const info = exerciseInfo(first.exerciseId);
  const ramp = useLiveQuery(async () => {
    const [history, step] = await Promise.all([
      getExerciseHistory(session.profileId, first.exerciseId, session.id),
      getStep(session.profileId, first.exerciseId),
    ]);
    const v = computeVerdict(history, { sets: first.sets, repMin: first.repMin, repMax: first.repMax, bodyPart: info.bodyPart, step });
    if (v.kg === null || v.kg <= 0) return null;
    const kg = v.kg;
    return [
      { kg: floorToStep(kg * 0.5, step), reps: 8 },
      { kg: floorToStep(kg * 0.7, step), reps: 5 },
      { kg: floorToStep(kg * 0.85, step), reps: 2 },
    ].filter((s, i, a) => s.kg > 0 && (i === 0 || s.kg !== a[i - 1]!.kg));
  }, [session.id, first.exerciseId]);

  return (
    <div className="warmup">
      <p className="eyebrow">Avant de commencer</p>
      <h1 className="display warmup-title">Échauffement</h1>
      <ol className="list warmup-list">
        <li className="warmup-step">
          <span className="warmup-n num">1</span>
          <div><p className="warmup-what">5 à 8 min de cardio léger</p><p className="muted">Vélo, rameur ou marche inclinée : tu dois pouvoir parler.</p></div>
        </li>
        <li className="warmup-step">
          <span className="warmup-n num">2</span>
          <div><p className="warmup-what">Mobilité, 2 min</p><p className="muted">Rotations d’épaules, de hanches et de chevilles, sans forcer.</p></div>
        </li>
        <li className="warmup-step">
          <span className="warmup-n num">3</span>
          <div>
            <p className="warmup-what">Séries montantes : {info.name}</p>
            {ramp && ramp.length > 0
              ? <p className="muted num">{ramp.map((s) => `${formatKg(s.kg)} kg × ${s.reps}`).join('  ·  ')}</p>
              : <p className="muted">2 à 3 séries de plus en plus lourdes, peu de répétitions, sans fatigue.</p>}
          </div>
        </li>
      </ol>
      <button className="btn btn-primary" onClick={() => void updateCursor(session.id, { phase: 'exercise', exerciseIndex: 0 })}>
        Échauffement fait
      </button>
    </div>
  );
}
