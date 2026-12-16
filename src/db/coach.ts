import { db } from './schema';
import type { ChecklistDay, ProfileId } from './types';
import { getCycle, getExerciseHistory, setCycle } from './session';
import { applyKcal, coachAdvice, type Advice, type AdviceAction, type KcalAdjust } from '../domain/coach';
import { deloadNow, mondayOf, weekInfo, addDays } from '../domain/cycle';
import { isDeclining } from '../domain/progression';
import { EXERCISES } from '../data/exercises';
import { dayKeyOf } from '../data/program';
import { isoDay } from '../lib/dates';

export type ChecklistKey = 'creatine' | 'protein' | 'water' | 'sleep';

export async function getChecklist(profileId: ProfileId, date = isoDay()): Promise<ChecklistDay> {
  return (await db.checklist.get([profileId, date])) ?? { profileId, date, creatine: false, protein: false, water: false, sleep: false };
}

export async function toggleChecklist(profileId: ProfileId, key: ChecklistKey, value: boolean, date = isoDay()): Promise<void> {
  await db.transaction('rw', db.checklist, async () => {
    const cur = await getChecklist(profileId, date);
    await db.checklist.put({ ...cur, [key]: value });
  });
}

export async function getKcalAdjust(profileId: ProfileId): Promise<KcalAdjust | null> {
  return ((await db.meta.get(`kcal:${profileId}`))?.value as KcalAdjust | undefined) ?? null;
}

export async function loadAdvice(profileId: ProfileId, now = new Date()): Promise<Advice[]> {
  const today = isoDay(now);
  const yesterday = addDays(today, -1);
  const [cycle, pp, metrics, mmaY, kcal, checks, sets] = await Promise.all([
    getCycle(profileId),
    db.programs.get(profileId),
    db.bodyMetrics.where('profileId').equals(profileId).toArray(),
    db.mma.where('[profileId+date]').equals([profileId, yesterday]).first(),
    getKcalAdjust(profileId),
    db.checklist.where('profileId').equals(profileId).filter((c) => c.date > addDays(today, -7) && c.date <= today).toArray(),
    db.sets.where('profileId').equals(profileId).filter((s) => s.validatedAt > now.getTime() - 21 * 86_400_000).toArray(),
  ]);
  const week = weekInfo(cycle ?? { startMonday: mondayOf(today) }, today);
  const todayDay = pp?.program.days.find((d) => d.day === dayKeyOf(now));
  // Exercices travaillés ces 3 dernières semaines : la perf baisse-t-elle depuis 2 séances ?
  const ids = [...new Set(sets.map((s) => s.exerciseId))];
  const declining: string[] = [];
  for (const id of ids) {
    const h = await getExerciseHistory(profileId, id);
    if (isDeclining(h) && EXERCISES[id]) declining.push(EXERCISES[id]!.name);
  }
  return coachAdvice({
    today, week, declining,
    intenseMmaYesterday: mmaY && mmaY.intensity >= 7 ? mmaY.intensity : null,
    todayIsMuscu: todayDay?.kind === 'muscu' && todayDay.exercises.length > 0,
    weights: metrics.filter((m) => m.weightKg !== undefined).map((m) => ({ date: m.date, kg: m.weightKg! })),
    waists: metrics.filter((m) => m.waistCm !== undefined).map((m) => ({ date: m.date, cm: m.waistCm! })),
    kcalAdjust: kcal,
    goodNights: checks.length >= 3 ? checks.filter((c) => c.sleep).length : null,
  });
}

export async function applyAdvice(profileId: ProfileId, kind: AdviceAction, today = isoDay()): Promise<void> {
  if (kind === 'deload') {
    await setCycle(profileId, deloadNow(today));
    return;
  }
  const cur = await getKcalAdjust(profileId);
  await db.meta.put({ key: `kcal:${profileId}`, value: applyKcal(cur, kind, today) });
}
