// Séances : chaque série est écrite dans IndexedDB dès sa validation.
import { db } from './schema';
import type { ExerciseFeedback, ProfileId, Session, SessionCursor, SessionKind, SetEntry } from './types';
import type { DayKey, Program, ProgramExercise } from '../data/program';
import { DEFAULT_PROGRAM } from '../data/program';
import { EXERCISES } from '../data/exercises';
import type { PastExercise } from '../domain/progression';
import { addDays, mondayOf, type CycleState } from '../domain/cycle';
import { isoDay } from '../lib/dates';

export async function getActiveSession(profileId: ProfileId): Promise<Session | undefined> {
  return db.sessions.where('profileId').equals(profileId).filter((s) => s.status === 'en cours').first();
}

/** Cycle du profil ; créé au premier entraînement (semaine 1 = semaine en cours). */
export async function getCycle(profileId: ProfileId): Promise<CycleState | undefined> {
  return (await db.meta.get(`cycle:${profileId}`))?.value as CycleState | undefined;
}

export async function setCycle(profileId: ProfileId, state: CycleState): Promise<void> {
  await db.meta.put({ key: `cycle:${profileId}`, value: state });
}

export async function startSession(
  profileId: ProfileId, day: DayKey, kind: SessionKind, plan: ProgramExercise[], catchUp: boolean,
): Promise<Session> {
  const now = Date.now();
  const session: Session = {
    id: crypto.randomUUID(), profileId, date: isoDay(new Date(now)), day, kind, catchUp,
    startedAt: now, status: 'en cours',
    plan: plan.map((e) => ({ ...e })),
    cursor: { exerciseIndex: 0, phase: 'warmup' },
  };
  await db.transaction('rw', db.sessions, db.meta, async () => {
    const running = await getActiveSession(profileId);
    if (running) throw new Error('Une séance est déjà en cours.');
    await db.sessions.add(session);
    if (!(await getCycle(profileId))) await setCycle(profileId, { startMonday: mondayOf(session.date) });
  });
  return session;
}

export async function updateCursor(sessionId: string, patch: Partial<SessionCursor>, clear: (keyof SessionCursor)[] = []): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId);
    if (!s) return;
    const cursor: SessionCursor = { ...s.cursor, ...patch };
    for (const k of clear) delete cursor[k];
    await db.sessions.update(sessionId, { cursor });
  });
}

export async function replacePlan(sessionId: string, plan: ProgramExercise[], kind: SessionKind): Promise<void> {
  await db.sessions.update(sessionId, { plan, kind });
}

/** Valide une série : écriture immédiate + démarrage du repos, dans une seule transaction. */
export async function validateSet(
  session: Session, exerciseId: string, kg: number, reps: number,
  rest: { endsAt: number; totalSec: number } | null, isLastSetOfExercise: boolean,
): Promise<SetEntry> {
  return db.transaction('rw', db.sets, db.sessions, async () => {
    const count = await db.sets.where('sessionId').equals(session.id).filter((s) => s.exerciseId === exerciseId).count();
    const entry: SetEntry = {
      id: crypto.randomUUID(), sessionId: session.id, profileId: session.profileId, exerciseId,
      setIndex: count, kg, reps, validatedAt: Date.now(), warmup: false,
    };
    await db.sets.add(entry);
    const s = await db.sessions.get(session.id);
    if (s) {
      const cursor: SessionCursor = { ...s.cursor };
      delete cursor.draft;
      if (rest) { cursor.restEndsAt = rest.endsAt; cursor.restTotalSec = rest.totalSec; }
      else { delete cursor.restEndsAt; delete cursor.restTotalSec; }
      if (isLastSetOfExercise) cursor.pendingRir = exerciseId;
      await db.sessions.update(session.id, { cursor });
    }
    return entry;
  });
}

export async function updateSet(id: string, kg: number, reps: number): Promise<void> {
  await db.sets.update(id, { kg, reps });
}

/** Annule une série et renumérote les suivantes. */
export async function deleteSet(id: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const s = await db.sets.get(id);
    if (!s) return;
    await db.sets.delete(id);
    const rest = (await db.sets.where('sessionId').equals(s.sessionId).filter((x) => x.exerciseId === s.exerciseId).toArray())
      .sort((a, b) => a.validatedAt - b.validatedAt);
    await Promise.all(rest.map((x, i) => db.sets.update(x.id, { setIndex: i })));
  });
}

export async function setFeedback(session: Session, exerciseId: string, rir: ExerciseFeedback['rir']): Promise<void> {
  await db.transaction('rw', db.exerciseFeedback, db.sessions, async () => {
    await db.exerciseFeedback.put({ sessionId: session.id, exerciseId, profileId: session.profileId, rir });
    const s = await db.sessions.get(session.id);
    if (s && s.cursor.pendingRir === exerciseId) {
      const cursor = { ...s.cursor };
      delete cursor.pendingRir;
      await db.sessions.update(session.id, { cursor });
    }
  });
}

export async function finishSession(sessionId: string): Promise<void> {
  await db.sessions.update(sessionId, { status: 'terminée', endedAt: Date.now() });
}

/** Annuler n'est possible que si aucune série n'a été validée : on ne perd jamais une série. */
export async function cancelSession(sessionId: string): Promise<boolean> {
  return db.transaction('rw', db.sessions, db.sets, async () => {
    if ((await db.sets.where('sessionId').equals(sessionId).count()) > 0) return false;
    await db.sessions.delete(sessionId);
    return true;
  });
}

/** Historique d'un exercice, du plus récent au plus ancien, hors séance indiquée. */
export async function getExerciseHistory(profileId: ProfileId, exerciseId: string, excludeSessionId?: string): Promise<(PastExercise & { sessionId: string; startedAt: number })[]> {
  const sets = await db.sets.where('[profileId+exerciseId]').equals([profileId, exerciseId]).toArray();
  const bySession = new Map<string, SetEntry[]>();
  for (const s of sets) {
    if (s.warmup || s.sessionId === excludeSessionId) continue;
    const list = bySession.get(s.sessionId) ?? [];
    list.push(s);
    bySession.set(s.sessionId, list);
  }
  const ids = [...bySession.keys()];
  const [sessions, feedback] = await Promise.all([
    db.sessions.bulkGet(ids),
    db.exerciseFeedback.bulkGet(ids.map((id) => [id, exerciseId] as [string, string])),
  ]);
  return ids
    .map((id, i) => {
      const sess = sessions[i];
      const list = bySession.get(id)!.sort((a, b) => a.setIndex - b.setIndex);
      const rir = feedback[i]?.rir;
      return sess ? {
        sessionId: id, startedAt: sess.startedAt, date: sess.date,
        kind: sess.kind, sets: list.map((s) => ({ kg: s.kg, reps: s.reps })),
        ...(rir === undefined ? {} : { rir }),
      } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.startedAt - a.startedAt);
}

/** MMA intense (≥ 7/10) la veille de la date donnée. */
export async function intenseMmaBefore(profileId: ProfileId, date: string): Promise<boolean> {
  const y = addDays(date, -1);
  const list = await db.mma.where('[profileId+date]').equals([profileId, y]).toArray();
  return list.some((m) => m.intensity >= 7);
}

export async function saveMma(profileId: ProfileId, date: string, durationMin: number, intensity: number): Promise<void> {
  await db.transaction('rw', db.mma, async () => {
    const existing = await db.mma.where('[profileId+date]').equals([profileId, date]).first();
    if (existing) await db.mma.update(existing.id, { durationMin, intensity });
    else await db.mma.add({ id: crypto.randomUUID(), profileId, date, durationMin, intensity, createdAt: Date.now() });
  });
}

export async function deleteMma(id: string): Promise<void> {
  await db.mma.delete(id);
}

export async function getStep(profileId: ProfileId, exerciseId: string): Promise<number> {
  const s = await db.exerciseSettings.get([profileId, exerciseId]);
  return s?.step ?? EXERCISES[exerciseId]?.step ?? 2.5;
}

export async function setStep(profileId: ProfileId, exerciseId: string, step: number): Promise<void> {
  await db.exerciseSettings.put({ profileId, exerciseId, step });
}

export async function saveProgram(profileId: ProfileId, program: Program): Promise<void> {
  await db.programs.put({ profileId, program, updatedAt: Date.now() });
}

export async function resetProgram(profileId: ProfileId): Promise<void> {
  await saveProgram(profileId, structuredClone(DEFAULT_PROGRAM));
}
