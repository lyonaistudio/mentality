import type { DayKey, Program } from '../data/program';
import type { Equipment } from '../data/exercises';

export type ProfileId = 'zonzal' | 'toto';

export interface Profile {
  id: ProfileId;
  name: string;
  heightCm: number;
  startWeightKg: number;
  /** Poids actuel (dernière pesée). */
  weightKg: number;
  age: number;
  createdAt: number;
}

export interface ProfileProgram {
  profileId: ProfileId;
  program: Program;
  updatedAt: number;
}

export interface ExerciseSetting {
  profileId: ProfileId;
  exerciseId: string;
  step: number;
  equipment?: Equipment;
}

export type SessionKind = 'normale' | 'courte' | 'allégée' | 'rattrapage';
export type SessionStatus = 'en cours' | 'terminée';

export interface Session {
  id: string;
  profileId: ProfileId;
  /** AAAA-MM-JJ, heure de Paris. */
  date: string;
  day: DayKey;
  kind: SessionKind;
  /** Rattrapage : la séance d'un autre jour. */
  catchUp: boolean;
  startedAt: number;
  endedAt?: number;
  status: SessionStatus;
  /** Liste figée des exercices de la séance (programme du moment, éventuellement raccourci). */
  plan: { exerciseId: string; sets: number; repMin: number; repMax: number; restSec: number; perSide?: boolean }[];
  /** État de reprise : tout ce qu'il faut pour revenir exactement au même endroit. */
  cursor: SessionCursor;
}

export interface SessionCursor {
  exerciseIndex: number;
  /** Échauffement en cours (avant le premier exercice). */
  phase: 'warmup' | 'exercise';
  restEndsAt?: number;
  restTotalSec?: number;
  /** Ressenti à demander pour cet exercice (après sa dernière série). */
  pendingRir?: string;
  /** Saisie en cours, pour la retrouver après une interruption. */
  draft?: { exerciseId: string; kg: number | null; reps: number | null };
}

export interface SetEntry {
  id: string;
  sessionId: string;
  profileId: ProfileId;
  exerciseId: string;
  setIndex: number;
  kg: number;
  reps: number;
  validatedAt: number;
  warmup: boolean;
}

export interface ExerciseFeedback {
  sessionId: string;
  exerciseId: string;
  profileId: ProfileId;
  /** Répétitions en réserve : 3 = « 3 ou plus ». */
  rir: 0 | 1 | 2 | 3;
}

export interface MmaEntry {
  id: string;
  profileId: ProfileId;
  date: string;
  durationMin: number;
  intensity: number;
  createdAt: number;
}

export interface BodyMetric {
  id: string;
  profileId: ProfileId;
  date: string;
  weightKg?: number;
  waistCm?: number;
}

export interface ChecklistDay {
  profileId: ProfileId;
  date: string;
  creatine: boolean;
  protein: boolean;
  water: boolean;
  sleep: boolean;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}
