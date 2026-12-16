/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createECDH } from 'node:crypto';
import { db } from '../src/db/schema';
import { finishSession, saveMma, setFeedback, startSession, validateSet } from '../src/db/session';
import { toggleChecklist } from '../src/db/coach';
import { saveWeeklyWeight } from '../src/db/bilan';
import { DEFAULT_PROGRAM } from '../src/data/program';
import { backupNow, getBackupState, getRecoveryCode, installChangeHooks, listRemote, newRecoveryCode, normalizeCode, restoreRemote } from '../src/sync/backup';
import { buildSnapshot, parseSnapshot, restoreSnapshot, snapshotRows } from '../src/sync/snapshot';
import { setServer } from '../src/sync/server';
import { handleRequest, type Env } from '../worker/src/index';
import { b64uEncode } from '../worker/src/webpush';
import type { KV } from '../worker/src/backup';

class MemoryKV implements KV {
  map = new Map<string, string | ArrayBuffer>();
  async get(key: string, type: 'text' | 'arrayBuffer'): Promise<never> {
    const v = this.map.get(key);
    if (v === undefined) return null as never;
    if (type === 'text') return (typeof v === 'string' ? v : new TextDecoder().decode(v)) as never;
    return (typeof v === 'string' ? new TextEncoder().encode(v).buffer : v) as never;
  }
  async put(key: string, value: string | ArrayBuffer) { this.map.set(key, value); }
  async delete(key: string) { this.map.delete(key); }
  async list({ prefix }: { prefix: string }) { return { keys: [...this.map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; }
}

const ORIGIN = 'https://lyonaistudio.github.io';
const ecdh = createECDH('prime256v1'); ecdh.generateKeys();
let kv: MemoryKV;
const realFetch = globalThis.fetch;

function serveWorker() {
  kv = new MemoryKV();
  const env: Env = { KV: kv, ACCESS_CODE: 'acces-test', VAPID_PUBLIC_KEY: b64uEncode(ecdh.getPublicKey()), VAPID_PRIVATE_KEY: b64uEncode(ecdh.getPrivateKey()), VAPID_SUBJECT: 'https://x', ALLOWED_ORIGINS: ORIGIN };
  // Le vrai code du Worker, appelé comme le ferait le réseau (avec l'origine du site).
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const r = new Request(input, init);
    const h = new Headers(r.headers); h.set('Origin', ORIGIN);
    return handleRequest(new Request(r, { headers: h }), env);
  }) as typeof fetch;
}

async function resetDb() { db.close(); await db.delete(); await db.open(); }

async function seedHistory() {
  const monday = DEFAULT_PROGRAM.days[0]!;
  const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
  await validateSet(s, 'incline-db-press', 22, 10, null, false);
  await validateSet(s, 'incline-db-press', 22, 9, null, true);
  await setFeedback(s, 'incline-db-press', 2);
  await finishSession(s.id);
  await saveMma('zonzal', '2026-12-15', 75, 8);
  await saveWeeklyWeight('zonzal', 75.6, '2026-12-16');
  await toggleChecklist('zonzal', 'creatine', true, '2026-12-16');
  await db.meta.put({ key: 'cycle:zonzal', value: { startMonday: '2026-12-14' } });
  // Données de Toto : ne doivent jamais partir dans la sauvegarde de Zonzal
  const t = await startSession('toto', 'lundi', 'normale', monday.exercises, false);
  await validateSet(t, 'incline-db-press', 18, 12, null, false);
}

beforeEach(async () => { await resetDb(); serveWorker(); });
afterEach(() => { globalThis.fetch = realFetch; });

describe('code de récupération', () => {
  it('24 caractères sans ambiguïté, en 6 groupes, propre à chaque profil', async () => {
    const c = newRecoveryCode();
    expect(c).toMatch(/^([A-HJKMNP-Z2-9]{4}-){5}[A-HJKMNP-Z2-9]{4}$/);
    expect(normalizeCode(c.toLowerCase().replace(/-/g, ' '))).toBe(c);
    const a = await getRecoveryCode('zonzal');
    expect(await getRecoveryCode('zonzal')).toBe(a);
    expect(await getRecoveryCode('toto')).not.toBe(a);
  });
});

describe('photo des données', () => {
  it('ne contient que le profil choisi et se relit', async () => {
    await seedHistory();
    const s = await buildSnapshot('zonzal');
    expect(s.sets).toHaveLength(2);
    expect(s.sets.every((x) => x.profileId === 'zonzal')).toBe(true);
    expect(s.meta.map((m) => m.key)).toEqual(['cycle:zonzal']);
    expect(snapshotRows(s)).toBe(1 + 2 + 1 + 1 + 1 + 1);
    const p = parseSnapshot(JSON.stringify(s));
    expect(p.ok).toBe(true);
    expect(parseSnapshot('{"type":"autre"}').ok).toBe(false);
    expect(parseSnapshot(JSON.stringify({ ...s, sets: [{ ...s.sets[0], profileId: 'toto' }] })).ok).toBe(false);
  });

  it('refuse de restaurer le profil d’un autre et une photo vide sur un historique', async () => {
    await seedHistory();
    const s = await buildSnapshot('zonzal');
    expect((await restoreSnapshot(s, 'toto')).ok).toBe(false);
    const empty = { ...s, sessions: [], sets: [], mma: [], bodyMetrics: [], checklist: [], exerciseFeedback: [] };
    const r = await restoreSnapshot(empty, 'zonzal');
    expect(r.ok).toBe(false);
    expect(await db.sets.where('profileId').equals('zonzal').count()).toBe(2);
  });
});

describe('sauvegarde en ligne et restauration complète', () => {
  it('sauvegarde, perte du téléphone, restauration identique sur une base neuve', async () => {
    await setServer({ url: 'https://mentality.test.workers.dev', code: 'acces-test' });
    await seedHistory();
    const code = await getRecoveryCode('zonzal');
    const before = await buildSnapshot('zonzal');

    expect(await backupNow('zonzal', { force: true })).toBe('envoyée');
    const st = await getBackupState('zonzal');
    expect(st.lastOkAt).toBeTypeOf('number');
    expect(st.error).toBeUndefined();

    // Nouveau téléphone : base vide, on ne connaît que le code.
    await resetDb();
    await setServer({ url: 'https://mentality.test.workers.dev', code: 'acces-test' });
    // Une base vide n'envoie rien et n'écrase pas la sauvegarde.
    expect(await backupNow('zonzal', { force: true })).toBe('rien à envoyer');
    const versions = await listRemote(code.toLowerCase());
    expect(versions).toHaveLength(1);
    expect(versions[0]!.sessions).toBe(1);

    const r = await restoreRemote('zonzal', code, versions[0]!.slot);
    expect(r).toEqual({ ok: true, rows: snapshotRows(before) });
    const after = await buildSnapshot('zonzal');
    for (const k of ['sessions', 'sets', 'exerciseFeedback', 'mma', 'bodyMetrics', 'checklist', 'meta', 'exerciseSettings'] as const) {
      const sort = (l: unknown[]) => l.map((x) => JSON.stringify(x)).sort();
      expect(sort(after[k] as unknown[]), k).toEqual(sort(before[k] as unknown[]));
    }
    expect(after.profile.weightKg).toBe(75.6);
    expect(await getRecoveryCode('zonzal')).toBe(code);
    // Toto n'a rien récupéré de Zonzal
    expect(await db.sets.where('profileId').equals('toto').count()).toBe(0);
  });

  it('échec réseau : l’erreur est notée, les changements restent à envoyer', async () => {
    await setServer({ url: 'https://mentality.test.workers.dev', code: 'acces-test' });
    await seedHistory();
    globalThis.fetch = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    expect(await backupNow('zonzal', { force: true })).toBe('échec');
    const st = await getBackupState('zonzal');
    expect(st.error).toBe('Serveur injoignable.');
    expect(st.dirtySince).toBeTypeOf('number');
    serveWorker();
    expect(await backupNow('zonzal', { force: true })).toBe('envoyée');
    expect((await getBackupState('zonzal')).error).toBeUndefined();
  });

  it('mauvais code d’accès : message clair', async () => {
    await setServer({ url: 'https://mentality.test.workers.dev', code: 'faux' });
    await seedHistory();
    expect(await backupNow('zonzal', { force: true })).toBe('échec');
    expect((await getBackupState('zonzal')).error).toBe('Code d’accès refusé par le serveur.');
  });

  it('regroupement : pas d’envoi pendant une séance ni juste après un changement', async () => {
    installChangeHooks();
    await setServer({ url: 'https://mentality.test.workers.dev', code: 'acces-test' });
    const monday = DEFAULT_PROGRAM.days[0]!;
    const s = await startSession('zonzal', 'lundi', 'normale', monday.exercises, false);
    await validateSet(s, 'incline-db-press', 22, 10, null, false);
    await new Promise((r) => setTimeout(r, 30));
    expect((await getBackupState('zonzal')).dirtySince).toBeTypeOf('number');
    expect(await backupNow('zonzal', { now: Date.now() + 60_000 })).toBe('en attente'); // séance en cours
    await finishSession(s.id);
    expect(await backupNow('zonzal')).toBe('en attente'); // changement trop récent
    expect(await backupNow('zonzal', { now: Date.now() + 60_000 })).toBe('envoyée');
    expect(await backupNow('zonzal', { now: Date.now() + 120_000 })).toBe('rien à envoyer');
  });
});

describe('fichier de sauvegarde', () => {
  it('rappel mensuel : un mois après la première séance ou le dernier export', async () => {
    const { exportReminderDue } = await import('../src/sync/fileBackup');
    expect(await exportReminderDue('zonzal')).toBe(false); // aucune séance
    await seedHistory();
    const now = Date.now();
    expect(await exportReminderDue('zonzal', now)).toBe(false);
    expect(await exportReminderDue('zonzal', now + 31 * 86_400_000)).toBe(true);
    await db.meta.put({ key: 'export:zonzal', value: now + 20 * 86_400_000 });
    expect(await exportReminderDue('zonzal', now + 31 * 86_400_000)).toBe(false);
  });

  it('import : refuse le fichier de l’autre profil, restaure le sien', async () => {
    const { checkImport, importSnapshot } = await import('../src/sync/fileBackup');
    await seedHistory();
    const text = JSON.stringify(await buildSnapshot('zonzal'));
    const toto = (await db.profiles.get('toto'))!;
    const zonzal = (await db.profiles.get('zonzal'))!;
    const bad = checkImport(text, toto);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/Zonzal/);
    await resetDb();
    const c = checkImport(text, zonzal);
    expect(c.ok).toBe(true);
    if (c.ok) expect((await importSnapshot(c.snapshot, 'zonzal')).ok).toBe(true);
    expect(await db.sets.where('profileId').equals('zonzal').count()).toBe(2);
  });
});
