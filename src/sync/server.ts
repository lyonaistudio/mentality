// Adresse du Worker et code d'accès (saisis dans l'appli, gardés sur le téléphone).
import { db } from '../db/schema';

export interface ServerConfig { url: string; code: string }

const DEFAULT_URL: string = (import.meta.env.VITE_WORKER_URL as string | undefined) ?? '';

export async function getServer(): Promise<ServerConfig | null> {
  const v = (await db.meta.get('server'))?.value as Partial<ServerConfig> | undefined;
  const url = (v?.url || DEFAULT_URL).replace(/\/+$/, '');
  const code = v?.code ?? '';
  return url && code ? { url, code } : null;
}

export async function getServerDraft(): Promise<ServerConfig> {
  const v = (await db.meta.get('server'))?.value as Partial<ServerConfig> | undefined;
  return { url: v?.url || DEFAULT_URL, code: v?.code ?? '' };
}

export async function setServer(cfg: ServerConfig): Promise<void> {
  await db.meta.put({ key: 'server', value: { url: cfg.url.trim().replace(/\/+$/, ''), code: cfg.code.trim() } });
}

export class ServerError extends Error {
  constructor(message: string, readonly status: number, readonly offline = false) { super(message); }
}

/** Appel au Worker ; les erreurs réseau sont distinguées (hors ligne) des refus du serveur. */
export async function api(cfg: ServerConfig, path: string, init: RequestInit = {}, extra: Record<string, string> = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}${path}`, { ...init, headers: { 'X-Code': cfg.code, ...extra, ...(init.headers as Record<string, string> | undefined) } });
  } catch {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new ServerError(offline ? 'Pas de réseau.' : 'Serveur injoignable.', 0, offline);
  }
  if (!res.ok) {
    let msg = `Erreur du serveur (${res.status}).`;
    try { msg = ((await res.clone().json()) as { error?: string }).error ?? msg; } catch { /* corps non JSON */ }
    if (res.status === 401) msg = 'Code d’accès refusé par le serveur.';
    if (res.status === 403) msg = 'Ce site n’est pas autorisé par le serveur (origine).';
    throw new ServerError(msg, res.status);
  }
  return res;
}

export async function getDeviceId(): Promise<string> {
  const v = (await db.meta.get('deviceId'))?.value as string | undefined;
  if (v) return v;
  const id = crypto.randomUUID();
  await db.meta.put({ key: 'deviceId', value: id });
  return id;
}
