import { describe, expect, it } from 'vitest';
import { bodyReading, exerciseSeries, muscleSets, niceTicks, regularity, smoothed } from '../src/domain/stats';
import { compareDuel, parseDuel, progressionPct, weightPct, type DuelFile } from '../src/domain/duel';
import { EXERCISES } from '../src/data/exercises';

const done = (date: string) => ({ date, status: 'terminée', kind: 'normale' });

describe('régularité', () => {
  it('compte les jours distincts de la semaine', () => {
    const r = regularity([done('2026-12-14'), done('2026-12-14'), done('2026-12-16')], '2026-12-16', 4);
    expect(r.done).toBe(2);
    expect(r.thisWeekComplete).toBe(false);
  });
  it('série de semaines complètes, la semaine en cours seulement si elle est complète', () => {
    const s = [
      ...['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done),
      ...['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11'].map(done),
      done('2026-12-14'),
    ];
    expect(regularity(s, '2026-12-16', 4).streak).toBe(2);
    expect(regularity([...s, ...['2026-12-15', '2026-12-16', '2026-12-17'].map(done)], '2026-12-17', 4).streak).toBe(3);
  });
  it('une séance en cours ne compte pas', () => {
    expect(regularity([{ date: '2026-12-16', status: 'en cours', kind: 'normale' }], '2026-12-16', 4).done).toBe(0);
  });
});

describe('séries par muscle', () => {
  it('principal = 1, secondaire = 0,5, limité à la semaine', () => {
    const m = muscleSets(
      [
        { exerciseId: 'incline-db-press', date: '2026-12-14', kg: 20, reps: 8 },
        { exerciseId: 'incline-db-press', date: '2026-12-14', kg: 20, reps: 8 },
        { exerciseId: 'incline-db-press', date: '2026-12-07', kg: 20, reps: 8 },
      ],
      '2026-12-14', (id) => EXERCISES[id],
    );
    expect(m.get('Pectoraux')).toBe(2);
    expect(m.get('Triceps')).toBe(1);
  });
});

describe('courbes et poids', () => {
  it('série d’un exercice triée dans le temps, avec charge max, 1RM et volume', () => {
    const s = exerciseSeries([
      { date: '2026-12-09', startedAt: 2, sets: [{ kg: 22, reps: 10 }] },
      { date: '2026-12-02', startedAt: 1, sets: [{ kg: 20, reps: 10 }, { kg: 20, reps: 9 }] },
    ], true);
    expect(s.map((p) => p.topKg)).toEqual([20, 22]);
    expect(s[0]!.volume).toBe(760);
    expect(s[1]!.e1rm).toBeCloseTo(29.3, 1);
  });
  it('moyenne lissée sur 3 pesées', () => {
    expect(smoothed([75, 76, 77, 78])).toEqual([75, 75.5, 76, 77]);
  });
  it('lecture muscle / gras, tour de taille facultatif', () => {
    // +0,25 kg / semaine pendant 3 semaines
    const w = ['2026-11-25', '2026-12-02', '2026-12-09', '2026-12-16'].map((date, i) => ({ date, kg: 75 + i * 0.25 }));
    expect(bodyReading(w, []).tone).toBe('bien');
    expect(bodyReading(w, []).message).not.toMatch(/taille/);
    expect(bodyReading(w, [{ date: '2026-11-25', cm: 80 }, { date: '2026-12-16', cm: 80.3 }]).message).toMatch(/surtout du muscle/);
    expect(bodyReading(w, [{ date: '2026-11-25', cm: 80 }, { date: '2026-12-16', cm: 82 }]).tone).toBe('attention');
    const fast = w.map((x, i) => ({ ...x, kg: 75 + i * 0.8 }));
    expect(bodyReading(fast, []).tone).toBe('attention');
    const flat = w.map((x) => ({ ...x, kg: 75 }));
    expect(bodyReading(flat, []).message).toMatch(/monter doucement/);
    expect(bodyReading(w.slice(0, 1), []).tone).toBe('neutre');
  });
  it('graduations rondes', () => {
    expect(niceTicks(72, 78)).toEqual([72, 74, 76, 78]);
    expect(niceTicks(0, 1000, 4)).toEqual([0, 250, 500, 750, 1000]);
  });
});

describe('duel', () => {
  const file = (name: string, pts: number[], weights: number[]): DuelFile => ({
    type: 'mentality-bilan', version: 1, name, profileId: name.toLowerCase(), exportedAt: '2026-12-16',
    startWeightKg: 75, weights: weights.map((kg, i) => ({ date: `2026-12-0${i + 1}`, kg })),
    sessionDates: pts.map((_, i) => `2026-12-0${i + 1}`), completeWeeks: 2,
    exercises: { squat: pts.map((e1rm, i) => ({ date: `2026-12-0${i + 1}`, e1rm })) },
  });
  it('progression en % : moyenne des 2 dernières vs la première', () => {
    expect(progressionPct([{ e1rm: 100 }, { e1rm: 108 }, { e1rm: 112 }])).toBe(10);
    expect(progressionPct([{ e1rm: 100 }])).toBeNull();
  });
  it('poids en %', () => {
    expect(weightPct({ startWeightKg: 75, weights: [{ date: 'x', kg: 76.5 }] })).toBe(2);
  });
  it('compare deux bilans et refuse les fichiers étrangers', () => {
    const a = file('Zonzal', [100, 105, 110], [75, 76]);
    const b = file('Toto', [80, 82], [72]);
    const rows = compareDuel(a, b);
    expect(rows.find((r) => r.label === 'Squat')).toEqual({ label: 'Squat', mine: 7.5, theirs: 2.5, unit: '%' });
    const parsed = parseDuel(JSON.stringify(b));
    expect(parsed.ok).toBe(true);
    expect(parseDuel('{"type":"autre"}').ok).toBe(false);
    expect(parseDuel('nope').ok).toBe(false);
  });
});
