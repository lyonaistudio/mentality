import { Sheet } from '../../components/Sheet';
import type { Session, SetEntry } from '../../db/types';
import { exerciseInfo } from '../../data/exercises';

export function ExerciseListSheet({ session, sets, onPick, onClose }: { session: Session; sets: SetEntry[]; onPick: (i: number) => void; onClose: () => void }) {
  return (
    <Sheet title="Exercices" onClose={onClose}>
      <ol className="list">
        {session.plan.map((e, i) => {
          const n = sets.filter((s) => s.exerciseId === e.exerciseId).length;
          return (
            <li key={e.exerciseId}>
              <button className="row" onClick={() => onPick(i)} aria-current={i === session.cursor.exerciseIndex ? 'step' : undefined}>
                <span>{i + 1}. {exerciseInfo(e.exerciseId).name}</span>
                <span className={n >= e.sets ? 'list-done num' : 'muted num'}>{n}/{e.sets}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}
