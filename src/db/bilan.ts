// Données du Bilan : pesées hebdomadaires, tour de taille mensuel, export du Duel.
import { db } from './schema';
import type { Profile, ProfileId } from './types';
import { updateProfile } from './repo';
import { addDays, mondayOf } from '../domain/cycle';
import { bestE1rm } from '../domain/records';
import { DUEL_FILE_TYPE, type DuelFile } from '../domain/duel';
import { isoDay } from '../lib/dates';

/** Une pesée par semaine : la nouvelle remplace celle déjà saisie cette semaine. */
export async function saveWeeklyWeight(profileId: ProfileId, kg: number, today = isoDay()): Promise<void> {
  const monday = mondayOf(today);
  const end = addDays(monday, 6);
  await db.transaction('rw', db.bodyMetrics, db.profiles, async () => {
    const week = await db.bodyMetrics.where('profileId').equals(profileId)
      .filter((m) => m.weightKg !== undefined && m.date >= monday && m.date <= end && m.date !== today).toArray();
    for (const m of week) {
      if (m.waistCm !== undefined) await db.bodyMetrics.update(m.id, { weightKg: undefined });
      else await db.bodyMetrics.delete(m.id);
    }
  });
  await updateProfile(profileId, { weightKg: kg });
  // updateProfile n'écrit rien si le poids est identique : on garantit la pesée du jour.
  const row = await db.bodyMetrics.where('[profileId+date]').equals([profileId, today]).first();
  if (!row) await db.bodyMetrics.add({ id: crypto.randomUUID(), profileId, date: today, weightKg: kg });
  else if (row.weightKg !== kg) await db.bodyMetrics.update(row.id, { weightKg: kg });
}

/** Un tour de taille par mois : le nouveau remplace celui du mois. */
export async function saveMonthlyWaist(profileId: ProfileId, cm: number, today = isoDay()): Promise<void> {
  const month = today.slice(0, 7);
  await db.transaction('rw', db.bodyMetrics, async () => {
    const same = await db.bodyMetrics.where('profileId').equals(profileId)
      .filter((m) => m.waistCm !== undefined && m.date.startsWith(month)).toArray();
    for (const m of same) {
      if (m.date === today) continue;
      if (m.weightKg !== undefined) await db.bodyMetrics.update(m.id, { waistCm: undefined });
      else await db.bodyMetrics.delete(m.id);
    }
    const row = await db.bodyMetrics.where('[profileId+date]').equals([profileId, today]).first();
    if (row) await db.bodyMetrics.update(row.id, { waistCm: cm });
    else await db.bodyMetrics.add({ id: crypto.randomUUID(), profileId, date: today, waistCm: cm });
  });
}

export async function muscuDaysTarget(profileId: ProfileId): Promise<number> {
  const pp = await db.programs.get(profileId);
  return pp?.program.days.filter((d) => d.kind === 'muscu' && d.exercises.length > 0).length ?? 4;
}

/** Nombre de semaines complètes depuis le début (pas seulement la série en cours). */
export function countCompleteWeeks(dates: string[], target: number): number {
  const perWeek = new Map<string, Set<string>>();
  for (const d of dates) {
    const m = mondayOf(d);
    perWeek.set(m, (perWeek.get(m) ?? new Set()).add(d));
  }
  return [...perWeek.values()].filter((s) => s.size >= target).length;
}

export async function buildDuelFile(profile: Profile): Promise<DuelFile> {
  const [sessions, sets, metrics, target] = await Promise.all([
    db.sessions.where('profileId').equals(profile.id).filter((s) => s.status === 'terminée').toArray(),
    db.sets.where('profileId').equals(profile.id).toArray(),
    db.bodyMetrics.where('profileId').equals(profile.id).toArray(),
    muscuDaysTarget(profile.id),
  ]);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const grouped = new Map<string, Map<string, { kg: number; reps: number }[]>>();
  for (const s of sets) {
    const sess = byId.get(s.sessionId);
    if (!sess || s.warmup) continue;
    const ex = grouped.get(s.exerciseId) ?? new Map();
    ex.set(sess.id, [...(ex.get(sess.id) ?? []), { kg: s.kg, reps: s.reps }]);
    grouped.set(s.exerciseId, ex);
  }
  const exercises: DuelFile['exercises'] = {};
  for (const [exId, perSession] of grouped) {
    exercises[exId] = [...perSession.entries()]
      .map(([sid, list]) => ({ startedAt: byId.get(sid)!.startedAt, date: byId.get(sid)!.date, e1rm: Math.round(bestE1rm(list) * 10) / 10 }))
      .sort((a, b) => a.startedAt - b.startedAt)
      .map(({ date, e1rm }) => ({ date, e1rm }));
  }
  const dates = sessions.map((s) => s.date).sort();
  return {
    type: DUEL_FILE_TYPE, version: 1, name: profile.name, profileId: profile.id,
    exportedAt: new Date().toISOString(), startWeightKg: profile.startWeightKg,
    weights: metrics.filter((m) => m.weightKg !== undefined).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ date: m.date, kg: m.weightKg! })),
    sessionDates: dates,
    completeWeeks: countCompleteWeeks(dates, target),
    exercises,
  };
}
