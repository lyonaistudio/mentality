// Repères nutritionnels (cahier des charges, section « Nutrition et récupération »).
// Ce sont des estimations qui se recalculent dès que le poids change.

export interface BodyInput {
  weightKg: number;
  heightCm: number;
  age: number;
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

/** Protéines : 1,6 à 2,2 g par kg et par jour, arrondi à 5 g. */
export function proteinRange(weightKg: number): { min: number; max: number } {
  return { min: roundTo(weightKg * 1.6, 5), max: roundTo(weightKg * 2.2, 5) };
}

/**
 * Facteur d'activité : 4 séances de musculation + 1 séance de MMA par semaine
 * = « très actif » au sens habituel (1,55).
 */
export const ACTIVITY_FACTOR = 1.55;

/** Maintien estimé (Mifflin-St Jeor, homme) × activité, arrondi à 50 kcal. */
export function maintenanceKcal({ weightKg, heightCm, age }: BodyInput): number {
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  return roundTo(bmr * ACTIVITY_FACTOR, 50);
}

/** Point de départ de la prise de muscle sèche : environ +250 kcal au-dessus du maintien. */
export const START_SURPLUS_KCAL = 250;

export function targetKcal(body: BodyInput, adjustment = 0): number {
  return maintenanceKcal(body) + START_SURPLUS_KCAL + adjustment;
}

/** Prise visée : 0,2 à 0,3 kg par semaine. */
export const WEEKLY_GAIN_KG = { min: 0.2, max: 0.3 };

export const CREATINE_G = { min: 3, max: 5 };
export const SLEEP_H = { min: 7, max: 9 };
