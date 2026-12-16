// Sauvegarde en ligne automatique : après chaque séance et chaque changement important,
// regroupée pour rester dans les limites gratuites, relancée quand le réseau revient.
import { db } from '../db/schema';
import type { ProfileId } from '../db/types';
import { buildSnapshot, parseSnapshot, restoreSnapshot, snapshotRows, type RestoreResult } from './snapshot';
import { api, getServer, ServerError, type ServerConfig } from './server';

export interface BackupState {
  lastOkAt?: number;
  lastAttemptAt?: number;
  error?: string;
  offline?: boolean;
  failures?: number;
  /** Changements pas encore envoyés, depuis… */
  dirtySince?: number;
}

export interface RemoteVersion { slot: number; at: number; rows: number; sessions: number; size: number; encoding: 'gzip' | 'json' }

const stateKey = (id: ProfileId) => `backup:${id}`;
const recoveryKey = (id: ProfileId) => `recovery:${id}`;

/** Regroupement : on attend 20 s de calme, et au moins 2 min entre deux envois (sauf fin de séance). */
export const QUIET_MS = 20_000;
export const MIN_INTERVAL_MS = 2 * 60_000;

// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Code de récupération : 24 caractères aléatoires (≈ 119 bits), en 6 groupes de 4. */
export function newRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/.{1,4}/g)?.join('-') ?? '';

export async function getRecoveryCode(id: ProfileId): Promise<string> {
  const v = (await db.meta.get(recoveryKey(id)))?.value as string | undefined;
  if (v) return v;
  const code = newRecoveryCode();
  await db.meta.put({ key: recoveryKey(id), value: code });
  return code;
}

export async function getBackupState(id: ProfileId): Promise<BackupState> {
  return ((await db.meta.get(stateKey(id)))?.value as BackupState | undefined) ?? {};
}
async function patchState(id: ProfileId, patch: Partial<BackupState>, clear: (keyof BackupState)[] = []): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const cur = { ...(await getBackupState(id)), ...patch };
    for (const k of clear) delete cur[k];
    await db.meta.put({ key: stateKey(id), value: cur });
  });
}

// --- Détection des changements (hooks Dexie) ---------------------------------------
const lastChange = new Map<ProfileId, number>();
const changeCount = new Map<ProfileId, number>();
let pendingMark = new Set<ProfileId>();

function noteChange(id: unknown) {
  if (id !== 'zonzal' && id !== 'toto') return;
  lastChange.set(id, Date.now());
  changeCount.set(id, (changeCount.get(id) ?? 0) + 1);
  pendingMark.add(id);
  // Hors de la transaction en cours : on note « à sauvegarder » juste après.
  setTimeout(flushMarks, 0);
}
async function flushMarks() {
  const ids = pendingMark;
  pendingMark = new Set();
  for (const id of ids) {
    const s = await getBackupState(id);
    if (!s.dirtySince) await patchState(id, { dirtySince: Date.now() });
  }
  schedule();
}
const metaOwner = (key: string): string | undefined => /^(cycle|kcal|duel):(zonzal|toto)$/.exec(key)?.[2];

let hooksInstalled = false;
export function installChangeHooks(): void {
  if (hooksInstalled) return;
  hooksInstalled = true;
  for (const t of db.tables) {
    if (t.name === 'meta') {
      t.hook('creating', (_k, obj: { key: string }) => noteChange(metaOwner(obj.key)));
      t.hook('updating', (_m, _k, obj: { key: string }) => noteChange(metaOwner(obj.key)));
      t.hook('deleting', (_k, obj: { key: string } | undefined) => obj && noteChange(metaOwner(obj.key)));
      continue;
    }
    const owner = (obj: { profileId?: string; id?: string }) => (t.name === 'profiles' ? obj.id : obj.profileId);
    t.hook('creating', (_k, obj) => noteChange(owner(obj as never)));
    t.hook('updating', (_m, _k, obj) => noteChange(owner(obj as never)));
    t.hook('deleting', (_k, obj) => obj && noteChange(owner(obj as never)));
  }
}

// --- Envoi ---------------------------------------------------------------------------
async function encode(text: string): Promise<{ body: BodyInit; encoding: 'gzip' | 'json' }> {
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return { body: await new Response(stream).arrayBuffer(), encoding: 'gzip' };
  }
  return { body: text, encoding: 'json' };
}
async function decode(buf: ArrayBuffer, encoding: string): Promise<string> {
  if (encoding !== 'gzip') return new TextDecoder().decode(buf);
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

const inFlight = new Map<ProfileId, Promise<BackupOutcome>>();

export type BackupOutcome = 'envoyée' | 'rien à envoyer' | 'pas configurée' | 'en attente' | 'échec';

/** Envoie la sauvegarde si c'est le moment (ou tout de suite avec force). */
export async function backupNow(id: ProfileId, opts: { force?: boolean; now?: number } = {}): Promise<BackupOutcome> {
  const running = inFlight.get(id);
  if (running) {
    // Un envoi est déjà parti : on attend son résultat (et on renvoie si on force après un échec).
    const r = await running;
    if (!opts.force || r === 'envoyée') return r;
  }
  const p = doBackup(id, opts);
  inFlight.set(id, p);
  try { return await p; } finally { if (inFlight.get(id) === p) inFlight.delete(id); }
}

async function doBackup(id: ProfileId, opts: { force?: boolean; now?: number }): Promise<BackupOutcome> {
  const now = opts.now ?? Date.now();
  const cfg = await getServer();
  if (!cfg) return 'pas configurée';
  const state = await getBackupState(id);
  if (!opts.force) {
    if (!state.dirtySince) return 'rien à envoyer';
    if (now - (lastChange.get(id) ?? 0) < QUIET_MS) return 'en attente';
    if (state.lastAttemptAt && now - state.lastAttemptAt < retryDelay(state)) return 'en attente';
    // Pendant une séance, on attend la fin (les séries sont déjà en sécurité sur le téléphone).
    const busy = await db.sessions.where('profileId').equals(id).filter((s) => s.status === 'en cours' && now - s.startedAt < 4 * 3600_000).count();
    if (busy > 0) return 'en attente';
  }
  const startCount = changeCount.get(id) ?? 0;
  try {
    const snap = await buildSnapshot(id);
    const rows = snapshotRows(snap);
    if (rows === 0) {
      // Rien d'important : on n'envoie jamais une base vide.
      await patchState(id, {}, ['dirtySince']);
      return 'rien à envoyer';
    }
    const { body, encoding } = await encode(JSON.stringify(snap));
    const code = await getRecoveryCode(id);
    await patchState(id, { lastAttemptAt: now });
    await api(cfg, '/backup', { method: 'PUT', body }, { 'X-Recovery': code, 'X-Rows': String(rows), 'X-Sessions': String(snap.sessions.length), 'X-Encoding': encoding });
    const changedMeanwhile = (changeCount.get(id) ?? 0) !== startCount;
    await patchState(id, { lastOkAt: Date.now(), failures: 0 }, changedMeanwhile ? ['error', 'offline'] : ['error', 'offline', 'dirtySince']);
    return 'envoyée';
  } catch (e) {
    const err = e instanceof ServerError ? e : new ServerError(e instanceof Error ? e.message : 'Erreur inconnue.', 0);
    await patchState(id, { lastAttemptAt: now, error: err.message, offline: err.offline, failures: (state.failures ?? 0) + 1, dirtySince: state.dirtySince ?? now });
    return 'échec';
  }
}

/** Nouvel essai : 1 min, 2, 4… jusqu'à 30 min. Hors ligne, on réessaie dès le retour du réseau. */
function retryDelay(s: BackupState): number {
  if (!s.error) return MIN_INTERVAL_MS;
  return Math.min(30 * 60_000, 60_000 * 2 ** Math.max(0, (s.failures ?? 1) - 1));
}

let timer: ReturnType<typeof setTimeout> | null = null;
function schedule(delay = QUIET_MS + 500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void tick(), delay);
}
async function tick() {
  timer = null;
  for (const id of ['zonzal', 'toto'] as const) await backupNow(id);
}

/** À appeler une fois au démarrage de l'appli. */
export function startBackupWatcher(): void {
  installChangeHooks();
  addEventListener('online', () => {
    // Le réseau revient : on efface le délai d'attente et on renvoie.
    void (async () => {
      for (const id of ['zonzal', 'toto'] as const) {
        const s = await getBackupState(id);
        if (s.error) await patchState(id, {}, ['lastAttemptAt']);
      }
      schedule(1000);
    })();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(2000); });
  setInterval(() => void tick(), 60_000);
  schedule(3000);
}

// --- Restauration --------------------------------------------------------------------
export async function listRemote(code: string, cfg?: ServerConfig | null): Promise<RemoteVersion[]> {
  const c = cfg ?? (await getServer());
  if (!c) throw new ServerError('Serveur non configuré : renseigne son adresse et le code d’accès.', 0);
  try {
    const res = await api(c, '/backup', {}, { 'X-Recovery': normalizeCode(code) });
    return ((await res.json()) as { versions: RemoteVersion[] }).versions;
  } catch (e) {
    if (e instanceof ServerError && e.status === 404) return [];
    throw e;
  }
}

export async function restoreRemote(id: ProfileId, code: string, slot: number): Promise<RestoreResult> {
  const cfg = await getServer();
  if (!cfg) return { ok: false, error: 'Serveur non configuré.' };
  const norm = normalizeCode(code);
  const res = await api(cfg, `/backup/${slot}`, {}, { 'X-Recovery': norm });
  const text = await decode(await res.arrayBuffer(), res.headers.get('X-Encoding') ?? 'json');
  const parsed = parseSnapshot(text);
  if (!parsed.ok) return parsed;
  const r = await restoreSnapshot(parsed.snapshot, id);
  if (r.ok) {
    // Ce téléphone continue la même sauvegarde.
    await db.meta.put({ key: recoveryKey(id), value: norm });
    await patchState(id, { lastOkAt: Date.now() }, ['dirtySince', 'error', 'offline']);
  }
  return r;
}
