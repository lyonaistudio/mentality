import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { ProfileId } from '../../db/types';
import type { DayKey, ProgramDay } from '../../data/program';
import { estimateMinutes } from '../../domain/duration';
import { addDays } from '../../domain/cycle';
import { Sheet } from '../../components/Sheet';
import { IconChevron } from '../../components/Icons';

/** Rattrapage : lancer la séance d'un autre jour. Indique ce qui est déjà fait cette semaine. */
export function CatchUpSheet({ profileId, days, weekStart, onPick, onClose }: {
  profileId: ProfileId; days: ProgramDay[]; weekStart: string; onPick: (d: DayKey) => void; onClose: () => void;
}) {
  const doneDays = useLiveQuery(async () => {
    const end = addDays(weekStart, 6);
    const list = await db.sessions.where('profileId').equals(profileId)
      .filter((s) => s.status === 'terminée' && s.date >= weekStart && s.date <= end).toArray();
    return new Set(list.map((s) => s.day));
  }, [profileId, weekStart]);

  return (
    <Sheet title="Quelle séance ?" onClose={onClose}>
      <ul className="list">
        {days.map((d) => (
          <li key={d.day} data-day={d.day}>
            <button className="row catchup-row" onClick={() => onPick(d.day)}>
              <span className="catchup-dot" aria-hidden="true" />
              <span className="catchup-text">
                <span className="catchup-day">{d.day.charAt(0).toUpperCase() + d.day.slice(1)} · {d.title}</span>
                <span className="muted num">~{estimateMinutes(d.exercises)} min{doneDays?.has(d.day) ? ' · déjà faite cette semaine' : ''}</span>
              </span>
              <IconChevron />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
