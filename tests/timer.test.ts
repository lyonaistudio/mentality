import { describe, expect, it } from 'vitest';
import { adjustRest, formatClock, isDone, remainingSec, ringProgress, skipRest, startRest } from '../src/domain/timer';

const T0 = 1_700_000_000_000;

describe('chronomètre basé sur les horodatages', () => {
  it('reste juste même si l’app est suspendue (aucun tick entre-temps)', () => {
    const t = startRest(T0, 90);
    // Téléphone verrouillé 61,2 s : aucun setInterval n'a tourné, on relit juste l'heure.
    expect(remainingSec(t, T0 + 61_200)).toBe(29);
    expect(isDone(t, T0 + 89_999)).toBe(false);
    expect(isDone(t, T0 + 90_000)).toBe(true);
    // Retour bien après la fin : 0, jamais négatif.
    expect(remainingSec(t, T0 + 10 * 60_000)).toBe(0);
  });

  it('affiche l’arrondi supérieur', () => {
    const t = startRest(T0, 60);
    expect(remainingSec(t, T0 + 100)).toBe(60);
    expect(remainingSec(t, T0 + 59_001)).toBe(1);
  });

  it('+15 s et −15 s', () => {
    let t = startRest(T0, 60);
    t = adjustRest(t, 15, T0 + 10_000);
    expect(remainingSec(t, T0 + 10_000)).toBe(65);
    expect(t.totalSec).toBe(65);
    t = adjustRest(t, -15, T0 + 10_000);
    expect(remainingSec(t, T0 + 10_000)).toBe(50);
  });

  it('−15 s ne passe jamais sous zéro', () => {
    const t = adjustRest(startRest(T0, 10), -15, T0 + 2_000);
    expect(remainingSec(t, T0 + 2_000)).toBe(0);
    expect(isDone(t, T0 + 2_000)).toBe(true);
  });

  it('+15 s après la fin repart de maintenant', () => {
    const t = adjustRest(startRest(T0, 30), 15, T0 + 120_000);
    expect(remainingSec(t, T0 + 120_000)).toBe(15);
  });

  it('passer termine immédiatement', () => {
    const t = skipRest(startRest(T0, 120), T0 + 5_000);
    expect(isDone(t, T0 + 5_000)).toBe(true);
  });

  it('l’anneau se vide de 1 à 0', () => {
    const t = startRest(T0, 100);
    expect(ringProgress(t, T0)).toBe(1);
    expect(ringProgress(t, T0 + 50_000)).toBeCloseTo(0.5);
    expect(ringProgress(t, T0 + 200_000)).toBe(0);
  });

  it('format m:ss', () => {
    expect(formatClock(150)).toBe('2:30');
    expect(formatClock(5)).toBe('0:05');
  });
});
