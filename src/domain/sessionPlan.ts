import { MONDAY_SHORT_SESSION, type DayKey, type ProgramExercise } from '../data/program';

export type PlanKind = 'normale' | 'courte' | 'allégée';

/**
 * Séance courte (~40 min) : les 4 premiers exercices du jour, une série de moins
 * chacun (au moins 2). Le lundi : développé incliné, écartés au milieu et en bas,
 * extension triceps corde.
 * Semaine allégée : moitié des séries (arrondi au-dessus).
 */
export function buildPlan(day: DayKey, exercises: ProgramExercise[], kind: PlanKind): ProgramExercise[] {
  if (kind === 'allégée') return exercises.map((e) => ({ ...e, sets: Math.max(1, Math.ceil(e.sets / 2)) }));
  if (kind === 'normale') return exercises.map((e) => ({ ...e }));
  let kept: ProgramExercise[];
  if (day === 'lundi') {
    kept = MONDAY_SHORT_SESSION.map((id) => exercises.find((e) => e.exerciseId === id)).filter((e): e is ProgramExercise => !!e);
    // Programme modifié : on complète avec les premiers exercices restants.
    for (const e of exercises) if (kept.length < 4 && !kept.includes(e)) kept.push(e);
  } else {
    kept = exercises.slice(0, 4);
  }
  return kept.map((e) => ({ ...e, sets: Math.max(2, e.sets - 1) }));
}

/**
 * Passage en séance courte en cours de route : les exercices déjà commencés restent,
 * puis on garde ceux de la séance courte qui restent à faire.
 */
export function shortenInProgress(day: DayKey, plan: ProgramExercise[], startedIds: string[]): ProgramExercise[] {
  const short = buildPlan(day, plan, 'courte');
  const done = plan.filter((e) => startedIds.includes(e.exerciseId));
  const rest = short.filter((e) => !startedIds.includes(e.exerciseId));
  return [...done, ...rest];
}
