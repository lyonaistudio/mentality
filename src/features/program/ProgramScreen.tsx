import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useActiveProfile } from '../../lib/profile';
import { DAY_ORDER, dayKeyOf, formatReps, type DayKey, type Program, type ProgramExercise } from '../../data/program';
import { exerciseInfo } from '../../data/exercises';
import { estimateMinutes } from '../../domain/duration';
import { exportProgram, parseProgram } from '../../domain/programFile';
import { resetProgram, saveProgram } from '../../db/session';
import { pickTextFile, saveTextFile } from '../../lib/files';
import { ScreenHeader } from '../../components/ScreenHeader';
import { IconChevron } from '../../components/Icons';
import { Sheet } from '../../components/Sheet';
import { ExerciseSheet } from './ExerciseSheet';
import { EditExerciseSheet, ExercisePicker } from './EditExerciseSheet';
import './ProgramScreen.css';

const SHORT: Record<DayKey, string> = { lundi: 'Lun', mardi: 'Mar', mercredi: 'Mer', jeudi: 'Jeu', vendredi: 'Ven', samedi: 'Sam', dimanche: 'Dim' };

export function ProgramScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  const pp = useLiveQuery(() => db.programs.get(profile.id), [profile.id]);
  const [selected, setSelected] = useState<DayKey>(dayKeyOf(new Date()));
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const day = pp?.program.days.find((d) => d.day === selected);

  const mutateDay = async (fn: (list: ProgramExercise[]) => ProgramExercise[]) => {
    if (!pp) return;
    const program: Program = structuredClone(pp.program);
    const d = program.days.find((x) => x.day === selected)!;
    d.exercises = fn(d.exercises);
    await saveProgram(profile.id, program);
  };

  const move = (i: number, dir: -1 | 1) => mutateDay((list) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j]!, next[i]!];
    return next;
  });

  const importFile = async () => {
    setMessage(null);
    const text = await pickTextFile();
    if (text === null) return;
    const res = parseProgram(text);
    if (!res.ok) { setMessage(res.error); return; }
    await saveProgram(profile.id, res.program);
    setMessage('Programme chargé. Ton historique est conservé.');
  };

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
          <div className="program-titlebar">
            <h1 className="display program-title">{day.title}</h1>
            {day.kind === 'muscu' && (
              <button className="btn btn-quiet program-edit" aria-pressed={editing} onClick={() => setEditing(!editing)}>
                {editing ? 'Terminé' : 'Modifier'}
              </button>
            )}
          </div>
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
                <li key={`${e.exerciseId}-${i}`} className={editing ? 'program-li-edit' : undefined}>
                  <button className="row program-row" onClick={() => (editing ? setEditIdx(i) : setOpenId(e.exerciseId))}>
                    <span className="program-idx num">{i + 1}</span>
                    <span className="program-ex">
                      <span className="program-name">{exerciseInfo(e.exerciseId).name}</span>
                      <span className="program-sub muted num">{formatReps(e)} · repos {e.restSec} s</span>
                    </span>
                    {!editing && <IconChevron />}
                  </button>
                  {editing && (
                    <span className="program-move">
                      <button className="icon-btn" onClick={() => void move(i, -1)} disabled={i === 0} aria-label={`Monter ${exerciseInfo(e.exerciseId).name}`}>
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
                      </button>
                      <button className="icon-btn" onClick={() => void move(i, 1)} disabled={i === day.exercises.length - 1} aria-label={`Descendre ${exerciseInfo(e.exerciseId).name}`}>
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}

          {editing && (
            <div className="program-tools">
              <button className="btn btn-quiet" onClick={() => setAdding(true)}>Ajouter un exercice</button>
              <p className="eyebrow program-tools-title">Programme complet</p>
              <button className="btn btn-quiet" onClick={() => pp && void saveTextFile('mentality-programme.json', exportProgram(pp.program))}>Exporter le programme</button>
              <button className="btn btn-quiet" onClick={() => void importFile()}>Charger un programme (fichier)</button>
              <button className="btn btn-ghost program-reset" onClick={() => setConfirmReset(true)}>Recharger le programme d’origine</button>
              {message && <p className="program-msg" role="status">{message}</p>}
            </div>
          )}
        </section>
      )}

      {openId && <ExerciseSheet exerciseId={openId} onClose={() => setOpenId(null)} />}
      {editIdx !== null && day?.exercises[editIdx] && (
        <EditExerciseSheet
          item={day.exercises[editIdx]}
          onSave={async (next) => { await mutateDay((l) => l.map((x, i) => (i === editIdx ? next : x))); setEditIdx(null); }}
          onRemove={async () => { await mutateDay((l) => l.filter((_, i) => i !== editIdx)); setEditIdx(null); }}
          onClose={() => setEditIdx(null)}
        />
      )}
      {adding && (
        <Sheet title="Ajouter un exercice" onClose={() => setAdding(false)}>
          <ExercisePicker onPick={async (id) => {
            await mutateDay((l) => [...l, { exerciseId: id, sets: 3, repMin: 10, repMax: 12, restSec: 90 }]);
            setAdding(false);
          }} />
        </Sheet>
      )}
      {confirmReset && (
        <Sheet title="Programme d’origine" onClose={() => setConfirmReset(false)}>
          <div className="short">
            <p>Tes modifications du programme seront remplacées par le programme de départ. Ton historique, tes charges et ton bilan sont conservés.</p>
            <button className="btn btn-primary" onClick={async () => { await resetProgram(profile.id); setConfirmReset(false); setMessage('Programme d’origine rechargé.'); }}>
              Recharger
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
