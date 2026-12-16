import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { getExerciseHistory } from '../../db/session';
import type { ProfileId } from '../../db/types';
import { DAY_COLORS, type DayKey } from '../../data/program';
import { EXERCISES } from '../../data/exercises';
import { exerciseSeries } from '../../domain/stats';
import { LineChart } from '../../components/charts/LineChart';
import { formatKg } from '../../lib/dates';

type Metric = 'topKg' | 'e1rm' | 'volume';
const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'topKg', label: 'Charge', unit: 'kg' },
  { key: 'e1rm', label: '1RM estimé', unit: 'kg' },
  { key: 'volume', label: 'Volume', unit: 'kg' },
];
const fmtDate = (t: number) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).format(t);
const compact = (v: number) => (Math.abs(v) >= 10000 ? `${formatKg(Math.round(v / 100) / 10)} k` : formatKg(v));

export function ExerciseSection({ profileId }: { profileId: ProfileId }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('topKg');

  const data = useLiveQuery(async () => {
    const [sets, pp] = await Promise.all([db.sets.where('profileId').equals(profileId).toArray(), db.programs.get(profileId)]);
    // Exercices pratiqués, le plus récent d'abord
    const last = new Map<string, number>();
    for (const s of sets) last.set(s.exerciseId, Math.max(last.get(s.exerciseId) ?? 0, s.validatedAt));
    const ids = [...last.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => EXERCISES[id]);
    const id = picked && ids.includes(picked) ? picked : ids[0];
    const history = id ? await getExerciseHistory(profileId, id) : [];
    const dayOf = (exId: string): DayKey | undefined => pp?.program.days.find((d) => d.exercises.some((e) => e.exerciseId === exId))?.day;
    return { ids, id, history, day: id ? dayOf(id) : undefined };
  }, [profileId, picked]);

  if (!data) return null;
  if (!data.id) {
    return (
      <section className="bl-section" aria-labelledby="bl-ex">
        <h2 id="bl-ex" className="eyebrow">Progression par exercice</h2>
        <p className="muted">Tes courbes de charge, ton 1RM estimé et ton volume apparaîtront après ta première séance.</p>
      </section>
    );
  }
  const info = EXERCISES[data.id]!;
  const series = exerciseSeries(data.history, info.equipment === 'haltères');
  const m = METRICS.find((x) => x.key === metric)!;
  const color = data.day ? DAY_COLORS[data.day] : 'var(--text)';
  const best = series.reduce((a, p) => (p.e1rm > a.e1rm ? p : a), series[0]!);
  const heaviest = series.reduce((a, p) => (p.topKg > a.topKg ? p : a), series[0]!);

  return (
    <section className="bl-section" aria-labelledby="bl-ex">
      <h2 id="bl-ex" className="eyebrow">Progression par exercice</h2>
      <label className="bl-select">
        <span className="sr-only">Exercice</span>
        <select value={data.id} onChange={(e) => setPicked(e.target.value)}>
          {data.ids.map((id) => <option key={id} value={id}>{EXERCISES[id]!.name}</option>)}
        </select>
      </label>
      <div className="seg" role="tablist" aria-label="Mesure affichée">
        {METRICS.map((x) => (
          <button key={x.key} role="tab" aria-selected={x.key === metric} onClick={() => setMetric(x.key)}>{x.label}</button>
        ))}
      </div>
      <LineChart
        label={`${m.label} : ${info.name}`}
        series={[{ id: metric, label: m.label, mark: 'line', color, points: series.map((p) => ({ t: p.t, y: p[metric] })) }]}
        yFormat={(v) => `${compact(v)}${metric === 'volume' ? '' : ''}`}
        xFormat={fmtDate}
        tableValueLabel={`${m.label} (${m.unit}${info.equipment === 'haltères' && metric !== 'volume' ? ' / main' : ''})`}
      />
      <dl className="bl-stats3">
        <div><dt className="muted">Record de charge</dt><dd className="num">{formatKg(heaviest.topKg)} kg</dd></div>
        <div><dt className="muted">Meilleur 1RM estimé</dt><dd className="num">{best.e1rm > 0 ? `${formatKg(best.e1rm)} kg` : '—'}</dd></div>
        <div><dt className="muted">Séances</dt><dd className="num">{series.length}</dd></div>
      </dl>
      <p className="muted bl-note">1RM estimé avec la formule d’Epley : charge × (1 + répétitions / 30).{info.equipment === 'haltères' ? ' Charges par main ; le volume compte les deux haltères.' : ''}</p>
    </section>
  );
}
