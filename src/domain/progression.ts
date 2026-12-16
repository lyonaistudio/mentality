// Verdict affiché avant la première série d'un exercice.
// La décision dépend des performances (double progression), pas du calendrier.
import { bestE1rm, type LoggedSet } from './records';

export interface PastExercise {
  date: string;
  kind: 'normale' | 'courte' | 'allégée' | 'rattrapage';
  sets: LoggedSet[];
  /** Répétitions en réserve déclarées après la dernière série (3 = 3 ou plus). */
  rir?: number;
}

export interface ExerciseTarget {
  sets: number;
  repMin: number;
  repMax: number;
  bodyPart: 'haut' | 'jambes';
  /** Pas de charge de l'exercice (kg). */
  step: number;
}

export type VerdictKind = 'premiere' | 'monte' | 'garde' | 'allege';

export interface Verdict {
  kind: VerdictKind;
  /** Charge proposée (null la première fois). */
  kg: number | null;
  /** Répétitions visées par série. */
  reps: number[];
  title: string;
  reason: string;
}

export interface VerdictContext {
  /** Séance courte : pas de hausse, 2 à 3 répétitions en réserve. */
  short?: boolean;
  /** Semaine allégée (moitié des séries). */
  deload?: boolean;
  /** MMA intense la veille (intensité ≥ 7). */
  intenseMmaYesterday?: boolean;
}

const fmt = (kg: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(kg);

/** Arrondi au pas de l'exercice (vers le bas, pour ne jamais proposer plus que prévu). */
export function floorToStep(kg: number, step: number): number {
  return Math.round(Math.floor(kg / step + 1e-9) * step * 100) / 100;
}

/**
 * Hausse de la double progression : +2,5 kg haut du corps, +5 kg jambes,
 * ramenée au pas disponible (haltères de 2 en 2 → +2 kg), au moins un pas.
 */
export function increment(target: Pick<ExerciseTarget, 'bodyPart' | 'step'>): number {
  const wanted = target.bodyPart === 'jambes' ? 5 : 2.5;
  return Math.max(target.step, floorToStep(wanted, target.step));
}

/** Séances qui comptent pour la progression (les séances courtes et allégées ne comptent pas comme une baisse). */
export function performanceSessions(history: PastExercise[]): PastExercise[] {
  return history.filter((h) => h.kind === 'normale' || h.kind === 'rattrapage');
}

/** Score de performance d'une séance : 1RM estimé, ou total de répétitions au poids du corps. */
export function performanceScore(sets: LoggedSet[]): number {
  const e = bestE1rm(sets);
  return e > 0 ? e : sets.reduce((t, s) => t + s.reps, 0);
}

/** Baisse sur 2 séances de suite : la dernière < l'avant-dernière < celle d'avant. */
export function isDeclining(history: PastExercise[]): boolean {
  const h = performanceSessions(history);
  if (h.length < 3) return false;
  const [a, b, c] = h.map((x) => performanceScore(x.sets));
  return a! < b! && b! < c!;
}

/** Toutes les séries au haut de la fourchette, à la même charge, avec au moins 1 répétition en réserve. */
export function readyToProgress(last: PastExercise, target: ExerciseTarget): boolean {
  if (last.sets.length < target.sets) return false;
  const kg = Math.max(...last.sets.map((s) => s.kg));
  const working = last.sets.filter((s) => s.kg === kg);
  return working.length >= target.sets && working.every((s) => s.reps >= target.repMax) && (last.rir ?? 0) >= 1;
}

/** history : du plus récent au plus ancien, hors séance en cours. */
export function computeVerdict(history: PastExercise[], target: ExerciseTarget, ctx: VerdictContext = {}): Verdict {
  const sets = ctx.deload ? Math.max(1, Math.ceil(target.sets / 2)) : target.sets;
  const repeat = (n: number) => Array.from({ length: sets }, () => n);
  const perf = performanceSessions(history);
  const last = perf[0] ?? history[0];

  if (!last || last.sets.length === 0) {
    return {
      kind: 'premiere', kg: null, reps: repeat(target.repMin),
      title: 'Trouve ta charge',
      reason: `Première fois : choisis une charge qui te laisse 2 répétitions en réserve sur ${target.repMin} à ${target.repMax} répétitions.`,
    };
  }

  const lastKg = Math.max(...last.sets.map((s) => s.kg));
  const lastReps = (i: number) => last.sets[i]?.reps ?? last.sets[last.sets.length - 1]!.reps;
  const plusOne = Array.from({ length: sets }, (_, i) => Math.min(target.repMax, Math.max(target.repMin, lastReps(i) + 1)));
  const mma = ctx.intenseMmaYesterday ? ' MMA intense hier : garde 2 répétitions en réserve.' : '';

  if (ctx.short) {
    return {
      kind: 'garde', kg: lastKg, reps: repeat(target.repMin),
      title: `Garde ${fmt(lastKg)} kg`,
      reason: 'Séance courte : reste à 2 ou 3 répétitions de l’échec, pas de hausse aujourd’hui.',
    };
  }

  if (ctx.deload) {
    return {
      kind: 'allege', kg: lastKg, reps: repeat(target.repMin),
      title: 'Allège aujourd’hui',
      reason: `Semaine allégée : ${sets} série${sets > 1 ? 's' : ''} au lieu de ${target.sets} à ${fmt(lastKg)} kg, pour récupérer et repartir plus fort.`,
    };
  }

  if (isDeclining(history)) {
    const kg = floorToStep(lastKg * 0.9, target.step);
    return {
      kind: 'allege', kg, reps: repeat(target.repMin),
      title: 'Allège aujourd’hui',
      reason: `Tes performances baissent depuis 2 séances : ${fmt(kg)} kg aujourd’hui, et vérifie ton sommeil et ton alimentation.`,
    };
  }

  if (readyToProgress(last, target) && !ctx.intenseMmaYesterday) {
    const kg = Math.round((lastKg + increment(target)) * 100) / 100;
    return {
      kind: 'monte', kg, reps: repeat(target.repMin),
      title: `Monte à ${fmt(kg)} kg`,
      reason: `La dernière fois, toutes tes séries étaient à ${target.repMax} répétitions avec de la réserve.`,
    };
  }

  const allTop = last.sets.length >= target.sets && last.sets.every((s) => s.reps >= target.repMax);
  const reason = allTop && ctx.intenseMmaYesterday
    ? `Tu étais prêt à monter, mais tu as fait du MMA intense hier : on garde la charge.${mma}`
    : allTop
      ? 'Tu étais au haut de la fourchette mais sans réserve : consolide avant de monter.'
      : `Pas encore toutes les séries à ${target.repMax} répétitions : ajoute une répétition là où tu peux.${mma}`;
  return { kind: 'garde', kg: lastKg, reps: plusOne, title: `Garde ${fmt(lastKg)} kg, vise une répétition de plus`, reason };
}
