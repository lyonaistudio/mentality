// Toutes les dates « du jour » sont calculées à l'heure de Paris.
const TZ = 'Europe/Paris';

/** Date locale Paris au format AAAA-MM-JJ. */
export function isoDay(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Heure (0-23) à Paris. */
export function parisHour(date: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(date));
}

export function formatLongDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

export function formatKg(kg: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(kg);
}

export function formatHeight(cm: number): string {
  const m = Math.floor(cm / 100);
  const rest = String(Math.round(cm % 100)).padStart(2, '0');
  return `${m}m${rest}`;
}
