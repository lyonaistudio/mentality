import { describe, expect, it } from 'vitest';
import { applyKcal, coachAdvice, weightTrend, waterLiters, type CoachInput } from '../src/domain/coach';
import { weekInfo } from '../src/domain/cycle';

const today = '2026-12-16';
const base: CoachInput = {
  today, week: weekInfo({ startMonday: '2026-12-07' }, today), declining: [], intenseMmaYesterday: null,
  todayIsMuscu: true, weights: [], waists: [], kcalAdjust: null, goodNights: null,
};
const weeks = (kgs: number[]) => kgs.map((kg, i) => ({ date: ['2026-11-25', '2026-12-02', '2026-12-09', '2026-12-16'][i]!, kg }));

describe('coach', () => {
  it('rien à dire quand tout va bien', () => {
    expect(coachAdvice(base)).toEqual([]);
  });

  it('perfs en baisse 2 séances de suite : sommeil, alimentation, semaine allégée proposée', () => {
    const a = coachAdvice({ ...base, declining: ['Squat'], goodNights: 3 });
    const d = a.find((x) => x.id === 'deload')!;
    expect(d.action?.kind).toBe('deload');
    expect(d.body).toMatch(/sommeil/);
    expect(d.body).toMatch(/3 bonnes nuits sur 7/);
    // Pas de proposition pendant la semaine allégée
    const deloadWeek = weekInfo({ startMonday: '2026-11-02' }, today);
    expect(deloadWeek.isDeload).toBe(true);
    expect(coachAdvice({ ...base, week: deloadWeek, declining: ['Squat'] }).some((x) => x.id === 'deload')).toBe(false);
  });

  it('MMA intense la veille : garder 2 RIR, seulement un jour de musculation', () => {
    expect(coachAdvice({ ...base, intenseMmaYesterday: 8 })[0]!.body).toMatch(/2 répétitions en réserve/);
    expect(coachAdvice({ ...base, intenseMmaYesterday: 8, todayIsMuscu: false })).toEqual([]);
  });

  it('poids stable 3 semaines : +150 à 200 kcal', () => {
    const a = coachAdvice({ ...base, weights: weeks([75, 75.1, 74.9, 75]) });
    expect(a[0]!.action?.kind).toBe('kcal-plus');
    expect(a[0]!.body).toMatch(/150 à 200 kcal/);
  });

  it('prise trop rapide (> 0,4 kg / semaine) ou tour de taille qui monte : réduire un peu', () => {
    expect(coachAdvice({ ...base, weights: weeks([75, 75.6, 76.2, 76.8]) })[0]!.action?.kind).toBe('kcal-moins');
    const waist = coachAdvice({ ...base, weights: weeks([75, 75.25, 75.5, 75.75]), waists: [{ date: '2026-11-16', cm: 80 }, { date: '2026-12-16', cm: 81.5 }] });
    expect(waist[0]!.action?.kind).toBe('kcal-moins');
    // Rythme dans la cible : rien
    expect(coachAdvice({ ...base, weights: weeks([75, 75.25, 75.5, 75.75]) })).toEqual([]);
  });

  it('après un ajustement, on attend 3 semaines', () => {
    const a = coachAdvice({ ...base, weights: weeks([75, 75, 75, 75]), kcalAdjust: { value: 150, at: '2026-12-09' } });
    expect(a[0]!.id).toBe('kcal');
    expect(a[0]!.action).toBeUndefined();
    expect(a[0]!.body).toMatch(/14 jours/);
  });

  it('il faut 3 pesées sur au moins 2 semaines pour juger', () => {
    expect(weightTrend(weeks([75, 75]), today)).toBeNull();
    expect(weightTrend([{ date: '2026-12-10', kg: 75 }, { date: '2026-12-13', kg: 75 }, { date: '2026-12-16', kg: 75 }], today)).toBeNull();
    expect(weightTrend(weeks([75, 75.6, 76.2, 76.8]), today)!.fast).toBe(true);
  });

  it('ajustements bornés et repères d’eau', () => {
    let k = null as ReturnType<typeof applyKcal> | null;
    for (let i = 0; i < 10; i++) k = applyKcal(k, 'kcal-plus', today);
    expect(k!.value).toBe(800);
    expect(applyKcal({ value: -450, at: today }, 'kcal-moins', today).value).toBe(-500);
    expect(waterLiters(75)).toBe(2.6);
  });
});
