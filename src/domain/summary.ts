// Fin de séance : durée, volume total, records battus, un conseil tiré des données.
import { detectRecords, volume, type LoggedSet, type RecordHit } from './records';
import { increment, readyToProgress, type ExerciseTarget } from './progression';
import { proteinRange } from './nutrition';

export interface ExerciseResult {
  exerciseId: string;
  name: string;
  perHand: boolean;
  target: ExerciseTarget;
  sets: LoggedSet[];
  rir?: number;
  /** Toutes les séries passées de cet exercice, avant cette séance. */
  previous: LoggedSet[];
}

export interface SessionSummary {
  durationMin: number;
  volumeKg: number;
  setCount: number;
  records: { exerciseId: string; name: string; hit: RecordHit }[];
  advice: string;
}

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

export function summarize(
  startedAt: number, endedAt: number, results: ExerciseResult[],
  ctx: { short: boolean; weightKg: number },
): SessionSummary {
  const done = results.filter((r) => r.sets.length > 0);
  const records = done.flatMap((r) => {
    const hits = detectRecords(r.previous, r.sets);
    // Un seul record affiché par exercice : le plus parlant.
    const best = hits.find((h) => h.kind === 'Charge') ?? hits[0];
    return best ? [{ exerciseId: r.exerciseId, name: r.name, hit: best }] : [];
  });

  let advice: string;
  const ready = done.find((r) => readyToProgress({ date: '', kind: 'normale', sets: r.sets, ...(r.rir === undefined ? {} : { rir: r.rir }) }, r.target));
  const failures = done.filter((r) => r.rir === 0).length;
  if (ctx.short) {
    advice = 'Séance courte validée : elle compte pour ta régularité. Dors bien ce soir et reprends une séance complète la prochaine fois.';
  } else if (ready) {
    const kg = Math.max(...ready.sets.map((s) => s.kg)) + increment(ready.target);
    advice = `${ready.name} : toutes tes séries au haut de la fourchette avec de la réserve. La prochaine fois, monte à ${fmt(kg)} kg.`;
  } else if (failures >= 2) {
    advice = `Tu as fini ${failures} exercices à l’échec : garde 1 à 2 répétitions en réserve, tu progresseras plus régulièrement.`;
  } else {
    const p = proteinRange(ctx.weightKg);
    advice = `Prends un repas avec 30 à 40 g de protéines dans les 2 heures, et vise ${p.min} à ${p.max} g sur la journée.`;
  }

  return {
    durationMin: Math.max(1, Math.round((endedAt - startedAt) / 60000)),
    volumeKg: Math.round(done.reduce((v, r) => v + volume(r.sets, r.perHand), 0)),
    setCount: done.reduce((n, r) => n + r.sets.length, 0),
    records,
    advice,
  };
}
