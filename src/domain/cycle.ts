// Cycle d'entraînement : « Semaine X sur 7 », la 7e est allégée (moitié des séries).
// Une semaine allégée toutes les 6 à 8 semaines, comme demandé.

export const CYCLE_LENGTH = 7;

export interface CycleState {
  /** Lundi (AAAA-MM-JJ) de la semaine 1 du cycle en cours. */
  startMonday: string;
}

const DAY = 86_400_000;
const toUtc = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Lundi de la semaine d'une date AAAA-MM-JJ. */
export function mondayOf(iso: string): string {
  const t = toUtc(iso);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // lundi = 0
  return toIso(t - dow * DAY);
}

export function addDays(iso: string, n: number): string {
  return toIso(toUtc(iso) + n * DAY);
}

export interface WeekInfo {
  week: number;
  length: number;
  isDeload: boolean;
  /** Lundi de la prochaine semaine allégée. */
  nextDeloadMonday: string;
  weeksUntilDeload: number;
}

export function weekInfo(state: CycleState, todayIso: string): WeekInfo {
  const weeks = Math.floor((toUtc(mondayOf(todayIso)) - toUtc(state.startMonday)) / (7 * DAY));
  const idx = ((weeks % CYCLE_LENGTH) + CYCLE_LENGTH) % CYCLE_LENGTH;
  const week = idx + 1;
  const weeksUntilDeload = CYCLE_LENGTH - week;
  return {
    week, length: CYCLE_LENGTH, isDeload: week === CYCLE_LENGTH,
    nextDeloadMonday: addDays(mondayOf(todayIso), weeksUntilDeload * 7),
    weeksUntilDeload,
  };
}

/** Avancer la semaine allégée à la semaine en cours (proposée par le coach si les perfs baissent). */
export function deloadNow(todayIso: string): CycleState {
  return { startMonday: addDays(mondayOf(todayIso), -(CYCLE_LENGTH - 1) * 7) };
}
