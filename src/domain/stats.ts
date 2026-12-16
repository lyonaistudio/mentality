// Calculs du Bilan : régularité, séries par muscle, courbes, poids lissé.
import { addDays, mondayOf } from './cycle';
import { bestE1rm, volume, type LoggedSet } from './records';
import type { MuscleGroup } from '../data/exercises';

export interface SessionLite { date: string; status: string; kind: string }

/** Régularité : séances terminées cette semaine (jours distincts) et série de semaines complètes. */
export function regularity(sessions: SessionLite[], todayIso: string, target: number): { done: number; target: number; streak: number; thisWeekComplete: boolean } {
  const done = sessions.filter((s) => s.status === 'terminée');
  const perWeek = new Map<string, Set<string>>();
  for (const s of done) {
    const m = mondayOf(s.date);
    const set = perWeek.get(m) ?? new Set<string>();
    set.add(s.date);
    perWeek.set(m, set);
  }
  const thisMonday = mondayOf(todayIso);
  const count = (m: string) => perWeek.get(m)?.size ?? 0;
  const thisWeek = count(thisMonday);
  const thisWeekComplete = target > 0 && thisWeek >= target;
  let streak = thisWeekComplete ? 1 : 0;
  let m = addDays(thisMonday, -7);
  while (target > 0 && count(m) >= target) { streak++; m = addDays(m, -7); }
  return { done: thisWeek, target, streak, thisWeekComplete };
}

export interface SetLite { exerciseId: string; date: string; kg: number; reps: number; warmup?: boolean }

/** Séries de travail de la semaine par groupe musculaire (principal = 1, secondaire = 0,5). */
export function muscleSets(
  sets: SetLite[], weekMonday: string,
  groupsOf: (exerciseId: string) => { primary: MuscleGroup; secondary: MuscleGroup[] } | undefined,
): Map<MuscleGroup, number> {
  const end = addDays(weekMonday, 6);
  const out = new Map<MuscleGroup, number>();
  for (const s of sets) {
    if (s.warmup || s.date < weekMonday || s.date > end) continue;
    const g = groupsOf(s.exerciseId);
    if (!g) continue;
    out.set(g.primary, (out.get(g.primary) ?? 0) + 1);
    for (const sec of g.secondary) out.set(sec, (out.get(sec) ?? 0) + 0.5);
  }
  return out;
}

export interface ExercisePoint { t: number; date: string; topKg: number; e1rm: number; volume: number; sets: LoggedSet[] }

/** Une valeur par séance, de la plus ancienne à la plus récente. */
export function exerciseSeries(history: { date: string; startedAt: number; sets: LoggedSet[] }[], perHand: boolean): ExercisePoint[] {
  return [...history]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((h) => ({
      t: h.startedAt, date: h.date, sets: h.sets,
      topKg: Math.max(...h.sets.map((s) => s.kg)),
      e1rm: Math.round(bestE1rm(h.sets) * 10) / 10,
      volume: Math.round(volume(h.sets, perHand)),
    }));
}

/** Moyenne lissée : moyenne des 3 dernières pesées (≈ 3 semaines). */
export function smoothed(values: number[], window = 3): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 10) / 10;
  });
}

export interface BodyReading { message: string; tone: 'bien' | 'attention' | 'neutre' }

const DAY_MS = 86_400_000;

/**
 * Muscle ou gras ? On regarde le rythme de prise de poids (moyenne lissée, cible
 * 0,2 à 0,3 kg par semaine). Le tour de taille est FACULTATIF : s'il est mesuré,
 * il affine la lecture ; sinon on ne le réclame pas.
 * weights / waists : du plus ancien au plus récent.
 */
export function bodyReading(weights: { date: string; kg: number }[], waists: { date: string; cm: number }[]): BodyReading {
  if (weights.length < 2) return { tone: 'neutre', message: 'Pèse-toi une fois par semaine, le matin à jeun : la tendance apparaîtra après quelques pesées.' };
  const sm = smoothed(weights.map((w) => w.kg));
  const dKg = Math.round((sm[sm.length - 1]! - sm[0]!) * 10) / 10;
  const weeks = Math.max(1, (Date.parse(weights[weights.length - 1]!.date) - Date.parse(weights[0]!.date)) / (7 * DAY_MS));
  const rate = Math.round((dKg / weeks) * 100) / 100;
  const f1 = (n: number) => `${n > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)}`;
  const dWaist = waists.length >= 2 ? Math.round((waists[waists.length - 1]!.cm - waists[0]!.cm) * 10) / 10 : null;
  const base = `Poids ${f1(dKg)} kg, soit ${f1(rate)} kg par semaine`;

  if (dWaist !== null && dWaist > 1) {
    return { tone: 'attention', message: `${base}, et tour de taille ${f1(dWaist)} cm : une partie est du gras, réduis un peu les calories.` };
  }
  if (rate > 0.4) return { tone: 'attention', message: `${base} : c’est plus que la cible (0,2 à 0,3 kg). Réduis un peu les calories pour limiter le gras.` };
  if (rate < 0.1) return { tone: 'attention', message: `${base} : pour prendre du muscle, la balance doit monter doucement (0,2 à 0,3 kg par semaine).` };
  const waistNote = dWaist !== null ? ` Tour de taille ${f1(dWaist)} cm : tu prends surtout du muscle.` : '';
  return { tone: 'bien', message: `${base} : dans la cible pour une prise de muscle sèche.${waistNote}` };
}

/** Graduations « propres » pour un axe (3 à 5 valeurs rondes). */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}
