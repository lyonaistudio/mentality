// Chronomètre de repos calculé à partir d'horodatages (Date.now()).
// On ne décompte JAMAIS avec setInterval : l'affichage se contente de relire
// l'heure, donc le chrono reste juste après verrouillage ou changement d'app.

export interface RestTimer {
  /** Horodatage (ms) de fin du repos. */
  endsAt: number;
  /** Durée de référence (s) pour dessiner l'anneau. */
  totalSec: number;
}

export function startRest(now: number, sec: number): RestTimer {
  return { endsAt: now + sec * 1000, totalSec: sec };
}

export function remainingMs(t: RestTimer, now: number): number {
  return Math.max(0, t.endsAt - now);
}

/** Secondes restantes affichées (arrondi supérieur : « 0:01 » jusqu'au bout). */
export function remainingSec(t: RestTimer, now: number): number {
  return Math.ceil(remainingMs(t, now) / 1000);
}

export function isDone(t: RestTimer, now: number): boolean {
  return remainingMs(t, now) === 0;
}

/** Part de l'anneau encore pleine, de 1 (début) à 0 (fin). */
export function ringProgress(t: RestTimer, now: number): number {
  if (t.totalSec <= 0) return 0;
  return Math.min(1, remainingMs(t, now) / (t.totalSec * 1000));
}

/** −15 s / +15 s. Ne descend jamais sous « maintenant » ; l'anneau s'agrandit si on dépasse la durée initiale. */
export function adjustRest(t: RestTimer, deltaSec: number, now: number): RestTimer {
  const base = Math.max(t.endsAt, now);
  const endsAt = Math.max(now, base + deltaSec * 1000);
  const remaining = (endsAt - now) / 1000;
  return { endsAt, totalSec: Math.max(t.totalSec, Math.ceil(remaining)) };
}

/** Passer : le repos se termine immédiatement. */
export function skipRest(t: RestTimer, now: number): RestTimer {
  return { ...t, endsAt: Math.min(t.endsAt, now) };
}

export function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
