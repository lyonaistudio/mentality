import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';
import { deleteSet, updateSet } from '../../db/session';
import type { SetEntry } from '../../db/types';

/** Corriger ou annuler une série déjà validée. */
export function SetEditSheet({ set, unit, step, onClose }: { set: SetEntry; unit: string; step: number; onClose: () => void }) {
  const [kg, setKg] = useState<number | null>(set.kg);
  const [reps, setReps] = useState<number | null>(set.reps);
  return (
    <Sheet title={`Série ${set.setIndex + 1}`} onClose={onClose}>
      <div className="edit-set">
        <Stepper label="Charge" value={kg} step={step} min={-100} max={500} unit={unit} onChange={setKg} />
        <Stepper label="Répétitions" value={reps} step={1} min={0} max={100} decimals={0} unit="reps" onChange={setReps} />
        <button className="btn btn-primary" disabled={kg === null || !reps}
          onClick={async () => { if (kg !== null && reps) { await updateSet(set.id, kg, reps); onClose(); } }}>
          Enregistrer la correction
        </button>
        <button className="btn btn-danger" onClick={async () => { await deleteSet(set.id); onClose(); }}>
          Annuler cette série
        </button>
      </div>
    </Sheet>
  );
}
