// « Duel » : chacun exporte son bilan en fichier, importe celui de l'autre,
// et on compare les progressions en pourcentage (les téléphones ne sont pas synchronisés).
import { EXERCISES } from '../data/exercises';

export const DUEL_FILE_TYPE = 'mentality-bilan';

export interface DuelFile {
  type: typeof DUEL_FILE_TYPE;
  version: 1;
  name: string;
  profileId: string;
  exportedAt: string;
  startWeightKg: number;
  weights: { date: string; kg: number }[];
  sessionDates: string[];
  completeWeeks: number;
  /** Par exercice : 1RM estimé de chaque séance, du plus ancien au plus récent. */
  exercises: Record<string, { date: string; e1rm: number }[]>;
}

/** Progression en % : moyenne des 2 dernières séances (hors première) vs première séance (1RM estimé). */
export function progressionPct(points: { e1rm: number }[]): number | null {
  const valid = points.filter((p) => p.e1rm > 0);
  if (valid.length < 2) return null;
  const first = valid[0]!.e1rm;
  // La première séance ne compte jamais dans la valeur récente.
  const recent = valid.slice(Math.max(1, valid.length - 2));
  const now = recent.reduce((a, p) => a + p.e1rm, 0) / recent.length;
  return Math.round(((now - first) / first) * 1000) / 10;
}

export function weightPct(file: Pick<DuelFile, 'startWeightKg' | 'weights'>): number | null {
  const last = file.weights[file.weights.length - 1];
  if (!last || file.startWeightKg <= 0) return null;
  return Math.round(((last.kg - file.startWeightKg) / file.startWeightKg) * 1000) / 10;
}

export interface DuelRow { label: string; mine: number | null; theirs: number | null; unit: '%' | ''; }

export function compareDuel(mine: DuelFile, theirs: DuelFile): DuelRow[] {
  const rows: DuelRow[] = [
    { label: 'Séances', mine: mine.sessionDates.length, theirs: theirs.sessionDates.length, unit: '' },
    { label: 'Semaines complètes', mine: mine.completeWeeks, theirs: theirs.completeWeeks, unit: '' },
    { label: 'Poids de corps', mine: weightPct(mine), theirs: weightPct(theirs), unit: '%' },
  ];
  const ids = Object.keys(EXERCISES).filter((id) => mine.exercises[id] || theirs.exercises[id]);
  for (const id of ids) {
    const a = progressionPct(mine.exercises[id] ?? []);
    const b = progressionPct(theirs.exercises[id] ?? []);
    if (a === null && b === null) continue;
    rows.push({ label: EXERCISES[id]!.name, mine: a, theirs: b, unit: '%' });
  }
  return rows;
}

export function parseDuel(text: string): { ok: true; file: DuelFile } | { ok: false; error: string } {
  let d: unknown;
  try { d = JSON.parse(text); } catch { return { ok: false, error: 'Ce fichier n’est pas un JSON valide.' }; }
  const f = d as Partial<DuelFile>;
  if (f?.type !== DUEL_FILE_TYPE || typeof f.name !== 'string' || !Array.isArray(f.weights) || !Array.isArray(f.sessionDates) || typeof f.exercises !== 'object' || f.exercises === null) {
    return { ok: false, error: 'Ce fichier n’est pas un bilan Mentality.' };
  }
  const exercises: DuelFile['exercises'] = {};
  for (const [id, pts] of Object.entries(f.exercises)) {
    if (!EXERCISES[id] || !Array.isArray(pts)) continue;
    exercises[id] = pts.filter((p) => typeof p?.e1rm === 'number' && typeof p?.date === 'string').map((p) => ({ date: p.date, e1rm: p.e1rm }));
  }
  return {
    ok: true,
    file: {
      type: DUEL_FILE_TYPE, version: 1, name: f.name.slice(0, 30), profileId: String(f.profileId ?? ''),
      exportedAt: String(f.exportedAt ?? ''), startWeightKg: Number(f.startWeightKg) || 0,
      weights: f.weights.filter((w) => typeof w?.kg === 'number').map((w) => ({ date: String(w.date), kg: w.kg })),
      sessionDates: f.sessionDates.filter((x): x is string => typeof x === 'string'),
      completeWeeks: Number(f.completeWeeks) || 0,
      exercises,
    },
  };
}
