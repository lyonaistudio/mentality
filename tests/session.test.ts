import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/schema';
import {
  cancelSession, deleteSet, finishSession, getActiveSession, getCycle, getExerciseHistory,
  setFeedback, startSession, updateCursor, validateSet,
} from '../src/db/session';
import { DEFAULT_PROGRAM } from '../src/data/program';
import { exportProgram, parseProgram } from '../src/domain/programFile';

const monday = DEFAULT_PROGRAM.days[0]!;

beforeEach(async () => {
  db.close();
  await db.delete();
  await db.open();
});

describe('séance et sauvegarde locale', () => {
  it('chaque série est écrite dès sa validation, avec le repos qui démarre', async () => {
    const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    expect(await getCycle('zonzal')).toBeDefined();
    await validateSet(s, 'incline-db-press', 22, 10, { endsAt: 123, totalSec: 150 }, false);
    expect(await db.sets.count()).toBe(1);
    const again = await db.sessions.get(s.id);
    expect(again?.cursor.restEndsAt).toBe(123);
  });

  it('reprise exacte : le curseur (exercice, brouillon, repos) survit à une « fermeture »', async () => {
    const s = await startSession('toto', 'lundi', 'normale', monday.exercises, false);
    await updateCursor(s.id, { phase: 'exercise', exerciseIndex: 2, draft: { exerciseId: 'cable-fly-mid', kg: 15, reps: 12 } });
    db.close();
    await db.open();
    const resumed = await getActiveSession('toto');
    expect(resumed?.cursor).toMatchObject({ phase: 'exercise', exerciseIndex: 2, draft: { kg: 15, reps: 12 } });
  });

  it('une seule séance en cours par profil, profils séparés', async () => {
    await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await expect(startSession('zonzal', 'lundi', 'normale', monday.exercises, false)).rejects.toThrow();
    await expect(startSession('toto', 'lundi', 'normale', monday.exercises, false)).resolves.toBeDefined();
  });

  it('la dernière série demande le ressenti, puis on peut le donner', async () => {
    const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await validateSet(s, 'incline-db-press', 22, 10, null, true);
    expect((await db.sessions.get(s.id))?.cursor.pendingRir).toBe('incline-db-press');
    await setFeedback(s, 'incline-db-press', 2);
    expect((await db.sessions.get(s.id))?.cursor.pendingRir).toBeUndefined();
  });

  it('annuler une série renumérote les suivantes', async () => {
    const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    const a = await validateSet(s, 'incline-db-press', 22, 10, null, false);
    await validateSet(s, 'incline-db-press', 22, 9, null, false);
    await deleteSet(a.id);
    const left = await db.sets.toArray();
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ reps: 9, setIndex: 0 });
  });

  it('on ne peut pas annuler une séance qui contient des séries', async () => {
    const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await validateSet(s, 'incline-db-press', 22, 10, null, false);
    expect(await cancelSession(s.id)).toBe(false);
    expect(await db.sets.count()).toBe(1);
  });

  it('historique : du plus récent au plus ancien, avec le ressenti', async () => {
    const s1 = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await validateSet(s1, 'incline-db-press', 20, 10, null, true);
    await setFeedback(s1, 'incline-db-press', 1);
    await finishSession(s1.id);
    await new Promise((r) => setTimeout(r, 5));
    const s2 = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await validateSet(s2, 'incline-db-press', 22, 8, null, false);
    const h = await getExerciseHistory('zonzal', 'incline-db-press');
    expect(h.map((x) => x.sets[0]!.kg)).toEqual([22, 20]);
    expect(h[1]!.rir).toBe(1);
    const others = await getExerciseHistory('toto', 'incline-db-press');
    expect(others).toEqual([]);
  });
});

describe('fichier de programme', () => {
  it('aller-retour export → import', () => {
    const res = parseProgram(exportProgram(DEFAULT_PROGRAM));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.program).toEqual(DEFAULT_PROGRAM);
  });
  it('refuse un fichier invalide sans rien casser', () => {
    expect(parseProgram('pas du json').ok).toBe(false);
    expect(parseProgram('{"type":"autre"}').ok).toBe(false);
    const bad = JSON.parse(exportProgram(DEFAULT_PROGRAM));
    bad.program.days[0].exercises[0].exerciseId = 'inconnu';
    expect(parseProgram(JSON.stringify(bad)).ok).toBe(false);
  });
});
