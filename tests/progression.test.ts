import { describe, expect, it } from 'vitest';
import { computeVerdict, increment, isDeclining, type ExerciseTarget, type PastExercise } from '../src/domain/progression';

const upper: ExerciseTarget = { sets: 3, repMin: 8, repMax: 10, bodyPart: 'haut', step: 2.5 };
const legs: ExerciseTarget = { sets: 4, repMin: 6, repMax: 8, bodyPart: 'jambes', step: 2.5 };
const sess = (kg: number, reps: number[], rir?: number, kind: PastExercise['kind'] = 'normale'): PastExercise =>
  ({ date: '2026-12-01', kind, sets: reps.map((r) => ({ kg, reps: r })), ...(rir === undefined ? {} : { rir }) });

describe('double progression', () => {
  it('première fois : aucune charge, chercher 2 répétitions en réserve', () => {
    const v = computeVerdict([], upper);
    expect(v.kind).toBe('premiere');
    expect(v.kg).toBeNull();
    expect(v.reason).toMatch(/2 répétitions en réserve/);
  });

  it('toutes les séries au haut avec ≥ 1 RIR → +2,5 kg (haut du corps)', () => {
    const v = computeVerdict([sess(22.5, [10, 10, 10], 1)], upper);
    expect(v.kind).toBe('monte');
    expect(v.kg).toBe(25);
    expect(v.title).toBe('Monte à 25 kg');
  });

  it('jambes → +5 kg', () => {
    const v = computeVerdict([sess(80, [8, 8, 8, 8], 2)], legs);
    expect(v.kg).toBe(85);
  });

  it('haltères de 2 en 2 → +2 kg ; pas de 1 kg → +2 kg', () => {
    expect(increment({ bodyPart: 'haut', step: 2 })).toBe(2);
    expect(increment({ bodyPart: 'haut', step: 1 })).toBe(2);
    expect(increment({ bodyPart: 'haut', step: 5 })).toBe(5);
    expect(increment({ bodyPart: 'jambes', step: 5 })).toBe(5);
  });

  it('au haut de la fourchette mais à l’échec (0 RIR) → on garde', () => {
    const v = computeVerdict([sess(22.5, [10, 10, 10], 0)], upper);
    expect(v.kind).toBe('garde');
    expect(v.kg).toBe(22.5);
  });

  it('pas encore au haut → garde, une répétition de plus (plafonnée au haut)', () => {
    const v = computeVerdict([sess(22, [10, 10, 9], 1)], upper);
    expect(v.kind).toBe('garde');
    expect(v.title).toBe('Garde 22 kg, vise une répétition de plus');
    expect(v.reps).toEqual([10, 10, 10]);
  });

  it('dépend des performances, pas du calendrier : sans progrès, on ne monte pas', () => {
    const h = [sess(22, [9, 9, 8], 2), sess(22, [9, 9, 8], 2), sess(22, [9, 9, 8], 2)];
    expect(computeVerdict(h, upper).kind).toBe('garde');
  });

  it('baisse 2 séances de suite → allège (−10 % au pas inférieur)', () => {
    const h = [sess(50, [6, 6, 5], 0), sess(50, [8, 7, 7], 1), sess(50, [9, 9, 8], 1)];
    expect(isDeclining(h)).toBe(true);
    const v = computeVerdict(h, upper);
    expect(v.kind).toBe('allege');
    expect(v.kg).toBe(45);
    expect(v.reason).toMatch(/sommeil/);
  });

  it('une séance courte n’est pas lue comme une baisse', () => {
    const h = [sess(50, [6, 6], 3, 'courte'), sess(50, [8, 8, 8], 1), sess(50, [8, 8, 7], 1)];
    expect(isDeclining(h)).toBe(false);
  });

  it('séance courte : aucune hausse proposée', () => {
    const v = computeVerdict([sess(22.5, [10, 10, 10], 2)], upper, { short: true });
    expect(v.kind).toBe('garde');
    expect(v.kg).toBe(22.5);
  });

  it('semaine allégée : moitié des séries', () => {
    const v = computeVerdict([sess(80, [8, 8, 8, 8], 2)], legs, { deload: true });
    expect(v.kind).toBe('allege');
    expect(v.reps).toHaveLength(2);
  });

  it('MMA intense la veille : pas de hausse, garder 2 RIR', () => {
    const v = computeVerdict([sess(22.5, [10, 10, 10], 1)], upper, { intenseMmaYesterday: true });
    expect(v.kind).toBe('garde');
    expect(v.reason).toMatch(/MMA/);
  });

  it('tractions assistées (charge négative) : monter = moins d’assistance', () => {
    const v = computeVerdict([sess(-20, [10, 10, 10, 10], 1)], { ...upper, sets: 4 });
    expect(v.kg).toBe(-17.5);
  });
});
