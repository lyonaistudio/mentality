import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { ProfileId } from '../../db/types';
import { EXERCISES, type MuscleGroup } from '../../data/exercises';
import { addDays, mondayOf } from '../../domain/cycle';
import { muscleSets } from '../../domain/stats';
import { MuscleBars } from '../../components/charts/MuscleBars';
import { isoDay } from '../../lib/dates';

const GROUPS: MuscleGroup[] = ['Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Quadriceps', 'Ischios', 'Fessiers', 'Mollets', 'Abdos'];

export function MuscleSection({ profileId }: { profileId: ProfileId }) {
  const [week, setWeek] = useState<0 | -1>(0);
  const monday = addDays(mondayOf(isoDay()), week * 7);
  const map = useLiveQuery(async () => {
    const [sets, sessions] = await Promise.all([
      db.sets.where('profileId').equals(profileId).toArray(),
      db.sessions.where('profileId').equals(profileId).toArray(),
    ]);
    const dateOf = new Map(sessions.map((s) => [s.id, s.date]));
    return muscleSets(sets.map((s) => ({ ...s, date: dateOf.get(s.sessionId) ?? '' })), monday, (id) => EXERCISES[id]);
  }, [profileId, monday]);
  if (!map) return null;
  const data = GROUPS.map((g) => ({ group: g, sets: map.get(g) ?? 0 }));

  return (
    <section className="bl-section" aria-labelledby="bl-mus">
      <h2 id="bl-mus" className="eyebrow">Séries par muscle</h2>
      <div className="seg" role="tablist" aria-label="Semaine">
        <button role="tab" aria-selected={week === 0} onClick={() => setWeek(0)}>Cette semaine</button>
        <button role="tab" aria-selected={week === -1} onClick={() => setWeek(-1)}>Semaine dernière</button>
      </div>
      <MuscleBars data={data} />
      <p className="muted bl-note">Séries de travail ; un muscle aidant (ex. triceps au développé) compte pour une demi-série. Autour de 10 séries par semaine et par muscle, c’est un bon repère pour progresser.</p>
    </section>
  );
}
