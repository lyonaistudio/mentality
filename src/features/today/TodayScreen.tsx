import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useActiveProfile } from '../../lib/profile';
import { dayKeyOf, formatReps, type DayKey, type ProgramDay } from '../../data/program';
import { exerciseInfo } from '../../data/exercises';
import { estimateMinutes } from '../../domain/duration';
import { buildPlan, type PlanKind } from '../../domain/sessionPlan';
import { mondayOf, weekInfo } from '../../domain/cycle';
import { getActiveSession, getCycle, startSession } from '../../db/session';
import { formatLongDate, isoDay } from '../../lib/dates';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ShortSessionSheet } from '../session/ShortSessionSheet';
import { CatchUpSheet } from './CatchUpSheet';
import { MmaSheet } from './MmaSheet';
import { TodayBanners } from './TodayBanners';
import './TodayScreen.css';

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

export function TodayScreen({ onOpenSettings, onResume }: { onOpenSettings: () => void; onResume: () => void }) {
  const profile = useActiveProfile();
  const now = new Date();
  const today = isoDay(now);
  const key = dayKeyOf(now);
  const [sheet, setSheet] = useState<'short' | 'catchup' | 'mma' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const [pp, cycle, active, todays, mma] = await Promise.all([
      db.programs.get(profile.id),
      getCycle(profile.id),
      getActiveSession(profile.id),
      db.sessions.where('[profileId+date]').equals([profile.id, today]).filter((s) => s.status === 'terminée').toArray(),
      db.mma.where('[profileId+date]').equals([profile.id, today]).first(),
    ]);
    return { pp, cycle, active, todays, mma };
  }, [profile.id, today]);

  if (!data?.pp) return <div className="today" />;
  const { pp, cycle, active, todays, mma } = data;
  const day = pp.program.days.find((d) => d.day === key)!;
  const week = weekInfo(cycle ?? { startMonday: mondayOf(today) }, today);
  const baseKind: PlanKind = week.isDeload ? 'allégée' : 'normale';
  const plan = buildPlan(key, day.exercises, baseKind);
  const doneToday = todays.find((s) => !s.catchUp && s.day === key);

  const launch = async (d: ProgramDay, kind: PlanKind, catchUp: boolean) => {
    setError(null);
    try {
      await startSession(profile.id, d.day, kind, buildPlan(d.day, d.exercises, kind), catchUp);
      setSheet(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de lancer la séance.');
    }
  };

  return (
    <div className="today">
      <ScreenHeader eyebrow={formatLongDate(now)} onOpenSettings={onOpenSettings} />

      <section className="today-hero enter">
        <p className="today-day display">{key}</p>
        <h1 className="today-title display">{day.title}</h1>
        <p className="today-week">
          <span className="num">Semaine {week.week} sur {week.length}</span>
          <span className="muted">
            {week.isDeload ? ' · semaine allégée, moitié des séries' : ` · allégée à partir du ${fmtDate(week.nextDeloadMonday)}`}
          </span>
        </p>
        {day.kind === 'muscu' && (
          <p className="today-meta">
            <span className="num">~{estimateMinutes(plan)} min</span>
            <span aria-hidden="true">·</span>
            <span>{plan.length} exercices</span>
          </p>
        )}
      </section>

      <TodayBanners profileId={profile.id} onOpenSettings={onOpenSettings} />
      {error && <p className="today-error" role="alert">{error}</p>}

      {active ? (
        <div className="today-actions">
          <button className="btn btn-primary" data-day={active.day} onClick={onResume}>Reprendre la séance</button>
          <p className="muted today-note">
            Séance du {active.day} en cours, commencée à {new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(active.startedAt)}.
          </p>
        </div>
      ) : day.kind === 'muscu' ? (
        <div className="today-actions">
          {doneToday ? (
            <p className="today-done">Séance du jour faite. Bien joué.</p>
          ) : (
            <>
              <button className="btn btn-primary" onClick={() => void launch(day, baseKind, false)}>Commencer la séance</button>
              <button className="btn btn-quiet" onClick={() => setSheet('short')}>Pas en forme ? Séance courte</button>
            </>
          )}
          <button className="btn btn-ghost today-link" onClick={() => setSheet('catchup')}>Faire la séance d’un autre jour</button>
        </div>
      ) : day.kind === 'mma' ? (
        <div className="today-actions">
          {mma
            ? <p className="today-done num">MMA fait : {mma.durationMin} min, intensité {mma.intensity}/10.</p>
            : <p className="muted">Pas de musculation aujourd’hui : place au MMA.</p>}
          <button className="btn btn-primary" onClick={() => setSheet('mma')}>{mma ? 'Modifier le MMA' : 'MMA fait'}</button>
          <button className="btn btn-ghost today-link" onClick={() => setSheet('catchup')}>Rattraper une séance</button>
        </div>
      ) : (
        <div className="today-actions">
          <p className="muted">Récupère : c’est pendant le repos que le muscle se construit.</p>
          <button className="btn btn-quiet" onClick={() => setSheet('catchup')}>Rattraper une séance</button>
        </div>
      )}

      {day.kind === 'muscu' && !active && (
        <ol className="list today-list">
          {plan.map((e, i) => (
            <li key={e.exerciseId} className="row">
              <span className="today-idx num">{i + 1}</span>
              <span className="today-ex">{exerciseInfo(e.exerciseId).name}</span>
              <span className="today-reps num">{formatReps(e)}</span>
            </li>
          ))}
        </ol>
      )}

      {sheet === 'short' && (
        <ShortSessionSheet
          inProgress={false}
          minutes={estimateMinutes(buildPlan(key, day.exercises, 'courte'))}
          onConfirm={() => void launch(day, 'courte', false)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'catchup' && (
        <CatchUpSheet
          profileId={profile.id}
          days={pp.program.days.filter((d) => d.kind === 'muscu' && d.exercises.length > 0)}
          weekStart={mondayOf(today)}
          onPick={(d: DayKey) => { const pd = pp.program.days.find((x) => x.day === d)!; void launch(pd, baseKind, d !== key); }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'mma' && <MmaSheet profileId={profile.id} date={today} existing={mma} onClose={() => setSheet(null)} />}
    </div>
  );
}
