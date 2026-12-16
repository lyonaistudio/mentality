import { useCallback, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Session } from '../../db/types';
import { backupNow } from '../../sync/backup';
import { cancelSession, finishSession, replacePlan, setFeedback, updateCursor } from '../../db/session';
import { DAY_COLORS, DAY_ON_COLORS } from '../../data/program';
import { exerciseInfo } from '../../data/exercises';
import { adjustRest, skipRest, type RestTimer } from '../../domain/timer';
import { shortenInProgress } from '../../domain/sessionPlan';
import { estimateMinutes } from '../../domain/duration';
import { formatKg } from '../../lib/dates';
import { useNow } from '../../lib/useNow';
import { useWakeLock } from '../../lib/wakelock';
import { IconClose } from '../../components/Icons';
import { ExerciseView } from './ExerciseView';
import { WarmupView } from './WarmupView';
import { RestView } from './RestView';
import { SessionMenu } from './SessionMenu';
import { ShortSessionSheet } from './ShortSessionSheet';
import { ExerciseListSheet } from './ExerciseListSheet';
import './session.css';

interface Props {
  session: Session;
  onPause: () => void;
  onFinished: (sessionId: string) => void;
}

/** Mode séance : un exercice à la fois. Tout l'état vit dans IndexedDB → reprise exacte. */
export function SessionScreen({ session, onPause, onFinished }: Props) {
  const sets = useLiveQuery(() => db.sets.where('sessionId').equals(session.id).toArray(), [session.id]) ?? [];
  const wake = useWakeLock(true);
  const [menu, setMenu] = useState(false);
  const [shortOpen, setShortOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const c = session.cursor;
  const timer: RestTimer | null = c.restEndsAt ? { endsAt: c.restEndsAt, totalSec: c.restTotalSec ?? 60 } : null;
  const now = useNow(timer !== null);

  const go = (i: number) => {
    if (i < 0 || i >= session.plan.length) return;
    void updateCursor(session.id, { exerciseIndex: i }, ['draft']);
  };

  const finish = async () => {
    await finishSession(session.id);
    // Fin de séance : la sauvegarde en ligne part tout de suite (sans attendre le regroupement).
    void backupNow(session.profileId, { force: true });
    onFinished(session.id);
  };

  const shorten = async () => {
    const started = [...new Set(sets.map((s) => s.exerciseId))];
    const plan = shortenInProgress(session.day, session.plan, started);
    const current = session.plan[c.exerciseIndex]?.exerciseId;
    let idx = plan.findIndex((e) => e.exerciseId === current);
    if (idx < 0) idx = plan.findIndex((e) => sets.filter((s) => s.exerciseId === e.exerciseId).length < e.sets);
    await replacePlan(session.id, plan, 'courte');
    await updateCursor(session.id, { exerciseIndex: Math.max(0, idx) }, ['draft']);
    setShortOpen(false);
  };

  const clearRest = useCallback(() => void updateCursor(session.id, {}, ['restEndsAt', 'restTotalSec']), [session.id]);

  // Libellé « Ensuite : … » de l'écran de repos
  const item = session.plan[c.exerciseIndex];
  const doneHere = item ? sets.filter((s) => s.exerciseId === item.exerciseId) : [];
  let nextLabel = '';
  if (item) {
    if (doneHere.length < item.sets) {
      const lastSet = doneHere.sort((a, b) => a.setIndex - b.setIndex)[doneHere.length - 1];
      nextLabel = `Ensuite : série ${doneHere.length + 1} sur ${item.sets}${lastSet ? ` · ${formatKg(lastSet.kg)} kg` : ''}`;
    } else {
      const next = session.plan[c.exerciseIndex + 1];
      nextLabel = next ? `Ensuite : ${exerciseInfo(next.exerciseId).name}` : 'Dernier exercice terminé';
    }
  }

  const pendingName = c.pendingRir ? exerciseInfo(c.pendingRir).name : undefined;
  const remainingPlan = session.plan.slice(c.exerciseIndex);

  return (
    <div className="session" data-day={session.day}>
      <header className="session-bar">
        <button className="icon-btn" onClick={onPause} aria-label="Mettre la séance en pause"><IconClose /></button>
        <p className="session-kind">
          {session.kind === 'courte' ? 'Séance courte' : session.kind === 'allégée' ? 'Semaine allégée' : session.catchUp ? 'Rattrapage' : 'Séance'}
        </p>
        <button className="btn btn-ghost session-menu-btn" onClick={() => setMenu(true)}>Options</button>
      </header>

      {c.phase === 'warmup'
        ? <WarmupView session={session} />
        : <ExerciseView session={session} sessionSets={sets} restRunning={timer !== null} onGo={go} onOpenList={() => setListOpen(true)} onFinish={() => void finish()} />}

      {timer && (
        <RestView
          timer={timer}
          now={now}
          color={DAY_COLORS[session.day]}
          onColor={DAY_ON_COLORS[session.day]}
          nextLabel={nextLabel}
          {...(pendingName ? { pendingRirName: pendingName } : {})}
          onRir={(v) => { if (c.pendingRir) void setFeedback(session, c.pendingRir, v); }}
          onAdjust={(d) => { const t = adjustRest(timer, d, Date.now()); void updateCursor(session.id, { restEndsAt: t.endsAt, restTotalSec: t.totalSec }); }}
          onSkip={() => { const t = skipRest(timer, Date.now()); void updateCursor(session.id, { restEndsAt: t.endsAt }); }}
          onDone={clearRest}
        />
      )}

      {menu && (
        <SessionMenu
          canShorten={session.kind !== 'courte'}
          hasSets={sets.length > 0}
          wakeLock={wake}
          onPause={() => { setMenu(false); onPause(); }}
          onShorten={() => { setMenu(false); setShortOpen(true); }}
          onFinish={() => { setMenu(false); void finish(); }}
          onCancel={async () => { setMenu(false); if (await cancelSession(session.id)) onPause(); }}
          onClose={() => setMenu(false)}
        />
      )}
      {shortOpen && (
        <ShortSessionSheet
          inProgress
          minutes={estimateMinutes(shortenInProgress(session.day, remainingPlan, []))}
          onConfirm={() => void shorten()}
          onClose={() => setShortOpen(false)}
        />
      )}
      {listOpen && <ExerciseListSheet session={session} sets={sets} onPick={(i) => { setListOpen(false); go(i); }} onClose={() => setListOpen(false)} />}
    </div>
  );
}
