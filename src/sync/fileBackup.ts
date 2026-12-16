// Sauvegarde dans un fichier JSON (Fichiers d'iPhone, AirDrop…), avec rappel mensuel.
import { db } from '../db/schema';
import type { Profile, ProfileId } from '../db/types';
import { saveTextFile } from '../lib/files';
import { isoDay } from '../lib/dates';
import { buildSnapshot, parseSnapshot, restoreSnapshot, snapshotRows, type RestoreResult, type Snapshot } from './snapshot';

export const EXPORT_REMINDER_DAYS = 30;
const key = (id: ProfileId) => `export:${id}`;

export async function lastExportAt(id: ProfileId): Promise<number | null> {
  return ((await db.meta.get(key(id)))?.value as number | undefined) ?? null;
}

export async function exportToFile(profile: Profile): Promise<'enregistré' | 'annulé'> {
  const snap = await buildSnapshot(profile.id);
  const r = await saveTextFile(`mentality-sauvegarde-${profile.name.toLowerCase()}-${isoDay()}.json`, JSON.stringify(snap));
  if (r === 'annulé') return 'annulé';
  await db.meta.put({ key: key(profile.id), value: Date.now() });
  return 'enregistré';
}

/** Rappel mensuel : un mois après le dernier export (ou après la première séance s'il n'y en a jamais eu). */
export async function exportReminderDue(id: ProfileId, now = Date.now()): Promise<boolean> {
  const last = await lastExportAt(id);
  const first = await db.sessions.where('profileId').equals(id).filter((s) => s.status === 'terminée').toArray()
    .then((l) => (l.length ? Math.min(...l.map((s) => s.startedAt)) : null));
  if (first === null) return false;
  return now - (last ?? first) >= EXPORT_REMINDER_DAYS * 86_400_000;
}

export type ImportCheck = { ok: true; snapshot: Snapshot; rows: number; sessions: number } | { ok: false; error: string };

export function checkImport(text: string, target: Profile): ImportCheck {
  const p = parseSnapshot(text);
  if (!p.ok) return p;
  if (p.snapshot.profileId !== target.id) {
    return { ok: false, error: `Ce fichier est la sauvegarde de ${p.snapshot.profile.name} : choisis ce profil avant de l’importer.` };
  }
  return { ok: true, snapshot: p.snapshot, rows: snapshotRows(p.snapshot), sessions: p.snapshot.sessions.length };
}

export const importSnapshot = (s: Snapshot, target: ProfileId): Promise<RestoreResult> => restoreSnapshot(s, target);
