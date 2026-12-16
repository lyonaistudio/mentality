import { useState } from 'react';
import type { MmaEntry, ProfileId } from '../../db/types';
import { deleteMma, saveMma } from '../../db/session';
import { Sheet } from '../../components/Sheet';
import { Stepper } from '../../components/Stepper';

/** « MMA fait » : durée et intensité de 1 à 10. */
export function MmaSheet({ profileId, date, existing, onClose }: { profileId: ProfileId; date: string; existing: MmaEntry | undefined; onClose: () => void }) {
  const [duration, setDuration] = useState<number | null>(existing?.durationMin ?? 60);
  const [intensity, setIntensity] = useState<number>(existing?.intensity ?? 6);
  return (
    <Sheet title="MMA fait" onClose={onClose}>
      <div className="mma">
        <p className="eyebrow">Durée</p>
        <Stepper label="Durée" value={duration} step={5} min={5} max={300} decimals={0} unit="min" onChange={setDuration} />
        <p className="eyebrow">Intensité</p>
        <div className="mma-scale" role="radiogroup" aria-label="Intensité de 1 à 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} role="radio" aria-checked={n === intensity} className="mma-dot num" onClick={() => setIntensity(n)}>{n}</button>
          ))}
        </div>
        <p className="muted mma-hint">
          {intensity >= 7 ? 'Séance intense : demain, garde 2 répétitions en réserve.' : 'Séance modérée : rien à changer demain.'}
        </p>
        <button className="btn btn-primary" disabled={!duration}
          onClick={async () => { if (duration) { await saveMma(profileId, date, duration, intensity); onClose(); } }}>
          Enregistrer
        </button>
        {existing && (
          <button className="btn btn-danger" onClick={async () => { await deleteMma(existing.id); onClose(); }}>Supprimer ce MMA</button>
        )}
      </div>
    </Sheet>
  );
}
