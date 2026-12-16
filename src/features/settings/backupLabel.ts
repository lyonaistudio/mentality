import { isoDay } from '../../lib/dates';

/** « aujourd’hui à 18:42 », « hier à 9:05 », « le 3 décembre à 20:10 ». */
export function formatBackupDate(ms: number, now = Date.now()): string {
  const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(ms);
  const d = isoDay(new Date(ms));
  if (d === isoDay(new Date(now))) return `aujourd’hui à ${time}`;
  if (d === isoDay(new Date(now - 86_400_000))) return `hier à ${time}`;
  const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(ms);
  return `le ${day} à ${time}`;
}
