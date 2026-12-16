// 1RM estimé (formule d'Epley), volume et records.

export interface LoggedSet {
  kg: number;
  reps: number;
}

/** Epley : 1RM ≈ charge × (1 + répétitions / 30). Une seule répétition = la charge elle-même. */
export function epley(kg: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

export function bestE1rm(sets: LoggedSet[]): number {
  return sets.reduce((m, s) => Math.max(m, s.kg > 0 ? epley(s.kg, s.reps) : 0), 0);
}

/** Volume : kg × reps. Les haltères comptent deux fois (charge par main). */
export function volume(sets: LoggedSet[], perHand = false): number {
  const k = perHand ? 2 : 1;
  return sets.reduce((v, s) => v + Math.max(0, s.kg) * k * s.reps, 0);
}

export type RecordKind = '1RM estimé' | 'Charge' | 'Répétitions';

export interface RecordHit {
  kind: RecordKind;
  value: number;
  previous: number;
  set: LoggedSet;
}

/**
 * Records battus par une séance, comparés à tout l'historique précédent.
 * Pas de record sans historique : la toute première séance n'est pas un « record ».
 * Au poids du corps (charge ≤ 0), le record porte sur les répétitions à charge égale ou plus lourde.
 */
export function detectRecords(previous: LoggedSet[], current: LoggedSet[]): RecordHit[] {
  if (previous.length === 0 || current.length === 0) return [];
  const hits: RecordHit[] = [];

  const loaded = current.filter((s) => s.kg > 0);
  if (loaded.length > 0) {
    const prevE = bestE1rm(previous);
    const top = loaded.reduce((a, b) => (epley(b.kg, b.reps) > epley(a.kg, a.reps) ? b : a));
    const curE = epley(top.kg, top.reps);
    if (prevE > 0 && curE > prevE + 1e-9) hits.push({ kind: '1RM estimé', value: round1(curE), previous: round1(prevE), set: top });

    const prevMax = Math.max(...previous.map((s) => s.kg));
    const heaviest = loaded.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a));
    if (heaviest.kg > prevMax) hits.push({ kind: 'Charge', value: heaviest.kg, previous: prevMax, set: heaviest });
  } else {
    const kg = Math.max(...current.map((s) => s.kg));
    const prevSame = previous.filter((s) => s.kg >= kg);
    const prevReps = prevSame.length ? Math.max(...prevSame.map((s) => s.reps)) : 0;
    const best = current.filter((s) => s.kg === kg).reduce((a, b) => (b.reps > a.reps ? b : a));
    if (prevSame.length && best.reps > prevReps) hits.push({ kind: 'Répétitions', value: best.reps, previous: prevReps, set: best });
  }
  return hits;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
