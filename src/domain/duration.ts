import type { ProgramExercise } from '../data/program';

/** Temps moyen d'une série (exécution + installation), en secondes. */
export const WORK_SEC_PER_SET = 45;
/** Échauffement : 5 à 8 min de cardio et mobilité ; on compte le haut de la fourchette. */
export const WARMUP_SEC = 8 * 60;
/** Changement d'exercice (régler la machine, prendre les haltères). */
export const TRANSITION_SEC = 60;

/** Durée estimée d'une séance, en minutes arrondies à 5. */
export function estimateMinutes(exercises: Pick<ProgramExercise, 'sets' | 'restSec'>[]): number {
  if (exercises.length === 0) return 0;
  let sec = WARMUP_SEC;
  for (const e of exercises) {
    // Pas de repos après la dernière série de l'exercice, remplacé par la transition.
    sec += e.sets * WORK_SEC_PER_SET + (e.sets - 1) * e.restSec + TRANSITION_SEC;
  }
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
}
