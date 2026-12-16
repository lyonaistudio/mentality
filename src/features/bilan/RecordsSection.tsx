import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { ProfileId } from '../../db/types';
import { EXERCISES } from '../../data/exercises';
import { epley } from '../../domain/records';
import { formatKg } from '../../lib/dates';

const fmtDate = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

/** Meilleure série (1RM estimé) de chaque exercice. */
export function RecordsSection({ profileId }: { profileId: ProfileId }) {
  const rows = useLiveQuery(async () => {
    const [sets, sessions] = await Promise.all([
      db.sets.where('profileId').equals(profileId).toArray(),
      db.sessions.where('profileId').equals(profileId).toArray(),
    ]);
    const dateOf = new Map(sessions.map((s) => [s.id, s.date]));
    const best = new Map<string, { kg: number; reps: number; e: number; date: string }>();
    for (const s of sets) {
      if (s.warmup) continue;
      const e = s.kg > 0 ? epley(s.kg, s.reps) : s.reps / 1000; // au poids du corps : les répétitions départagent
      const cur = best.get(s.exerciseId);
      if (!cur || e > cur.e) best.set(s.exerciseId, { kg: s.kg, reps: s.reps, e, date: dateOf.get(s.sessionId) ?? '' });
    }
    return [...best.entries()].filter(([id]) => EXERCISES[id]).map(([id, r]) => ({ id, ...r }))
      .sort((a, b) => EXERCISES[a.id]!.name.localeCompare(EXERCISES[b.id]!.name, 'fr'));
  }, [profileId]);

  if (!rows || rows.length === 0) return null;
  return (
    <section className="bl-section" aria-labelledby="bl-rec">
      <h2 id="bl-rec" className="eyebrow">Records</h2>
      <table className="bl-table">
        <thead><tr><th scope="col">Exercice</th><th scope="col">Meilleure série (kg)</th><th scope="col">1RM est. (kg)</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{EXERCISES[r.id]!.name}<span className="bl-table-sub">{r.date ? fmtDate(r.date) : ''}</span></td>
              <td className="num">{formatKg(r.kg)} × {r.reps}</td>
              <td className="num">{r.kg > 0 ? formatKg(Math.round(r.e * 10) / 10) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
