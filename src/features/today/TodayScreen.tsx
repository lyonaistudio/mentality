import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useActiveProfile } from '../../lib/profile';
import { dayKeyOf, formatReps } from '../../data/program';
import { exerciseInfo } from '../../data/exercises';
import { estimateMinutes } from '../../domain/duration';
import { formatLongDate } from '../../lib/dates';
import { ScreenHeader } from '../../components/ScreenHeader';
import './TodayScreen.css';

export function TodayScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  const pp = useLiveQuery(() => db.programs.get(profile.id), [profile.id]);
  const now = new Date();
  const key = dayKeyOf(now);
  const day = pp?.program.days.find((d) => d.day === key);

  return (
    <div className="today">
      <ScreenHeader eyebrow={formatLongDate(now)} onOpenSettings={onOpenSettings} />
      {day && (
        <>
          <section className="today-hero enter">
            <p className="today-day display">{key}</p>
            <h1 className="today-title display">{day.title}</h1>
            {day.kind === 'muscu' && (
              <p className="today-meta">
                <span className="num">~{estimateMinutes(day.exercises)} min</span>
                <span aria-hidden="true">·</span>
                <span>{day.exercises.length} exercices</span>
              </p>
            )}
            {day.kind === 'mma' && <p className="today-meta">Pas de musculation aujourd’hui : place au MMA.</p>}
            {day.kind === 'repos' && <p className="today-meta">Récupère : c’est pendant le repos que le muscle se construit.</p>}
          </section>

          {day.kind === 'muscu' && (
            <ol className="list today-list">
              {day.exercises.map((e, i) => (
                <li key={e.exerciseId} className="row">
                  <span className="today-idx num">{i + 1}</span>
                  <span className="today-ex">{exerciseInfo(e.exerciseId).name}</span>
                  <span className="today-reps num">{formatReps(e)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
