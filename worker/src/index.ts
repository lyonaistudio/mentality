// Worker Mentality : rappel créatine de 17h (Web Push) et sauvegarde en ligne (KV).
import { isPushEndpoint, sendPush, type PushSubscriptionJSON, type VapidKeys } from './webpush';
import { hashCode, MAX_VERSIONS, readIndex, saveBackup, type KV } from './backup';

export interface Env {
  KV: KV;
  /** Code d'accès saisi dans l'appli (secret). */
  ACCESS_CODE: string;
  VAPID_PUBLIC_KEY: string;
  /** Secret : jamais dans le dépôt. */
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  /** Origines autorisées, séparées par des virgules. */
  ALLOWED_ORIGINS: string;
}

interface StoredSub { name: string; subscription: PushSubscriptionJSON; updatedAt: number }

export const reminderText = (name: string) => `Créatine : 3 à 5 g avant la salle, ${name}.`;

export function parisHour(now: Date): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(now));
}

const vapid = (env: Env): VapidKeys => ({ publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT });

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const DEVICE_RE = /^[A-Za-z0-9-]{8,64}$/;

function cors(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Code, X-Recovery, X-Rows, X-Sessions, X-Encoding',
    'Access-Control-Expose-Headers': 'X-Encoding',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export async function handleRequest(req: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const origin = req.headers.get('Origin');
  const ch = cors(origin, env);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...ch, 'Content-Type': 'application/json; charset=utf-8' } });
  // Origines restreintes : une requête sans origine autorisée est refusée.
  if (!ch['Access-Control-Allow-Origin']) return new Response('Origine non autorisée', { status: 403 });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ch });
  if (!safeEqual(req.headers.get('X-Code') ?? '', env.ACCESS_CODE)) return json({ error: 'Code d’accès incorrect.' }, 401);

  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');

  try {
    if (path === '/ping' && req.method === 'GET') return json({ ok: true });
    if (path === '/push/key' && req.method === 'GET') return json({ key: env.VAPID_PUBLIC_KEY });

    if (path === '/push/subscription' && req.method === 'PUT') {
      const b = (await req.json()) as { deviceId?: string; name?: string; subscription?: PushSubscriptionJSON };
      const sub = b.subscription;
      if (!b.deviceId || !DEVICE_RE.test(b.deviceId) || !sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !isPushEndpoint(sub.endpoint)) {
        return json({ error: 'Abonnement invalide.' }, 400);
      }
      const name = String(b.name ?? '').slice(0, 30) || 'toi';
      const stored: StoredSub = { name, subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, updatedAt: Date.now() };
      await env.KV.put(`sub:${b.deviceId}`, JSON.stringify(stored));
      return json({ ok: true });
    }
    if (path === '/push/subscription' && req.method === 'DELETE') {
      const b = (await req.json()) as { deviceId?: string };
      if (!b.deviceId || !DEVICE_RE.test(b.deviceId)) return json({ error: 'Appareil invalide.' }, 400);
      await env.KV.delete(`sub:${b.deviceId}`);
      return json({ ok: true });
    }
    if (path === '/push/test' && req.method === 'POST') {
      const b = (await req.json()) as { deviceId?: string };
      if (!b.deviceId || !DEVICE_RE.test(b.deviceId)) return json({ error: 'Appareil invalide.' }, 400);
      const raw = await env.KV.get(`sub:${b.deviceId}`, 'text');
      if (!raw) return json({ ok: false, expired: true, error: 'Aucun abonnement pour ce téléphone.' }, 404);
      const s = JSON.parse(raw) as StoredSub;
      const r = await sendPush(s.subscription, { title: 'Mentality', body: reminderText(s.name), url: './?ouvrir=creatine', tag: 'creatine-test' }, vapid(env), fetchImpl);
      if (r.expired) await env.KV.delete(`sub:${b.deviceId}`);
      return json({ ok: r.status >= 200 && r.status < 300, status: r.status, expired: r.expired });
    }

    if (path.startsWith('/backup')) {
      const code = req.headers.get('X-Recovery') ?? '';
      if (code.replace(/[^A-Z0-9]/gi, '').length < 20) return json({ error: 'Code de récupération invalide.' }, 400);
      const h = await hashCode(code);
      if (path === '/backup' && req.method === 'PUT') {
        const rows = Number(req.headers.get('X-Rows'));
        const sessions = Number(req.headers.get('X-Sessions'));
        const encoding = req.headers.get('X-Encoding') === 'gzip' ? 'gzip' : 'json';
        if (!Number.isInteger(rows) || rows < 0 || !Number.isInteger(sessions) || sessions < 0) return json({ error: 'En-têtes invalides.' }, 400);
        const r = await saveBackup(env.KV, h, await req.arrayBuffer(), { rows, sessions, encoding });
        return r.ok ? json({ ok: true, version: r.version }) : json({ error: r.error }, r.status);
      }
      if (path === '/backup' && req.method === 'GET') {
        const index = await readIndex(env.KV, h);
        return index.versions.length ? json(index) : json({ error: 'Aucune sauvegarde pour ce code.' }, 404);
      }
      const m = /^\/backup\/(\d)$/.exec(path);
      if (m && req.method === 'GET') {
        const slot = Number(m[1]);
        if (slot >= MAX_VERSIONS) return json({ error: 'Version inconnue.' }, 404);
        const index = await readIndex(env.KV, h);
        const v = index.versions.find((x) => x.slot === slot);
        const data = v ? await env.KV.get(`bk:${h}:${slot}`, 'arrayBuffer') : null;
        if (!v || !data) return json({ error: 'Version introuvable.' }, 404);
        return new Response(data, { headers: { ...ch, 'Content-Type': 'application/octet-stream', 'X-Encoding': v.encoding } });
      }
    }
    return json({ error: 'Introuvable.' }, 404);
  } catch {
    return json({ error: 'Erreur du serveur.' }, 500);
  }
}

/** Cron « 0 15,16 * * * » (UTC) : n'envoie que s'il est 17h à Paris (heure d'été comme d'hiver). */
export async function handleScheduled(env: Env, now = new Date(), fetchImpl: typeof fetch = fetch): Promise<{ sent: number; removed: number; skipped: boolean }> {
  if (parisHour(now) !== 17) return { sent: 0, removed: 0, skipped: true };
  let sent = 0, removed = 0, cursor: string | undefined;
  do {
    const page = await env.KV.list({ prefix: 'sub:', cursor });
    for (const k of page.keys) {
      const raw = await env.KV.get(k.name, 'text');
      if (!raw) continue;
      const s = JSON.parse(raw) as StoredSub;
      try {
        const r = await sendPush(s.subscription, { title: 'Mentality', body: reminderText(s.name), url: './?ouvrir=creatine', tag: 'creatine' }, vapid(env), fetchImpl);
        if (r.expired) { await env.KV.delete(k.name); removed++; } else if (r.status < 300) sent++;
      } catch { /* un téléphone en échec n'empêche pas les autres */ }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return { sent, removed, skipped: false };
}

export default {
  fetch: (req: Request, env: Env) => handleRequest(req, env),
  scheduled: (_c: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) => { ctx.waitUntil(handleScheduled(env)); },
};
