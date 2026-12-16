import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  BodyMetric, ChecklistDay, ExerciseFeedback, ExerciseSetting, MetaEntry, MmaEntry,
  Profile, ProfileProgram, Session, SetEntry,
} from './types';
import { DEFAULT_PROGRAM } from '../data/program';

export const DB_NAME = 'mentality';

/**
 * Historique des versions du schéma.
 * RÈGLE : on n'édite jamais une version publiée. Toute évolution = nouvelle version
 * avec, si besoin, une fonction upgrade() qui transforme les données sans rien effacer.
 * Le test tests/migrations.test.ts ouvre une base à chaque ancienne version et vérifie
 * que l'historique survit à la mise à jour.
 */
export const SCHEMA_VERSIONS: { version: number; stores: Record<string, string> }[] = [
  {
    version: 1,
    stores: {
      profiles: 'id',
      programs: 'profileId',
      exerciseSettings: '[profileId+exerciseId], profileId',
      sessions: 'id, profileId, [profileId+date], status',
      sets: 'id, sessionId, profileId, [profileId+exerciseId], validatedAt',
      exerciseFeedback: '[sessionId+exerciseId], profileId',
      mma: 'id, profileId, [profileId+date]',
      bodyMetrics: 'id, profileId, [profileId+date]',
      checklist: '[profileId+date], profileId',
      meta: 'key',
    },
  },
];

export const CURRENT_VERSION = SCHEMA_VERSIONS[SCHEMA_VERSIONS.length - 1]!.version;

export const SEED_PROFILES: Profile[] = [
  { id: 'zonzal', name: 'Zonzal', heightCm: 180, startWeightKg: 75, weightKg: 75, age: 21, createdAt: 0 },
  { id: 'toto', name: 'Toto', heightCm: 170, startWeightKg: 72, weightKg: 72, age: 27, createdAt: 0 },
];

export class MentalityDB extends Dexie {
  profiles!: EntityTable<Profile, 'id'>;
  programs!: EntityTable<ProfileProgram, 'profileId'>;
  exerciseSettings!: Table<ExerciseSetting, [string, string]>;
  sessions!: EntityTable<Session, 'id'>;
  sets!: EntityTable<SetEntry, 'id'>;
  exerciseFeedback!: Table<ExerciseFeedback, [string, string]>;
  mma!: EntityTable<MmaEntry, 'id'>;
  bodyMetrics!: EntityTable<BodyMetric, 'id'>;
  checklist!: Table<ChecklistDay, [string, string]>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    for (const v of SCHEMA_VERSIONS) this.version(v.version).stores(v.stores);

    // Premier lancement uniquement (base inexistante) : profils et programme.
    this.on('populate', async (tx) => {
      const now = Date.now();
      for (const p of SEED_PROFILES) {
        await tx.table('profiles').add({ ...p, createdAt: now });
        await tx.table('programs').add({ profileId: p.id, program: structuredClone(DEFAULT_PROGRAM), updatedAt: now });
      }
    });
  }
}

export const db = new MentalityDB();

/** Demande à Safari de ne pas purger les données (stockage persistant). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
