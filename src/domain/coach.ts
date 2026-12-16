// Coach : règles locales, sans API (cahier des charges, section « Coach »).
import type { WeekInfo } from './cycle';
import { smoothed } from './stats';

export const KCAL_STEP = 150;
/** Après un ajustement, on attend 3 semaines avant d'en proposer un autre. */
export const ADJUST_WAIT_DAYS = 21;
const DAY = 86_400_000;
const t = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

export interface KcalAdjust { value: number; at: string }

export interface WeightTrend {
  /** Semaines couvertes par les pesées retenues. */
  weeks: number;
  /** kg par semaine, d'après la moyenne lissée. */
  rate: number;
  stable: boolean;
  fast: boolean;
}

/** Tendance sur les ~3 dernières semaines (au moins 3 pesées sur 14 jours). */
export function weightTrend(weights: { date: string; kg: number }[], today: string): WeightTrend | null {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.filter((w) => t(today) - t(w.date) <= 24 * DAY);
  if (recent.length < 3) return null;
  const span = (t(recent[recent.length - 1]!.date) - t(recent[0]!.date)) / DAY;
  if (span < 14) return null;
  const sm = smoothed(recent.map((w) => w.kg), 2);
  const delta = sm[sm.length - 1]! - sm[0]!;
  const weeks = span / 7;
  const rate = Math.round((delta / weeks) * 100) / 100;
  return { weeks: Math.round(weeks * 10) / 10, rate, stable: Math.abs(delta) <= 0.2, fast: rate > 0.4 };
}

export interface CoachInput {
  today: string;
  week: WeekInfo;
  /** Exercices dont la performance baisse depuis 2 séances (noms). */
  declining: string[];
  /** Intensité du MMA d'hier si ≥ 7, sinon null. */
  intenseMmaYesterday: number | null;
  todayIsMuscu: boolean;
  weights: { date: string; kg: number }[];
  waists: { date: string; cm: number }[];
  kcalAdjust: KcalAdjust | null;
  /** Nuits cochées « 7 à 9 h » sur les 7 derniers jours (null si la check-list n'est pas utilisée). */
  goodNights: number | null;
}

export type AdviceAction = 'deload' | 'kcal-plus' | 'kcal-moins';
export interface Advice {
  id: string;
  tone: 'attention' | 'action' | 'info';
  title: string;
  body: string;
  action?: { kind: AdviceAction; label: string };
}

const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

export function coachAdvice(i: CoachInput): Advice[] {
  const out: Advice[] = [];

  if (i.intenseMmaYesterday !== null && i.todayIsMuscu) {
    out.push({
      id: 'mma', tone: 'attention', title: `MMA intense hier (${i.intenseMmaYesterday}/10)`,
      body: 'Garde 2 répétitions en réserve sur chaque série aujourd’hui, pas d’échec. Les charges proposées en tiennent compte.',
    });
  }

  if (i.declining.length > 0 && !i.week.isDeload) {
    const names = i.declining.slice(0, 2).join(' et ') + (i.declining.length > 2 ? ` (+${i.declining.length - 2})` : '');
    const sleep = i.goodNights !== null && i.goodNights < 5 ? ` Tu n’as coché que ${i.goodNights} bonne${i.goodNights > 1 ? 's' : ''} nuit${i.goodNights > 1 ? 's' : ''} sur 7 : commence par là.` : '';
    out.push({
      id: 'deload', tone: 'attention', title: 'Tes performances baissent',
      body: `${names} recule${i.declining.length > 1 ? 'nt' : ''} depuis 2 séances. Vérifie ton sommeil (7 à 9 h) et ton alimentation (protéines, calories).${sleep} Si tu te sens à plat, fais une semaine allégée : moitié des séries.`,
      action: { kind: 'deload', label: 'Passer en semaine allégée' },
    });
  }

  if (i.week.isDeload) {
    out.push({ id: 'cycle', tone: 'info', title: 'Semaine allégée', body: 'Moitié des séries, sans aller à l’échec. Tu récupères pour repartir plus fort la semaine prochaine.' });
  } else if (i.week.weeksUntilDeload === 1) {
    out.push({ id: 'cycle', tone: 'info', title: 'Semaine allégée la semaine prochaine', body: 'Dernière semaine du cycle : donne tout, la récupération arrive.' });
  }

  const recentAdjust = i.kcalAdjust && t(i.today) - t(i.kcalAdjust.at) < ADJUST_WAIT_DAYS * DAY;
  const trend = weightTrend(i.weights, i.today);
  const w = [...i.waists].sort((a, b) => a.date.localeCompare(b.date));
  const waistUp = w.length >= 2 && w[w.length - 1]!.cm - w[w.length - 2]!.cm >= 1;
  if (!recentAdjust && trend) {
    if (trend.fast || (waistUp && trend.rate > 0)) {
      out.push({
        id: 'kcal', tone: 'action', title: 'Tu prends trop vite',
        body: waistUp
          ? `Ton tour de taille a augmenté et ton poids monte (${fmt(trend.rate)} kg par semaine) : réduis un peu, d’environ ${KCAL_STEP} kcal par jour.`
          : `${fmt(trend.rate)} kg par semaine, c’est plus que la cible (0,2 à 0,3) : une partie serait du gras. Réduis d’environ ${KCAL_STEP} kcal par jour.`,
        action: { kind: 'kcal-moins', label: `Retirer ${KCAL_STEP} kcal` },
      });
    } else if (trend.stable) {
      out.push({
        id: 'kcal', tone: 'action', title: 'Poids stable depuis 3 semaines',
        body: `Pour prendre du muscle, la balance doit monter doucement. Ajoute 150 à 200 kcal par jour (une poignée d’amandes, un yaourt et une banane…).`,
        action: { kind: 'kcal-plus', label: `Ajouter ${KCAL_STEP} kcal` },
      });
    }
  } else if (recentAdjust) {
    const days = ADJUST_WAIT_DAYS - Math.round((t(i.today) - t(i.kcalAdjust!.at)) / DAY);
    out.push({ id: 'kcal', tone: 'info', title: 'Ajustement en cours', body: `Calories ajustées de ${i.kcalAdjust!.value > 0 ? '+' : ''}${i.kcalAdjust!.value} kcal. Laisse ${days} jour${days > 1 ? 's' : ''} à ton corps avant de juger la balance.` });
  }

  return out;
}

/** Applique un ajustement, borné entre −500 et +800 kcal au total. */
export function applyKcal(current: KcalAdjust | null, kind: 'kcal-plus' | 'kcal-moins', today: string): KcalAdjust {
  const v = (current?.value ?? 0) + (kind === 'kcal-plus' ? KCAL_STEP : -KCAL_STEP);
  return { value: Math.max(-500, Math.min(800, v)), at: today };
}

/** Eau : environ 35 ml par kg, arrondi au décilitre. */
export const waterLiters = (kg: number) => Math.round(kg * 0.035 * 10) / 10;
