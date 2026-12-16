import { describe, expect, it } from 'vitest';
import { bestE1rm, detectRecords, epley, volume } from '../src/domain/records';

describe('1RM estimé (Epley)', () => {
  it('100 kg × 10 ≈ 133,3 kg', () => {
    expect(epley(100, 10)).toBeCloseTo(133.33, 1);
  });
  it('une répétition = la charge', () => {
    expect(epley(120, 1)).toBe(120);
  });
  it('meilleur 1RM d’une liste', () => {
    expect(bestE1rm([{ kg: 100, reps: 5 }, { kg: 90, reps: 10 }])).toBeCloseTo(120, 1);
  });
});

describe('volume', () => {
  it('kg × reps, haltères ×2', () => {
    expect(volume([{ kg: 20, reps: 10 }, { kg: 20, reps: 8 }])).toBe(360);
    expect(volume([{ kg: 20, reps: 10 }], true)).toBe(400);
  });
});

describe('records', () => {
  const prev = [{ kg: 80, reps: 8 }, { kg: 80, reps: 7 }];
  it('pas de record à la toute première séance', () => {
    expect(detectRecords([], [{ kg: 80, reps: 8 }])).toEqual([]);
  });
  it('1RM estimé battu (plus de reps à la même charge)', () => {
    const r = detectRecords(prev, [{ kg: 80, reps: 9 }]);
    expect(r.map((x) => x.kind)).toEqual(['1RM estimé']);
  });
  it('charge battue', () => {
    const r = detectRecords(prev, [{ kg: 85, reps: 6 }]);
    expect(r.map((x) => x.kind)).toContain('Charge');
  });
  it('égaler n’est pas battre', () => {
    expect(detectRecords(prev, [{ kg: 80, reps: 8 }])).toEqual([]);
  });
  it('poids du corps : record de répétitions', () => {
    const r = detectRecords([{ kg: 0, reps: 8 }], [{ kg: 0, reps: 10 }]);
    expect(r).toEqual([expect.objectContaining({ kind: 'Répétitions', value: 10, previous: 8 })]);
  });
});
