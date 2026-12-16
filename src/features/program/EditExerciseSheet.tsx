import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { ALL_EXERCISES, exerciseInfo, type MuscleGroup } from '../../data/exercises';
import type { ProgramExercise } from '../../data/program';

/** Modifier une ligne du programme : séries, répétitions, repos, ou remplacer l'exercice. */
export function EditExerciseSheet({ item, onSave, onRemove, onClose }: {
  item: ProgramExercise; onSave: (e: ProgramExercise) => void; onRemove: () => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState<ProgramExercise>({ ...item });
  const [replacing, setReplacing] = useState(false);
  const set = (patch: Partial<ProgramExercise>) => setDraft((d) => ({ ...d, ...patch }));

  if (replacing) {
    return (
      <Sheet title="Remplacer par…" onClose={() => setReplacing(false)}>
        <ExercisePicker current={draft.exerciseId} onPick={(id) => { set({ exerciseId: id }); setReplacing(false); }} />
      </Sheet>
    );
  }

  return (
    <Sheet title={exerciseInfo(draft.exerciseId).name} onClose={onClose}>
      <div className="edit-ex">
        <button className="btn btn-quiet" onClick={() => setReplacing(true)}>Remplacer l’exercice</button>
        <div className="settings-field"><p>Séries</p>
          <Stepper size="m" label="Séries" value={draft.sets} step={1} min={1} max={10} decimals={0} onChange={(v) => set({ sets: v })} /></div>
        <div className="settings-field"><p>Répétitions min.</p>
          <Stepper size="m" label="Répétitions minimum" value={draft.repMin} step={1} min={1} max={50} decimals={0}
            onChange={(v) => set({ repMin: v, repMax: Math.max(v, draft.repMax) })} /></div>
        <div className="settings-field"><p>Répétitions max.</p>
          <Stepper size="m" label="Répétitions maximum" value={draft.repMax} step={1} min={1} max={50} decimals={0}
            onChange={(v) => set({ repMax: v, repMin: Math.min(v, draft.repMin) })} /></div>
        <div className="settings-field"><p>Repos</p>
          <Stepper size="m" label="Repos" value={draft.restSec} step={15} min={0} max={600} decimals={0} unit="s" onChange={(v) => set({ restSec: v })} /></div>
        <button className="btn btn-primary" onClick={() => onSave(draft)}>Enregistrer</button>
        <button className="btn btn-danger" onClick={onRemove}>Retirer de la séance</button>
      </div>
    </Sheet>
  );
}

const GROUPS: MuscleGroup[] = ['Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Quadriceps', 'Ischios', 'Fessiers', 'Mollets', 'Abdos'];

export function ExercisePicker({ current, onPick }: { current?: string; onPick: (id: string) => void }) {
  return (
    <div className="picker-list">
      {GROUPS.map((g) => {
        const list = ALL_EXERCISES.filter((e) => e.primary === g);
        if (list.length === 0) return null;
        return (
          <section key={g}>
            <h3 className="eyebrow picker-group">{g}</h3>
            <ul className="list">
              {list.map((e) => (
                <li key={e.id}>
                  <button className="row" onClick={() => onPick(e.id)} aria-current={e.id === current ? 'true' : undefined}>
                    <span>{e.name}</span>
                    <span className="muted picker-eq">{e.equipment}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
