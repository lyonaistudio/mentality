import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { CURRENT_VERSION, MentalityDB, SCHEMA_VERSIONS } from '../src/db/schema';

/**
 * Pour CHAQUE version passée du schéma : on crée une base à cette version avec un
 * historique, puis on l'ouvre avec le code actuel. Rien ne doit disparaître.
 */
describe('migrations du schéma', () => {
  it('les versions sont strictement croissantes', () => {
    const v = SCHEMA_VERSIONS.map((s) => s.version);
    expect([...v].sort((a, b) => a - b)).toEqual(v);
    expect(new Set(v).size).toBe(v.length);
  });

  for (const old of SCHEMA_VERSIONS) {
    it(`une base en version ${old.version} garde son historique en passant à la ${CURRENT_VERSION}`, async () => {
      const name = `mig-test-${old.version}-${Math.random()}`;
      const legacy = new Dexie(name);
      for (const v of SCHEMA_VERSIONS.filter((s) => s.version <= old.version)) legacy.version(v.version).stores(v.stores);
      await legacy.open();
      await legacy.table('profiles').add({ id: 'zonzal', name: 'Zonzal', heightCm: 180, startWeightKg: 75, weightKg: 77, age: 21, createdAt: 1 });
      await legacy.table('sets').bulkAdd(
        Array.from({ length: 50 }, (_, i) => ({
          id: `s${i}`, sessionId: 'sess', profileId: 'zonzal', exerciseId: 'squat', setIndex: i % 4,
          kg: 80 + i, reps: 8, validatedAt: i, warmup: false,
        })),
      );
      legacy.close();

      const current = new MentalityDB(name);
      await current.open();
      expect(current.verno).toBe(CURRENT_VERSION);
      expect(await current.sets.count()).toBe(50);
      const p = await current.profiles.get('zonzal');
      // Le profil existant n'est pas réécrit par les données de départ.
      expect(p?.weightKg).toBe(77);
      expect(await current.profiles.count()).toBe(1);
      current.close();
      await Dexie.delete(name);
    });
  }

  it('une base neuve reçoit les deux profils et leur programme', async () => {
    const name = `fresh-${Math.random()}`;
    const fresh = new MentalityDB(name);
    await fresh.open();
    const profiles = await fresh.profiles.toArray();
    expect(profiles.map((p) => p.name).sort()).toEqual(['Toto', 'Zonzal']);
    expect(await fresh.programs.count()).toBe(2);
    fresh.close();
    await Dexie.delete(name);
  });
});
