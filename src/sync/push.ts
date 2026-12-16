// Rappel créatine de 17h : abonnement Web Push du téléphone auprès du Worker.
import { db } from '../db/schema';
import { api, getDeviceId, getServer, ServerError } from './server';
import { b64uToBytes } from './b64';

export type PushStatus = 'activé' | 'refusé' | 'erreur' | 'non activé';
export interface PushState { status: PushStatus; endpoint?: string; name?: string; error?: string; at?: number }

/** « installer » : iPhone dans Safari, il faut d'abord ajouter l'appli à l'écran d'accueil. */
export type PushSupport = 'ok' | 'installer' | 'indisponible';

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}
export function isStandalone(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
export function pushSupport(): PushSupport {
  if (isIos() && !isStandalone()) return 'installer';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'indisponible';
  return 'ok';
}

export async function getPushState(): Promise<PushState> {
  return ((await db.meta.get('push'))?.value as PushState | undefined) ?? { status: 'non activé' };
}
const setPushState = (s: PushState) => db.meta.put({ key: 'push', value: { ...s, at: Date.now() } });

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Le service de l’appli n’est pas prêt : recharge la page.')), 8000)),
  ]);
  return reg;
}

async function subscribeAndSend(name: string): Promise<PushSubscription> {
  const cfg = await getServer();
  if (!cfg) throw new ServerError('Renseigne d’abord le serveur et le code d’accès dans les réglages.', 0);
  const reg = await registration();
  const { key } = (await (await api(cfg, '/push/key')).json()) as { key: string };
  let sub = await reg.pushManager.getSubscription();
  // Clé du serveur changée : on se réabonne.
  if (sub && sub.options.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey);
    const want = b64uToBytes(key);
    if (cur.length !== want.length || cur.some((b, i) => b !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key) as BufferSource });
  await api(cfg, '/push/subscription', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId: await getDeviceId(), name, subscription: sub.toJSON() }),
  });
  return sub;
}

/** Bouton « Activer le rappel de 17h » : la permission n'est demandée qu'ici, après le toucher. */
export async function enablePush(name: string): Promise<PushState> {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      const s: PushState = { status: 'refusé', name };
      await setPushState(s);
      return s;
    }
    const sub = await subscribeAndSend(name);
    const s: PushState = { status: 'activé', endpoint: sub.endpoint, name };
    await setPushState(s);
    return s;
  } catch (e) {
    const s: PushState = { status: 'erreur', name, error: e instanceof Error ? e.message : 'Erreur inconnue.' };
    await setPushState(s);
    return s;
  }
}

export async function disablePush(): Promise<void> {
  try {
    const reg = await registration();
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const cfg = await getServer();
    if (cfg) await api(cfg, '/push/subscription', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: await getDeviceId() }) });
  } catch { /* hors ligne : l'abonnement expirera côté serveur */ }
  await setPushState({ status: 'non activé' });
}

export type TestResult = { ok: true } | { ok: false; error: string };

export async function sendTestPush(name: string): Promise<TestResult> {
  const cfg = await getServer();
  if (!cfg) return { ok: false, error: 'Serveur non configuré.' };
  type TestReply = { ok: boolean; status?: number; expired?: boolean };
  const call = async (): Promise<TestReply> => (await (await api(cfg, '/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: await getDeviceId() }) })).json()) as TestReply;
  try {
    let r: TestReply = await call().catch((e): TestReply => { if (e instanceof ServerError && e.status === 404) return { ok: false, expired: true }; throw e; });
    if (!r.ok && r.expired) {
      // Abonnement expiré : on se réabonne puis on réessaie une fois.
      const sub = await subscribeAndSend(name);
      await setPushState({ status: 'activé', endpoint: sub.endpoint, name });
      r = await call();
    }
    if (r.ok) return { ok: true };
    return { ok: false, error: `Le service de notifications a refusé l’envoi (${r.status ?? '?'}).` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Erreur inconnue.';
    await setPushState({ ...(await getPushState()), status: 'erreur', error: msg });
    return { ok: false, error: msg };
  }
}

/**
 * Au démarrage et au changement de profil : vérifie que l'abonnement existe toujours
 * (sinon on se réabonne en silence, la permission étant déjà accordée).
 */
export async function refreshPush(name: string): Promise<void> {
  const st = await getPushState();
  if (st.status === 'non activé' || pushSupport() !== 'ok') return;
  if (Notification.permission === 'denied') { await setPushState({ ...st, status: 'refusé' }); return; }
  if (Notification.permission !== 'granted') return;
  try {
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (st.status === 'activé' && sub && sub.endpoint === st.endpoint && st.name === name) return;
    const fresh = await subscribeAndSend(name);
    await setPushState({ status: 'activé', endpoint: fresh.endpoint, name });
  } catch (e) {
    if (e instanceof ServerError && e.offline) return;
    await setPushState({ ...st, status: 'erreur', error: e instanceof Error ? e.message : 'Erreur inconnue.' });
  }
}
