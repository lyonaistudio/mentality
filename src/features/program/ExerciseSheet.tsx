import { Sheet } from '../../components/Sheet';
import { exerciseInfo } from '../../data/exercises';

/** Fiche d'un exercice : muscles, 3 consignes, erreur fréquente, 2 alternatives. */
export function ExerciseSheet({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const info = exerciseInfo(exerciseId);
  return (
    <Sheet title={info.name} onClose={onClose}>
      <dl className="fiche">
        <dt className="eyebrow">Muscles ciblés</dt>
        <dd>{info.muscles}</dd>
        <dt className="eyebrow">Exécution</dt>
        <dd>
          <ol className="fiche-cues">{info.cues.map((c) => <li key={c}>{c}</li>)}</ol>
        </dd>
        <dt className="eyebrow">Erreur la plus fréquente</dt>
        <dd>{info.mistake}</dd>
        <dt className="eyebrow">Si la machine est prise</dt>
        <dd>
          <ul className="fiche-alts">{info.alternatives.map((a) => <li key={a}>{a}</li>)}</ul>
        </dd>
        <dt className="eyebrow">Charge</dt>
        <dd>
          {info.equipment === 'haltères' ? 'Charge indiquée par main. ' : ''}
          {info.loadNote ?? ''}
          {!info.loadNote && info.equipment !== 'haltères' ? `Matériel : ${info.equipment}.` : ''}
        </dd>
      </dl>
    </Sheet>
  );
}
