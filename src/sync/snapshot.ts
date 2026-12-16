// Photo complète des données d'un profil : sert à la sauvegarde en ligne et à l'export JSON.
import { CURRENT_VERSION, db } from '../db/schema';
import type {
  BodyMetric, ChecklistDay, ExerciseFeedback, ExerciseSetting, MetaEntry, MmaEntry, Profile, ProfileId, ProfileProgram, Session, SetEntry,
} from '../db/types';

export const SNAPSHOT_TYPE = 'mentality-sauvegarde';

export interface Snapshot {
  type: typeof SNAPSHOT_TYPE;
  version: 1;
  schemaVersion: number;
  profileId: ProfileId;
  exportedAt: number;
  profile: Profile;
  program: ProfileProgram | null;
  exerciseSettings: ExerciseSetting[];
  sessions: Session[];
  sets: SetEntry[];
  exerciseFeedback: ExerciseFeedback[];
  mma: MmaEntry[];
  bodyMetrics: BodyMetric[];
  checklist: ChecklistDay[];
  meta: MetaEntry[];
}

/** Clés « meta » qui appartiennent aux données du profil (pas les réglages de l'appareil). */
export const profileMetaKeys = (id: ProfileId) => [`cycle:${id}`, `kcal:${id}`, `duel:${id}`];

const PROFILE_TABLES = ['exerciseSettings', 'sessions', 'sets', 'exerciseFeedback', 'mma', 'bodyMetrics', 'checklist'] as const;

export async function buildSnapshot(profileId: ProfileId): Promise<Snapshot> {
  return db.transaction('r', [db.profiles, db.programs, db.meta, ...PROFILE_TABLES.map((t) => db.table(t))], async () => {
    const profile = await db.profiles.get(profileId);
    if (!profile) throw new Error('Profil introuvable');
    const by = <T>(t: string) => db.table<T>(t).where('profileId').equals(profileId).toArray();
    const [program, exerciseSettings, sessions, sets, exerciseFeedback, mma, bodyMetrics, checklist, meta] = await Promise.all([
      db.programs.get(profileId),
      by<ExerciseSetting>('exerciseSettings'), by<Session>('sessions'), by<SetEntry>('sets'), by<ExerciseFeedback>('exerciseFeedback'),
      by<MmaEntry>('mma'), by<BodyMetric>('bodyMetrics'), by<ChecklistDay>('checklist'),
      db.meta.bulkGet(profileMetaKeys(profileId)),
    ]);
    return {
      type: SNAPSHOT_TYPE, version: 1, schemaVersion: CURRENT_VERSION, profileId, exportedAt: Date.now(),
      profile, program: program ?? null, exerciseSettings, sessions, sets, exerciseFeedback, mma, bodyMetrics, checklist,
      meta: meta.filter((m): m is MetaEntry => !!m),
    };
  });
}

/** Lignes d'historique : ce qui ne doit jamais disparaître. */
export const snapshotRows = (s: Pick<Snapshot, 'sessions' | 'sets' | 'mma' | 'bodyMetrics' | 'checklist' | 'exerciseFeedback'>) =>
  s.sessions.length + s.sets.length + s.mma.length + s.bodyMetrics.length + s.checklist.length + s.exerciseFeedback.length;

export type ParseResult = { ok: true; snapshot: Snapshot } | { ok: false; error: string };

export function parseSnapshot(text: string): ParseResult {
  let o: Partial<Snapshot>;
  try { o = JSON.parse(text) as Partial<Snapshot>; } catch { return { ok: false, error: 'Ce fichier n’est pas une sauvegarde Mentality.' }; }
  if (!o || o.type !== SNAPSHOT_TYPE) return { ok: false, error: 'Ce fichier n’est pas une sauvegarde Mentality.' };
  if (o.version !== 1) return { ok: false, error: 'Sauvegarde d’une version plus récente de Mentality : mets l’appli à jour.' };
  if (typeof o.schemaVersion !== 'number' || o.schemaVersion > CURRENT_VERSION) return { ok: false, error: 'Sauvegarde d’une version plus récente de Mentality : mets l’appli à jour.' };
  if (o.profileId !== 'zonzal' && o.profileId !== 'toto') return { ok: false, error: 'Profil inconnu dans la sauvegarde.' };
  if (!o.profile || o.profile.id !== o.profileId) return { ok: false, error: 'Sauvegarde incomplète.' };
  for (const k of [...PROFILE_TABLES, 'meta'] as const) {
    const list = o[k];
    if (!Array.isArray(list)) return { ok: false, error: 'Sauvegarde incomplète.' };
    if (k !== 'meta' && list.some((r) => !r || (r as { profileId?: string }).profileId !== o.profileId)) {
      return { ok: false, error: 'Sauvegarde incohérente : elle mélange deux profils.' };
    }
  }
  return { ok: true, snapshot: o as Snapshot };
}

export type RestoreResult = { ok: true; rows: number } | { ok: false; error: string };

/**
 * Remplace toutes les données du profil par la sauvegarde, en une seule transaction
 * (en cas d'erreur, rien n'est modifié). Une sauvegarde vide ne remplace jamais un historique.
 */
export async function restoreSnapshot(s: Snapshot, target: ProfileId): Promise<RestoreResult> {
  if (s.profileId !== target) {
    return { ok: false, error: `Cette sauvegarde est celle de ${s.profile.name} : choisis ce profil avant de la restaurer.` };
  }
  const rows = snapshotRows(s);
  const tables = [db.profiles, db.programs, db.meta, ...PROFILE_TABLES.map((t) => db.table(t))];
  return db.transaction('rw', tables, async (): Promise<RestoreResult> => {
    if (rows === 0) {
      const local = await Promise.all(PROFILE_TABLES.map((t) => db.table(t).where('profileId').equals(target).count()));
      if (local.reduce((a, b) => a + b, 0) > 0) return { ok: false, error: 'Cette sauvegarde est vide : elle n’effacera pas ton historique.' };
    }
    for (const t of PROFILE_TABLES) {
      await db.table(t).where('profileId').equals(target).delete();
      await db.table(t).bulkPut(s[t] as unknown[]);
    }
    await db.profiles.put(s.profile);
    if (s.program) await db.programs.put(s.program);
    await db.meta.bulkDelete(profileMetaKeys(target));
    await db.meta.bulkPut(s.meta.filter((m) => profileMetaKeys(target).includes(m.key)));
    return { ok: true, rows };
  });
}
