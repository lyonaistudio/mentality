import { DAY_COLORS, DAY_ON_COLORS, type DayKey } from '../../data/program';
import { addDays, mondayOf } from '../../domain/cycle';
import './charts.css';

export interface CalendarMark { date: string; day?: DayKey; mma?: boolean }

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/**
 * Calendrier du mois. Séance de musculation = disque plein à la couleur du jour ;
 * MMA = anneau. La forme porte l'information, la couleur n'est jamais seule.
 */
export function MonthCalendar({ month, marks, today, selected, onSelect }: {
  month: string; marks: CalendarMark[]; today: string; selected: string | null; onSelect: (d: string) => void;
}) {
  const first = `${month}-01`;
  const start = mondayOf(first);
  const nextMonth = (() => { const [y, m] = month.split('-').map(Number); return m === 12 ? `${y! + 1}-01` : `${y}-${String(m! + 1).padStart(2, '0')}`; })();
  const days: string[] = [];
  for (let d = start; d < `${nextMonth}-01` || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);

  const byDate = new Map<string, CalendarMark[]>();
  for (const m of marks) byDate.set(m.date, [...(byDate.get(m.date) ?? []), m]);

  return (
    <div className="cal" role="grid" aria-label="Calendrier des séances">
      <div className="cal-head" role="row">{WEEK.map((w, i) => <span key={i} role="columnheader" className="cal-wd">{w}</span>)}</div>
      <div className="cal-grid">
        {days.map((d) => {
          const inMonth = d.startsWith(month);
          const list = byDate.get(d) ?? [];
          const sess = list.find((m) => m.day);
          const mma = list.some((m) => m.mma);
          const n = Number(d.slice(8));
          const style = sess?.day ? { background: DAY_COLORS[sess.day], color: DAY_ON_COLORS[sess.day] } : undefined;
          return (
            <button
              key={d} role="gridcell" className={`cal-cell${inMonth ? '' : ' out'}${d === today ? ' today' : ''}${d === selected ? ' sel' : ''}`}
              onClick={() => onSelect(d)} disabled={!inMonth}
              aria-label={`${n}${sess ? ', séance' : ''}${mma ? ', MMA' : ''}`}
            >
              <span className={`cal-n num${sess ? ' filled' : ''}${mma && !sess ? ' ring' : ''}`} style={style}>{n}</span>
              {mma && sess && <span className="cal-mma-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
