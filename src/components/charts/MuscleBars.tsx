import type { MuscleGroup } from '../../data/exercises';
import './charts.css';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n);

/**
 * Séries de la semaine par groupe musculaire : barres horizontales fines, valeur au bout,
 * repère pointillé à 10 séries (volume habituel pour progresser).
 */
export function MuscleBars({ data, reference = 10 }: { data: { group: MuscleGroup; sets: number }[]; reference?: number }) {
  const max = Math.max(reference * 1.4, ...data.map((d) => d.sets));
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="mb" role="table" aria-label="Séries de la semaine par groupe musculaire">
      <div className="mb-ref" style={{ left: `calc(var(--mb-label) + (100% - var(--mb-label) - var(--mb-value)) * ${reference / max})` }} aria-hidden="true">
        <span className="mb-ref-label num">{reference} séries</span>
      </div>
      {data.map((d) => (
        <div className="mb-row" role="row" key={d.group}>
          <span className="mb-label" role="rowheader">{d.group}</span>
          <span className="mb-track" role="cell" aria-label={`${fmt(d.sets)} séries`}>
            {d.sets > 0 && <span className="mb-bar" style={{ width: pct(d.sets) }} />}
            <span className="mb-value num" style={{ left: pct(d.sets) }}>{fmt(d.sets)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
