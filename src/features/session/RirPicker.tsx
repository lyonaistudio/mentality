import type { ExerciseFeedback } from '../../db/types';

const OPTIONS: { v: ExerciseFeedback['rir']; label: string }[] = [
  { v: 0, label: '0' }, { v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3+' },
];

/** Ressenti après la dernière série : répétitions en réserve. */
export function RirPicker({ name, onPick }: { name: string; onPick: (v: ExerciseFeedback['rir']) => void }) {
  return (
    <fieldset className="rir">
      <legend>
        <span className="rir-q">Combien de répétitions avais-tu encore en réserve&nbsp;?</span>
        <span className="rir-sub muted">{name}, dernière série</span>
      </legend>
      <div className="rir-options">
        {OPTIONS.map((o) => (
          <button key={o.v} className="rir-btn num" onClick={() => onPick(o.v)} aria-label={`${o.label} en réserve`}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}
