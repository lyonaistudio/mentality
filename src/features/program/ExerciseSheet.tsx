import { useLiveQuery } from 'dexie-react-hooks';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { exerciseInfo } from '../../data/exercises';
import { getCycle, getExerciseHistory, getStep, setStep } from '../../db/session';
import { useActiveProfile } from '../../lib/profile';
import { mondayOf, weekInfo } from '../../domain/cycle';
import { lastTimeLabel } from '../session/ExerciseView';

const fmtWeek = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

/** Fiche d'un exercice : muscles, 3 consignes, erreur fréquente, 2 alternatives, pas de charge, charges semaine par semaine. */
export function ExerciseSheet({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const info = exerciseInfo(exerciseId);
  const profile = useActiveProfile();
  const data = useLiveQuery(async () => {
    const [history, step, cycle] = await Promise.all([
      getExerciseHistory(profile.id, exerciseId), getStep(profile.id, exerciseId), getCycle(profile.id),
    ]);
    // Meilleure séance de chaque semaine (la plus récente si égalité), 10 dernières semaines.
    const weeks = new Map<string, (typeof history)[number]>();
    for (const h of history) {
      const m = mondayOf(h.date);
      if (!weeks.has(m)) weeks.set(m, h);
    }
    const rows = [...weeks.entries()].slice(0, 10).map(([monday, h]) => ({
      monday, label: lastTimeLabel(h.sets), kind: h.kind,
      week: cycle ? weekInfo(cycle, monday).week : null,
    }));
    return { step, rows };
  }, [profile.id, exerciseId]);

  return (
    <Sheet title={info.name} onClose={onClose}>
      <dl className="fiche">
        <dt className="eyebrow">Muscles ciblés</dt>
        <dd>{info.muscles}</dd>
        <dt className="eyebrow">Exécution</dt>
        <dd><ol className="fiche-cues">{info.cues.map((c) => <li key={c}>{c}</li>)}</ol></dd>
        <dt className="eyebrow">Erreur la plus fréquente</dt>
        <dd>{info.mistake}</dd>
        <dt className="eyebrow">Si la machine est prise</dt>
        <dd><ul className="fiche-alts">{info.alternatives.map((a) => <li key={a}>{a}</li>)}</ul></dd>
        <dt className="eyebrow">Charge</dt>
        <dd>
          {info.equipment === 'haltères' ? 'Charge indiquée par main. ' : `Matériel : ${info.equipment}. `}
          {info.loadNote ?? ''}
        </dd>
        <dt className="eyebrow">Pas d’augmentation</dt>
        <dd className="fiche-step">
          <span className="muted">Le plus petit écart de charge disponible pour toi sur cet exercice.</span>
          {data && (
            <Stepper size="m" label="Pas de charge" value={data.step} step={0.5} min={0.5} max={10} decimals={2} unit="kg"
              onChange={(v) => void setStep(profile.id, exerciseId, v)} />
          )}
        </dd>
        <dt className="eyebrow">Semaine par semaine</dt>
        <dd>
          {data && data.rows.length > 0 ? (
            <ul className="list fiche-weeks">
              {data.rows.map((r) => (
                <li key={r.monday} className="row">
                  <span className="muted">{r.week ? `S${r.week} · ` : ''}sem. du {fmtWeek(r.monday)}{r.kind === 'courte' ? ' · courte' : r.kind === 'allégée' ? ' · allégée' : ''}</span>
                  <span className="num fiche-week-val">{r.label}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="muted">Rien encore : tes charges apparaîtront ici après ta première séance.</span>
          )}
        </dd>
      </dl>
    </Sheet>
  );
}
