import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Session, SetEntry } from '../../db/types';
import { getExerciseHistory, getStep, intenseMmaBefore, setFeedback, updateCursor, validateSet } from '../../db/session';
import { exerciseInfo } from '../../data/exercises';
import { computeVerdict, type Verdict } from '../../domain/progression';
import { startRest } from '../../domain/timer';
import { formatKg } from '../../lib/dates';
import { Stepper } from '../../components/Stepper';
import { IconBack, IconChevron } from '../../components/Icons';
import { ExerciseSheet } from '../program/ExerciseSheet';
import { SetEditSheet } from './SetEditSheet';
import { RirPicker } from './RirPicker';

interface ExerciseViewProps {
  session: Session;
  sessionSets: SetEntry[];
  restRunning: boolean;
  onGo: (index: number) => void;
  onOpenList: () => void;
  onFinish: () => void;
}

/** « La dernière fois : 22 kg × 10, 10, 9 » */
export function lastTimeLabel(sets: { kg: number; reps: number }[]): string {
  if (sets.length === 0) return '';
  const groups: { kg: number; reps: number[] }[] = [];
  for (const s of sets) {
    const g = groups[groups.length - 1];
    if (g && g.kg === s.kg) g.reps.push(s.reps);
    else groups.push({ kg: s.kg, reps: [s.reps] });
  }
  return groups.map((g) => `${formatKg(g.kg)} kg × ${g.reps.join(', ')}`).join(' · ');
}

export function ExerciseView({ session, sessionSets, restRunning, onGo, onOpenList, onFinish }: ExerciseViewProps) {
  const index = Math.min(session.cursor.exerciseIndex, session.plan.length - 1);
  const item = session.plan[index]!;
  const info = exerciseInfo(item.exerciseId);
  const [ficheOpen, setFicheOpen] = useState(false);
  const [editing, setEditing] = useState<SetEntry | null>(null);
  const [extra, setExtra] = useState(false);

  const data = useLiveQuery(async () => {
    const [history, step, mma] = await Promise.all([
      getExerciseHistory(session.profileId, item.exerciseId, session.id),
      getStep(session.profileId, item.exerciseId),
      intenseMmaBefore(session.profileId, session.date),
    ]);
    return { history, step, mma };
  }, [session.profileId, session.id, item.exerciseId]);

  const done = sessionSets.filter((s) => s.exerciseId === item.exerciseId).sort((a, b) => a.setIndex - b.setIndex);
  const isLastExercise = index === session.plan.length - 1;
  const pendingRir = session.cursor.pendingRir === item.exerciseId;
  const complete = done.length >= item.sets;

  const verdict: Verdict | null = data
    ? computeVerdict(data.history, { sets: item.sets, repMin: item.repMin, repMax: item.repMax, bodyPart: info.bodyPart, step: data.step }, {
      short: session.kind === 'courte', deload: session.kind === 'allégée', intenseMmaYesterday: data.mma,
    })
    : null;

  const last = data?.history[0];
  const kgUnit = info.equipment === 'haltères' ? 'kg / main' : 'kg';
  const targetReps = !verdict ? '' : verdict.kind === 'premiere' ? `${item.repMin}-${item.repMax}` : [...new Set(verdict.reps)].join(', ');
  const goal = verdict
    ? `${item.sets} × ${targetReps}${item.perSide ? ' par côté' : ''}${verdict.kg !== null ? ` à ${formatKg(verdict.kg)} kg` : ''}`
    : '';

  return (
    <div className="ex">
      <header className="ex-head">
        <button className="icon-btn" onClick={() => onGo(index - 1)} disabled={index === 0} aria-label="Exercice précédent"><IconBack /></button>
        <button className="ex-count" onClick={onOpenList} aria-label={`Exercice ${index + 1} sur ${session.plan.length}, voir la liste`}>
          <span className="num">{index + 1}</span><span className="muted"> / {session.plan.length}</span>
        </button>
        <button className="icon-btn" onClick={() => onGo(index + 1)} disabled={isLastExercise} aria-label="Exercice suivant"><IconChevron size={24} /></button>
      </header>

      <button className="ex-name" onClick={() => setFicheOpen(true)}>
        <h1 className="display">{info.name}</h1>
        <span className="ex-fiche muted">Voir la fiche</span>
      </button>

      {verdict && done.length === 0 && (
        <section className={`verdict verdict-${verdict.kind}`} aria-label="Conseil du jour">
          <p className="verdict-title">{verdict.title}</p>
          <p className="verdict-reason">{verdict.reason}</p>
        </section>
      )}

      <dl className="ex-facts">
        {last && (
          <div><dt>La dernière fois</dt><dd className="num">{lastTimeLabel(last.sets)}</dd></div>
        )}
        <div><dt>Objectif du jour</dt><dd className="num">{goal}</dd></div>
        {info.loadNote && <div><dt>Charge</dt><dd>{info.loadNote}</dd></div>}
      </dl>

      {done.length > 0 && (
        <ol className="ex-done" aria-label="Séries validées">
          {done.map((s) => (
            <li key={s.id}>
              <button className="ex-chip" onClick={() => setEditing(s)} aria-label={`Série ${s.setIndex + 1} : ${formatKg(s.kg)} kilos, ${s.reps} répétitions. Corriger ou annuler`}>
                <span className="ex-chip-n num">{s.setIndex + 1}</span>
                <span className="num">{formatKg(s.kg)} × {s.reps}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {pendingRir && !restRunning && (
        <RirPicker name={info.name} onPick={(v) => void setFeedback(session, item.exerciseId, v)} />
      )}

      {data && verdict && (!complete || extra) && (
        <SetPanel
          key={`${item.exerciseId}-${done.length}`}
          session={session}
          exerciseId={item.exerciseId}
          setNumber={done.length + 1}
          totalSets={item.sets}
          unit={kgUnit}
          step={data.step}
          bodyweight={info.equipment === 'poids du corps'}
          initialKg={prefillKg(session, item.exerciseId, done, verdict, info.equipment === 'poids du corps')}
          initialReps={prefillReps(session, item.exerciseId, done, verdict)}
          onValidate={async (kg, reps) => {
            const isLastSet = done.length + 1 === item.sets;
            const noRest = isLastSet && isLastExercise;
            await validateSet(session, item.exerciseId, kg, reps, noRest ? null : startRest(Date.now(), item.restSec), isLastSet);
            setExtra(false);
          }}
        />
      )}

      {complete && !extra && !pendingRir && (
        <div className="ex-next">
          {isLastExercise
            ? <button className="btn btn-primary" onClick={onFinish}>Terminer la séance</button>
            : <button className="btn btn-primary" onClick={() => onGo(index + 1)}>Exercice suivant</button>}
          <button className="btn btn-ghost" onClick={() => setExtra(true)}>Ajouter une série</button>
        </div>
      )}

      {ficheOpen && <ExerciseSheet exerciseId={item.exerciseId} onClose={() => setFicheOpen(false)} />}
      {editing && <SetEditSheet set={editing} unit={kgUnit} step={data?.step ?? info.step} onClose={() => setEditing(null)} />}
    </div>
  );
}

function prefillKg(session: Session, exerciseId: string, done: SetEntry[], verdict: Verdict, bodyweight: boolean): number | null {
  const d = session.cursor.draft;
  if (d && d.exerciseId === exerciseId) return d.kg;
  const prev = done[done.length - 1];
  if (prev) return prev.kg;
  if (verdict.kg !== null) return verdict.kg;
  return bodyweight ? 0 : null;
}

function prefillReps(session: Session, exerciseId: string, done: SetEntry[], verdict: Verdict): number | null {
  const d = session.cursor.draft;
  if (d && d.exerciseId === exerciseId) return d.reps;
  return verdict.reps[done.length] ?? done[done.length - 1]?.reps ?? verdict.reps[0] ?? null;
}

interface SetPanelProps {
  session: Session;
  exerciseId: string;
  setNumber: number;
  totalSets: number;
  unit: string;
  step: number;
  bodyweight: boolean;
  initialKg: number | null;
  initialReps: number | null;
  onValidate: (kg: number, reps: number) => Promise<void>;
}

function SetPanel({ session, exerciseId, setNumber, totalSets, unit, step, bodyweight, initialKg, initialReps, onValidate }: SetPanelProps) {
  const [kg, setKg] = useState<number | null>(initialKg);
  const [reps, setReps] = useState<number | null>(initialReps);
  const [busy, setBusy] = useState(false);

  const persist = (nextKg: number | null, nextReps: number | null) =>
    void updateCursor(session.id, { draft: { exerciseId, kg: nextKg, reps: nextReps } });

  const canValidate = kg !== null && reps !== null && reps > 0 && !busy;

  return (
    <section className="setpanel" aria-label={`Série ${setNumber}`}>
      <p className="eyebrow setpanel-title">
        {setNumber <= totalSets ? `Série ${setNumber} sur ${totalSets}` : `Série en plus (${setNumber})`}
      </p>
      {kg === null && (
        <p className="setpanel-hint">Choisis une charge qui te laisse 2 répétitions en réserve.</p>
      )}
      <Stepper label="Charge" value={kg} step={step} min={bodyweight ? -100 : 0} max={500} decimals={2} unit={unit}
        onChange={(v) => { setKg(v); persist(v, reps); }} />
      <Stepper label="Répétitions" value={reps} step={1} min={0} max={100} decimals={0} unit="reps"
        onChange={(v) => { setReps(v); persist(kg, v); }} />
      <button
        className="btn btn-primary setpanel-go"
        disabled={!canValidate}
        onClick={async () => {
          if (kg === null || reps === null) return;
          setBusy(true);
          try { await onValidate(kg, reps); } finally { setBusy(false); }
        }}
      >
        Valider la série
      </button>
    </section>
  );
}
