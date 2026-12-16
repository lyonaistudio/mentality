import { describe, expect, it } from 'vitest';
import { maintenanceKcal, proteinRange, targetKcal } from '../src/domain/nutrition';
import { estimateMinutes } from '../src/domain/duration';
import { DEFAULT_PROGRAM } from '../src/data/program';
import { EXERCISES } from '../src/data/exercises';

describe('repères protéines (valeurs du cahier des charges)', () => {
  it('Zonzal, 75 kg : environ 120 à 165 g', () => {
    expect(proteinRange(75)).toEqual({ min: 120, max: 165 });
  });
  it('Toto, 72 kg : environ 115 à 160 g', () => {
    expect(proteinRange(72)).toEqual({ min: 115, max: 160 });
  });
});

describe('calories', () => {
  it('se recalculent quand le poids change', () => {
    const a = maintenanceKcal({ weightKg: 75, heightCm: 180, age: 21 });
    const b = maintenanceKcal({ weightKg: 78, heightCm: 180, age: 21 });
    expect(b).toBeGreaterThan(a);
  });
  it('partent de +250 kcal au-dessus du maintien', () => {
    const body = { weightKg: 72, heightCm: 170, age: 27 };
    expect(targetKcal(body)).toBe(maintenanceKcal(body) + 250);
  });
});

describe('programme pré-chargé', () => {
  it('chaque exercice a une fiche complète', () => {
    for (const day of DEFAULT_PROGRAM.days) {
      for (const e of day.exercises) {
        const info = EXERCISES[e.exerciseId];
        expect(info, e.exerciseId).toBeDefined();
        expect(info!.cues).toHaveLength(3);
        expect(info!.alternatives).toHaveLength(2);
        expect(info!.mistake.length).toBeGreaterThan(10);
      }
    }
  });
  it('durées estimées plausibles (45 à 90 min)', () => {
    for (const day of DEFAULT_PROGRAM.days.filter((d) => d.kind === 'muscu')) {
      const m = estimateMinutes(day.exercises);
      expect(m, day.day).toBeGreaterThanOrEqual(45);
      expect(m, day.day).toBeLessThanOrEqual(90);
    }
  });
});
