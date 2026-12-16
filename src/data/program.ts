// Programme pré-chargé de Mentality.
// Format : séries × répétitions (fourchette), repos en secondes.
// Ce fichier sert de modèle : chaque profil en reçoit une copie modifiable
// (charger, remplacer, réordonner) depuis l'onglet Programme.

export type DayKey = 'lundi' | 'mardi' | 'mercredi' | 'jeudi' | 'vendredi' | 'samedi' | 'dimanche';

export const DAY_ORDER: DayKey[] = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export interface ProgramExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** Répétitions par côté (ex. Pallof press). */
  perSide?: boolean;
}

export type DayKind = 'muscu' | 'mma' | 'repos';

export interface ProgramDay {
  day: DayKey;
  kind: DayKind;
  title: string;
  exercises: ProgramExercise[];
}

export interface Program {
  version: number;
  days: ProgramDay[];
}

const ex = (exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number, perSide = false): ProgramExercise =>
  perSide ? { exerciseId, sets, repMin, repMax, restSec, perSide } : { exerciseId, sets, repMin, repMax, restSec };

export const DEFAULT_PROGRAM: Program = {
  version: 1,
  days: [
    {
      day: 'lundi',
      kind: 'muscu',
      title: 'Pecs et triceps',
      exercises: [
        ex('incline-db-press', 4, 6, 10, 150),
        ex('cable-fly-high', 3, 10, 12, 90),
        ex('cable-fly-mid', 3, 10, 12, 90),
        ex('cable-fly-low', 3, 12, 15, 90),
        ex('dips-or-cgbp', 3, 8, 10, 120),
        ex('triceps-rope', 3, 10, 15, 75),
        ex('overhead-triceps', 3, 10, 12, 75),
      ],
    },
    { day: 'mardi', kind: 'mma', title: 'MMA', exercises: [] },
    {
      day: 'mercredi',
      kind: 'muscu',
      title: 'Dos et biceps',
      exercises: [
        ex('pull-ups', 4, 6, 10, 150),
        ex('barbell-row', 4, 8, 10, 150),
        ex('lat-pulldown', 3, 10, 12, 90),
        ex('seated-cable-row', 3, 10, 12, 90),
        ex('face-pull', 3, 15, 15, 60),
        ex('ez-curl', 3, 8, 10, 90),
        ex('incline-db-curl', 3, 10, 12, 75),
        ex('hammer-curl', 3, 10, 12, 75),
      ],
    },
    {
      day: 'jeudi',
      kind: 'muscu',
      title: 'Jambes',
      exercises: [
        ex('squat', 4, 6, 8, 180),
        ex('romanian-deadlift', 3, 8, 10, 150),
        ex('leg-press', 3, 10, 12, 120),
        ex('leg-curl', 3, 10, 12, 90),
        ex('leg-extension', 3, 12, 15, 75),
        ex('calf-raise', 4, 10, 15, 60),
      ],
    },
    {
      day: 'vendredi',
      kind: 'muscu',
      title: 'Épaules et abdos',
      exercises: [
        ex('db-shoulder-press', 4, 6, 10, 150),
        ex('lateral-raise', 4, 12, 20, 60),
        ex('rear-delt-fly', 3, 12, 15, 60),
        ex('hanging-leg-raise', 3, 10, 15, 60),
        ex('cable-crunch', 3, 12, 15, 60),
        ex('pallof-press', 3, 10, 10, 45, true),
      ],
    },
    { day: 'samedi', kind: 'repos', title: 'Repos', exercises: [] },
    { day: 'dimanche', kind: 'repos', title: 'Repos', exercises: [] },
  ],
};

/** Exercices gardés en séance courte le lundi (règle explicite du cahier des charges). */
export const MONDAY_SHORT_SESSION = ['incline-db-press', 'cable-fly-mid', 'cable-fly-low', 'triceps-rope'];

/** Jour de la semaine (Europe/Paris) → clé de programme. */
export function dayKeyOf(date: Date): DayKey {
  const name = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'Europe/Paris' }).format(date);
  const key = name.toLowerCase() as DayKey;
  return DAY_ORDER.includes(key) ? key : 'lundi';
}

export function formatReps(e: ProgramExercise): string {
  const reps = e.repMin === e.repMax ? `${e.repMin}` : `${e.repMin}-${e.repMax}`;
  return `${e.sets}×${reps}${e.perSide ? ' par côté' : ''}`;
}

/** Couleur d'orientation de chaque jour (disques olympiques). */
export const DAY_COLORS: Record<DayKey, string> = {
  lundi: '#E5383B', mardi: '#8A93A6', mercredi: '#2F7BF6', jeudi: '#F5C518',
  vendredi: '#2FB56A', samedi: '#8A93A6', dimanche: '#8A93A6',
};

/** Couleur de texte lisible (AA) posée sur la couleur du jour. */
export const DAY_ON_COLORS: Record<DayKey, string> = {
  lundi: '#FFFFFF', mardi: '#161A23', mercredi: '#FFFFFF', jeudi: '#161A23',
  vendredi: '#161A23', samedi: '#161A23', dimanche: '#161A23',
};
