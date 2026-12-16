import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { muscuDaysTarget } from '../../db/bilan';
import type { ProfileId } from '../../db/types';
import { DAY_COLORS, type DayKey } from '../../data/program';
import { regularity } from '../../domain/stats';
import { MonthCalendar, type CalendarMark } from '../../components/charts/MonthCalendar';
import { IconBack, IconChevron } from '../../components/Icons';
import { formatKg, isoDay } from '../../lib/dates';

const monthLabel = (m: string) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));
const shiftMonth = (m: string, d: number) => { const [y, mo] = m.split('-').map(Number); const t = new Date(Date.UTC(y!, mo! - 1 + d, 1)); return t.toISOString().slice(0, 7); };
const dayLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

export function RegularitySection({ profileId }: { profileId: ProfileId }) {
  const today = isoDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const [sessions, mma, target, pp, sets] = await Promise.all([
      db.sessions.where('profileId').equals(profileId).toArray(),
      db.mma.where('profileId').equals(profileId).toArray(),
      muscuDaysTarget(profileId),
      db.programs.get(profileId),
      db.sets.where('profileId').equals(profileId).toArray(),
    ]);
    return { sessions, mma, target, pp, sets };
  }, [profileId]);
  if (!data) return null;

  const done = data.sessions.filter((s) => s.status === 'terminée');
  const reg = regularity(done, today, data.target);
  const marks: CalendarMark[] = [
    ...done.map((s) => ({ date: s.date, day: s.day })),
    ...data.mma.map((m) => ({ date: m.date, mma: true })),
  ];
  const titleOf = (d: DayKey) => data.pp?.program.days.find((x) => x.day === d)?.title ?? d;
  const daySessions = selected ? done.filter((s) => s.date === selected) : [];
  const dayMma = selected ? data.mma.filter((m) => m.date === selected) : [];

  return (
    <section className="bl-section" aria-labelledby="bl-reg">
      <h2 id="bl-reg" className="eyebrow">Régularité</h2>
      <div className="bl-figures">
        <div>
          <p className="bl-hero num">{reg.done}<span className="bl-hero-of">/{reg.target}</span></p>
          <p className="muted bl-fig-label">séances cette semaine</p>
        </div>
        <div>
          <p className="bl-hero num">{reg.streak}</p>
          <p className="muted bl-fig-label">{reg.streak > 1 ? 'semaines complètes de suite' : 'semaine complète de suite'}</p>
        </div>
      </div>

      <div className="bl-month">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mois précédent"><IconBack /></button>
        <p className="bl-month-label">{monthLabel(month)}</p>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= today.slice(0, 7)} aria-label="Mois suivant"><IconChevron size={24} /></button>
      </div>
      <MonthCalendar month={month} marks={marks} today={today} selected={selected} onSelect={(d) => setSelected(d === selected ? null : d)} />
      <p className="bl-cal-legend muted">
        <span className="bl-leg-disc" aria-hidden="true" /> musculation, à la couleur du jour
        <span className="bl-leg-ring" aria-hidden="true" /> MMA
      </p>

      {selected && (
        <div className="bl-daydetail" role="status">
          <p className="bl-daydetail-title">{dayLabel(selected)}</p>
          {daySessions.length === 0 && dayMma.length === 0 && <p className="muted">Pas d’entraînement ce jour-là.</p>}
          {daySessions.map((s) => {
            const n = data.sets.filter((x) => x.sessionId === s.id).length;
            const min = s.endedAt ? Math.max(1, Math.round((s.endedAt - s.startedAt) / 60000)) : null;
            return (
              <p key={s.id} className="bl-daydetail-row">
                <span className="bl-dot" style={{ background: DAY_COLORS[s.day] }} aria-hidden="true" />
                {titleOf(s.day)}{s.kind !== 'normale' ? ` (${s.kind})` : ''} · <span className="num">{n} séries{min ? ` · ${min} min` : ''}</span>
              </p>
            );
          })}
          {dayMma.map((m) => (
            <p key={m.id} className="bl-daydetail-row"><span className="bl-ring" aria-hidden="true" />MMA · <span className="num">{m.durationMin} min · intensité {formatKg(m.intensity)}/10</span></p>
          ))}
        </div>
      )}
    </section>
  );
}
