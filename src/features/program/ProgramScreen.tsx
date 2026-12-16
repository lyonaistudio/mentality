import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useActiveProfile } from '../../lib/profile';
import { DAY_ORDER, dayKeyOf, formatReps, type DayKey } from '../../data/program';
import { exerciseInfo } from '../../data/exercises';
import { estimateMinutes } from '../../domain/duration';
import { ScreenHeader } from '../../components/ScreenHeader';
import { IconChevron } from '../../components/Icons';
import { ExerciseSheet } from './ExerciseSheet';
import './ProgramScreen.css';

const SHORT: Record<DayKey, string> = { lundi: 'Lun', mardi: 'Mar', mercredi: 'Mer', jeudi: 'Jeu', vendredi: 'Ven', samedi: 'Sam', dimanche: 'Dim' };

export function ProgramScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  const pp = useLiveQuery(() => db.programs.get(profile.id), [profile.id]);
  const [selected, setSelected] = useState<DayKey>(dayKeyOf(new Date()));
  const [openId, setOpenId] = useState<string | null>(null);
  const day = pp?.program.days.find((d) => d.day === selected);

  return (
    <div className="program" data-day={selected}>
      <ScreenHeader eyebrow="Programme" onOpenSettings={onOpenSettings} />
      <div className="week-strip" role="tablist" aria-label="Jours de la semaine">
        {DAY_ORDER.map((d) => (
          <button key={d} role="tab" aria-selected={d === selected} data-day={d} className="week-day" onClick={() => setSelected(d)}>
            <span className="week-dot" aria-hidden="true" />
            {SHORT[d]}
          </button>
        ))}
      </div>

      {day && (
        <section className="program-day enter" key={selected}>
          <h1 className="display program-title">{day.title}</h1>
          {day.kind === 'muscu' ? (
            <p className="muted program-meta">
              <span className="num">~{estimateMinutes(day.exercises)} min</span> · {day.exercises.length} exercices
            </p>
          ) : (
            <p className="muted program-meta">{day.kind === 'mma' ? 'Pas de musculation : séance de MMA.' : 'Jour de repos.'}</p>
          )}
          {day.exercises.length > 0 && (
            <ol className="list">
              {day.exercises.map((e, i) => (
                <li key={e.exerciseId}>
                  <button className="row program-row" onClick={() => setOpenId(e.exerciseId)}>
                    <span className="program-idx num">{i + 1}</span>
                    <span className="program-ex">
                      <span className="program-name">{exerciseInfo(e.exerciseId).name}</span>
                      <span className="program-sub muted num">{formatReps(e)} · repos {e.restSec} s</span>
                    </span>
                    <IconChevron />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      {openId && <ExerciseSheet exerciseId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
