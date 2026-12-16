// Import / export du programme (fichier JSON), avec validation stricte :
// un fichier invalide ne remplace jamais le programme en place.
import { DAY_ORDER, type Program, type ProgramDay } from '../data/program';
import { EXERCISES } from '../data/exercises';

export const PROGRAM_FILE_TYPE = 'mentality-programme';

export function exportProgram(program: Program): string {
  return JSON.stringify({ type: PROGRAM_FILE_TYPE, version: 1, program }, null, 2);
}

const int = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export function parseProgram(text: string): { ok: true; program: Program } | { ok: false; error: string } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'Ce fichier n’est pas un JSON valide.' }; }
  const d = data as { type?: unknown; program?: { days?: unknown } };
  if (d?.type !== PROGRAM_FILE_TYPE || !d.program || !Array.isArray(d.program.days)) {
    return { ok: false, error: 'Ce fichier n’est pas un programme Mentality.' };
  }
  const days = d.program.days as ProgramDay[];
  if (days.length !== 7 || DAY_ORDER.some((k, i) => days[i]?.day !== k)) return { ok: false, error: 'Le programme doit contenir les 7 jours, du lundi au dimanche.' };
  for (const day of days) {
    if (!['muscu', 'mma', 'repos'].includes(day.kind) || typeof day.title !== 'string' || !Array.isArray(day.exercises)) {
      return { ok: false, error: `Jour « ${day.day} » invalide.` };
    }
    for (const e of day.exercises) {
      if (!EXERCISES[e.exerciseId]) return { ok: false, error: `Exercice inconnu : « ${String(e.exerciseId)} ».` };
      if (!int(e.sets, 1, 10) || !int(e.repMin, 1, 50) || !int(e.repMax, e.repMin, 50) || !int(e.restSec, 0, 600)) {
        return { ok: false, error: `Valeurs invalides pour « ${EXERCISES[e.exerciseId]!.name} » (${day.day}).` };
      }
    }
  }
  return {
    ok: true,
    program: {
      version: 1,
      days: days.map((day) => ({
        day: day.day, kind: day.kind, title: day.title.slice(0, 40),
        exercises: day.exercises.map((e) => ({
          exerciseId: e.exerciseId, sets: e.sets, repMin: e.repMin, repMax: e.repMax, restSec: e.restSec,
          ...(e.perSide ? { perSide: true } : {}),
        })),
      })),
    },
  };
}
