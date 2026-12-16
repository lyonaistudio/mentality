/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify, randomBytes } from 'node:crypto';
import { b64uDecode, b64uEncode, encryptPayload, isPushEndpoint, vapidAuthorization } from '../worker/src/webpush';
import { MAX_VERSIONS, saveBackup, readIndex, hashCode, type KV } from '../worker/src/backup';
import { handleRequest, handleScheduled, parisHour, type Env } from '../worker/src/index';

/** Déchiffrement indépendant (node:crypto, pas WebCrypto) pour vérifier RFC 8291. */
function decrypt(body: Uint8Array, uaPrivate: Buffer, uaPublic: Buffer, auth: Buffer): string {
  const salt = body.subarray(0, 16);
  const rs = Buffer.from(body.subarray(16, 20)).readUInt32BE(0);
  const idlen = body[20]!;
  const asPublic = body.subarray(21, 21 + idlen);
  const cipher = body.subarray(21 + idlen);
  expect(rs).toBe(4096);
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(uaPrivate);
  const secret = ecdh.computeSecret(asPublic);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync('sha256', secret, auth, info, 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(cipher.subarray(cipher.length - 16));
  const plain = Buffer.concat([d.update(cipher.subarray(0, cipher.length - 16)), d.final()]);
  expect(plain[plain.length - 1]).toBe(2);
  return plain.subarray(0, plain.length - 1).toString('utf8');
}

function fakeSubscription(endpoint = 'https://web.push.apple.com/QK-test') {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return {
    priv: ecdh.getPrivateKey(), pub: ecdh.getPublicKey(), auth,
    sub: { endpoint, keys: { p256dh: b64uEncode(ecdh.getPublicKey()), auth: b64uEncode(auth) } },
  };
}

function vapidKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64uEncode(ecdh.getPublicKey()), privateKey: b64uEncode(ecdh.getPrivateKey()), subject: 'https://lyonaistudio.github.io/mentality/' };
}

class MemoryKV implements KV {
  map = new Map<string, string | ArrayBuffer>();
  writes = 0;
  async get(key: string, type: 'text' | 'arrayBuffer'): Promise<never> {
    const v = this.map.get(key);
    if (v === undefined) return null as never;
    if (type === 'text') return (typeof v === 'string' ? v : new TextDecoder().decode(v)) as never;
    return (typeof v === 'string' ? new TextEncoder().encode(v).buffer : v) as never;
  }
  async put(key: string, value: string | ArrayBuffer) { this.writes++; this.map.set(key, value); }
  async delete(key: string) { this.map.delete(key); }
  async list({ prefix }: { prefix: string }) {
    return { keys: [...this.map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
  }
}

describe('Web Push', () => {
  it('base64url aller-retour', () => {
    const b = randomBytes(65);
    expect(Buffer.from(b64uDecode(b64uEncode(b))).equals(b)).toBe(true);
  });

  it('le message chiffré se déchiffre avec la clé du téléphone (RFC 8291)', async () => {
    const s = fakeSubscription();
    const text = JSON.stringify({ body: 'Créatine : 3 à 5 g avant la salle, Zonzal.' });
    const body = await encryptPayload(s.sub, new TextEncoder().encode(text));
    expect(decrypt(body, s.priv, s.pub, s.auth)).toBe(text);
  });

  it('la signature VAPID est un JWT ES256 valide pour le service de push', async () => {
    const keys = vapidKeys();
    const header = await vapidAuthorization('https://web.push.apple.com/abc', keys, Date.UTC(2026, 11, 16));
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)!;
    expect(m).toBeTruthy();
    const claims = JSON.parse(Buffer.from(b64uDecode(m[2]!)).toString());
    expect(claims.aud).toBe('https://web.push.apple.com');
    expect(claims.sub).toBe(keys.subject);
    expect(claims.exp).toBe(Date.UTC(2026, 11, 16) / 1000 + 12 * 3600);
    const pub = b64uDecode(keys.publicKey);
    const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33)) }, format: 'jwk' });
    expect(verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64uDecode(m[3]!)))).toBe(true);
    expect(m[4]).toBe(keys.publicKey);
  });

  it('seuls les vrais services de push sont acceptés', () => {
    expect(isPushEndpoint('https://web.push.apple.com/x')).toBe(true);
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(isPushEndpoint('http://web.push.apple.com/x')).toBe(false);
    expect(isPushEndpoint('https://evil.example.com/x')).toBe(false);
    expect(isPushEndpoint('pas une url')).toBe(false);
  });
});

describe('sauvegarde en ligne', () => {
  const buf = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
  const H = 'abc';

  it('garde 5 versions, la plus ancienne part en premier', async () => {
    const kv = new MemoryKV();
    const t0 = Date.UTC(2026, 11, 1);
    for (let i = 0; i < 7; i++) {
      const r = await saveBackup(kv, H, buf(`v${i}`), { rows: 10 + i, sessions: i, encoding: 'json' }, t0 + i * 2 * 3600_000);
      expect(r.ok).toBe(true);
    }
    const idx = await readIndex(kv, H);
    expect(idx.versions).toHaveLength(MAX_VERSIONS);
    expect(idx.versions.map((v) => v.rows)).toEqual([16, 15, 14, 13, 12]);
    expect(new Set(idx.versions.map((v) => v.slot)).size).toBe(5);
    // Chaque envoi = 2 écritures seulement
    expect(kv.writes).toBe(14);
  });

  it('une base vide n’écrase jamais une sauvegarde', async () => {
    const kv = new MemoryKV();
    await saveBackup(kv, H, buf('plein'), { rows: 120, sessions: 8, encoding: 'json' }, 0);
    const r = await saveBackup(kv, H, buf('vide'), { rows: 0, sessions: 0, encoding: 'json' }, 10);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(409);
    expect((await readIndex(kv, H)).versions[0]!.rows).toBe(120);
  });

  it('les envois rapprochés fusionnent, sauf si des données ont disparu', async () => {
    const kv = new MemoryKV();
    await saveBackup(kv, H, buf('a'), { rows: 100, sessions: 5, encoding: 'json' }, 0);
    const m = await saveBackup(kv, H, buf('b'), { rows: 105, sessions: 5, encoding: 'json' }, 60_000);
    expect(m.ok && m.merged).toBe(true);
    expect((await readIndex(kv, H)).versions).toHaveLength(1);
    // Moins de lignes : nouvelle version, l'ancienne est gardée
    const s = await saveBackup(kv, H, buf('c'), { rows: 40, sessions: 2, encoding: 'json' }, 120_000);
    expect(s.ok && s.merged).toBe(false);
    expect((await readIndex(kv, H)).versions.map((v) => v.rows)).toEqual([40, 105]);
  });

  it('le code est normalisé avant hachage', async () => {
    expect(await hashCode(' abcd-efgh ')).toBe(await hashCode('ABCD-EFGH'));
  });
});

const ORIGIN = 'https://lyonaistudio.github.io';
function env(kv = new MemoryKV()): Env {
  const k = vapidKeys();
  return { KV: kv, ACCESS_CODE: 'code-secret-de-test', VAPID_PUBLIC_KEY: k.publicKey, VAPID_PRIVATE_KEY: k.privateKey, VAPID_SUBJECT: k.subject, ALLOWED_ORIGINS: `${ORIGIN},http://localhost:4337` };
}
const req = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}, origin = ORIGIN) =>
  new Request(`https://mentality.exemple.workers.dev${path}`, { ...init, headers: { Origin: origin, 'X-Code': 'code-secret-de-test', ...(init.headers ?? {}) } });

describe('Worker : requêtes', () => {
  it('refuse les origines inconnues et le mauvais code', async () => {
    const e = env();
    expect((await handleRequest(req('/ping', {}, 'https://autre.site'), e)).status).toBe(403);
    expect((await handleRequest(req('/ping', { headers: { 'X-Code': 'faux' } }), e)).status).toBe(401);
    const ok = await handleRequest(req('/ping'), e);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    const pre = await handleRequest(req('/backup', { method: 'OPTIONS' }), e);
    expect(pre.status).toBe(204);
  });

  it('abonnement, notification test et abonnement expiré', async () => {
    const kv = new MemoryKV();
    const e = env(kv);
    const s = fakeSubscription();
    const put = await handleRequest(req('/push/subscription', { method: 'PUT', body: JSON.stringify({ deviceId: 'appareil-123456', name: 'Zonzal', subscription: s.sub }) }), e);
    expect(put.status).toBe(200);
    const bad = await handleRequest(req('/push/subscription', { method: 'PUT', body: JSON.stringify({ deviceId: 'appareil-123456', name: 'Z', subscription: { ...s.sub, endpoint: 'https://evil.example.com/x' } }) }), e);
    expect(bad.status).toBe(400);

    let received: { url: string; headers: Headers; body: Uint8Array } | null = null;
    const fakeFetch = (async (url: string, init: RequestInit) => {
      received = { url, headers: new Headers(init.headers), body: init.body as Uint8Array };
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const t = await handleRequest(req('/push/test', { method: 'POST', body: JSON.stringify({ deviceId: 'appareil-123456' }) }), e, fakeFetch);
    expect(await t.json()).toMatchObject({ ok: true, status: 201 });
    expect(received!.url).toBe(s.sub.endpoint);
    expect(received!.headers.get('Content-Encoding')).toBe('aes128gcm');
    expect(JSON.parse(decrypt(received!.body, s.priv, s.pub, s.auth)).body).toBe('Créatine : 3 à 5 g avant la salle, Zonzal.');

    const gone = (async () => new Response(null, { status: 410 })) as unknown as typeof fetch;
    const t2 = await handleRequest(req('/push/test', { method: 'POST', body: JSON.stringify({ deviceId: 'appareil-123456' }) }), e, gone);
    expect(await t2.json()).toMatchObject({ ok: false, expired: true });
    expect(kv.map.has('sub:appareil-123456')).toBe(false);
  });

  it('sauvegarde puis restauration par le code de récupération', async () => {
    const e = env();
    const code = 'K7QM-3XPA-9RTV-WB2C-HN4D-6YJF';
    const body = new TextEncoder().encode('{"type":"mentality-sauvegarde"}');
    const put = await handleRequest(req('/backup', { method: 'PUT', body, headers: { 'X-Recovery': code, 'X-Rows': '12', 'X-Sessions': '2', 'X-Encoding': 'json' } }), e);
    expect(put.status).toBe(200);
    const list = await handleRequest(req('/backup', { headers: { 'X-Recovery': code.toLowerCase() } }), e);
    const idx = await list.json() as { versions: { slot: number }[] };
    expect(idx.versions).toHaveLength(1);
    const get = await handleRequest(req(`/backup/${idx.versions[0]!.slot}`, { headers: { 'X-Recovery': code } }), e);
    expect(get.headers.get('X-Encoding')).toBe('json');
    expect(await get.text()).toBe('{"type":"mentality-sauvegarde"}');
    expect((await handleRequest(req('/backup', { headers: { 'X-Recovery': 'K7QM-3XPA-9RTV-WB2C-HN4D-0000' } }), e)).status).toBe(404);
    expect((await handleRequest(req('/backup', { headers: { 'X-Recovery': 'court' } }), e)).status).toBe(400);
  });
});

describe('Worker : cron de 17h', () => {
  it('17h à Paris en hiver (16h UTC) et en été (15h UTC)', () => {
    expect(parisHour(new Date('2026-12-16T16:00:00Z'))).toBe(17);
    expect(parisHour(new Date('2026-12-16T15:00:00Z'))).toBe(16);
    expect(parisHour(new Date('2026-07-01T15:00:00Z'))).toBe(17);
    expect(parisHour(new Date('2026-07-01T16:00:00Z'))).toBe(18);
  });

  it('n’envoie qu’à 17h et retire les abonnements expirés', async () => {
    const kv = new MemoryKV();
    const e = env(kv);
    const a = fakeSubscription('https://web.push.apple.com/a');
    const b = fakeSubscription('https://web.push.apple.com/b');
    kv.map.set('sub:a', JSON.stringify({ name: 'Zonzal', subscription: a.sub, updatedAt: 0 }));
    kv.map.set('sub:b', JSON.stringify({ name: 'Toto', subscription: b.sub, updatedAt: 0 }));
    const calls: string[] = [];
    const f = (async (url: string, init: RequestInit) => {
      calls.push(JSON.parse(decrypt(init.body as Uint8Array, url.endsWith('/a') ? a.priv : b.priv, url.endsWith('/a') ? a.pub : b.pub, url.endsWith('/a') ? a.auth : b.auth)).body);
      return new Response(null, { status: url.endsWith('/b') ? 410 : 201 });
    }) as unknown as typeof fetch;
    expect((await handleScheduled(e, new Date('2026-12-16T15:00:00Z'), f)).skipped).toBe(true);
    expect(calls).toHaveLength(0);
    const r = await handleScheduled(e, new Date('2026-12-16T16:00:00Z'), f);
    expect(r).toEqual({ sent: 1, removed: 1, skipped: false });
    expect(calls).toContain('Créatine : 3 à 5 g avant la salle, Toto.');
    expect(kv.map.has('sub:b')).toBe(false);
  });
});
