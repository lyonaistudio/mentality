// Sauvegarde en ligne : 5 versions par code de récupération, jamais écrasée par une base vide.

export interface KV {
  get(key: string, type: 'text'): Promise<string | null>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  put(key: string, value: string | ArrayBuffer): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export const MAX_VERSIONS = 5;
/** Plusieurs envois rapprochés (moins d'une heure) mettent à jour la même version. */
export const MERGE_WINDOW_MS = 60 * 60 * 1000;
export const MAX_BYTES = 8 * 1024 * 1024;

export interface BackupVersion {
  slot: number;
  at: number;
  /** Nombre total de lignes d'historique (séances, séries, pesées, MMA…). */
  rows: number;
  sessions: number;
  size: number;
  encoding: 'gzip' | 'json';
}
export interface BackupIndex { versions: BackupVersion[] }

export async function hashCode(code: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code.trim().toUpperCase())));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function readIndex(kv: KV, h: string): Promise<BackupIndex> {
  const raw = await kv.get(`bk:${h}`, 'text');
  return raw ? (JSON.parse(raw) as BackupIndex) : { versions: [] };
}

export type SaveResult = { ok: true; version: BackupVersion; merged: boolean } | { ok: false; status: number; error: string };

export async function saveBackup(kv: KV, h: string, data: ArrayBuffer, meta: { rows: number; sessions: number; encoding: 'gzip' | 'json' }, now = Date.now()): Promise<SaveResult> {
  if (data.byteLength === 0 || data.byteLength > MAX_BYTES) return { ok: false, status: 413, error: 'Taille de sauvegarde invalide.' };
  const index = await readIndex(kv, h);
  const newest = index.versions[0];
  const bestRows = Math.max(0, ...index.versions.map((v) => v.rows));
  if (meta.rows === 0 && bestRows > 0) {
    return { ok: false, status: 409, error: 'Refusé : une base vide n’écrase jamais une sauvegarde existante.' };
  }
  // Fusion avec la dernière version seulement si elle est récente ET que rien n'a disparu.
  const merge = !!newest && now - newest.at < MERGE_WINDOW_MS && meta.rows >= newest.rows;
  let slot: number;
  if (merge) slot = newest!.slot;
  else if (index.versions.length < MAX_VERSIONS) {
    const used = new Set(index.versions.map((v) => v.slot));
    slot = [...Array(MAX_VERSIONS).keys()].find((s) => !used.has(s))!;
  } else slot = index.versions[index.versions.length - 1]!.slot; // la plus ancienne

  const version: BackupVersion = { slot, at: now, rows: meta.rows, sessions: meta.sessions, size: data.byteLength, encoding: meta.encoding };
  await kv.put(`bk:${h}:${slot}`, data);
  const others = index.versions.filter((v) => v.slot !== slot);
  await kv.put(`bk:${h}`, JSON.stringify({ versions: [version, ...others].slice(0, MAX_VERSIONS) } satisfies BackupIndex));
  return { ok: true, version, merged: merge };
}
