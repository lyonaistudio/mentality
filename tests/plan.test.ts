import { describe, expect, it } from 'vitest';
import { buildPlan, shortenInProgress } from '../src/domain/sessionPlan';
import { DEFAULT_PROGRAM } from '../src/data/program';
import { estimateMinutes } from '../src/domain/duration';
import { deloadNow, mondayOf, weekInfo } from '../src/domain/cycle';

const day = (d: string) => DEFAULT_PROGRAM.days.find((x) => x.day === d)!;

describe('séance courte', () => {
  it('lundi : les 4 exercices imposés, une série de moins', () => {
    const p = buildPlan('lundi', day('lundi').exercises, 'courte');
    expect(p.map((e) => e.exerciseId)).toEqual(['incline-db-press', 'cable-fly-mid', 'cable-fly-low', 'triceps-rope']);
    expect(p.map((e) => e.sets)).toEqual([3, 2, 2, 2]);
  });
  it('autres jours : les 4 premiers exercices, au moins 2 séries', () => {
    const p = buildPlan('jeudi', day('jeudi').exercises, 'courte');
    expect(p.map((e) => e.exerciseId)).toEqual(['squat', 'romanian-deadlift', 'leg-press', 'leg-curl']);
    expect(p.every((e) => e.sets >= 2)).toBe(true);
  });
  it('dure environ 40 minutes au plus', () => {
    for (const d of ['lundi', 'mercredi', 'jeudi', 'vendredi']) {
      const m = estimateMinutes(buildPlan(d as 'lundi', day(d).exercises, 'courte'));
      expect(m, d).toBeLessThanOrEqual(45);
      expect(m, d).toBeGreaterThanOrEqual(25);
    }
  });
  it('en cours de séance : ce qui est commencé reste', () => {
    const plan = day('mercredi').exercises;
    const p = shortenInProgress('mercredi', plan, ['pull-ups', 'barbell-row']);
    expect(p[0]).toEqual(plan[0]);
    expect(p[1]).toEqual(plan[1]);
    expect(p.map((e) => e.exerciseId)).toEqual(['pull-ups', 'barbell-row', 'lat-pulldown', 'seated-cable-row']);
  });
  it('semaine allégée : moitié des séries', () => {
    expect(buildPlan('jeudi', day('jeudi').exercises, 'allégée').map((e) => e.sets)).toEqual([2, 2, 2, 2, 2, 2]);
  });
});

describe('cycle de 7 semaines', () => {
  it('lundi de la semaine', () => {
    expect(mondayOf('2026-12-16')).toBe('2026-12-14');
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
  });
  it('« Semaine 3 sur 7 » et semaine allégée annoncée', () => {
    const w = weekInfo({ startMonday: '2026-11-30' }, '2026-12-16');
    expect(w.week).toBe(3);
    expect(w.isDeload).toBe(false);
    expect(w.nextDeloadMonday).toBe('2027-01-11');
  });
  it('la 7e semaine est allégée, puis un nouveau cycle commence', () => {
    expect(weekInfo({ startMonday: '2026-11-02' }, '2026-12-16').isDeload).toBe(true);
    expect(weekInfo({ startMonday: '2026-11-02' }, '2026-12-21').week).toBe(1);
  });
  it('avancer la semaine allégée', () => {
    expect(weekInfo(deloadNow('2026-12-16'), '2026-12-16').isDeload).toBe(true);
  });
});
