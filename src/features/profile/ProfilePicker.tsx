import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useProfile } from '../../lib/profile';
import { Plate } from '../../components/Plate';
import { formatKg } from '../../lib/dates';
import './ProfilePicker.css';

/** Premier lancement : deux grands disques gravés. Le choix est mémorisé. */
export function ProfilePicker() {
  const { choose } = useProfile();
  const profiles = useLiveQuery(() => db.profiles.toArray(), []);
  if (!profiles) return <div className="boot" aria-busy="true" />;

  const ordered = [...profiles].sort((a, b) => (a.id === 'zonzal' ? -1 : b.id === 'zonzal' ? 1 : 0));

  return (
    <main className="picker">
      <header className="picker-head enter">
        <p className="eyebrow">Mentality</p>
        <h1 className="display picker-title">Qui s’entraîne&nbsp;?</h1>
      </header>
      <div className="picker-plates">
        {ordered.map((p, i) => (
          <button
            key={p.id}
            className="picker-plate enter"
            style={{ animationDelay: `${80 + i * 70}ms` }}
            onClick={() => void choose(p.id)}
            aria-label={`C’est ${p.name}`}
          >
            <Plate size="min(64vw, calc((100dvh - 330px) / 2), 280px)" top={p.name} bottom={`${formatKg(p.heightCm / 100)} m · ${formatKg(p.weightKg)} kg`} />
          </button>
        ))}
      </div>
      <p className="picker-foot muted">Tu pourras changer de profil dans les réglages.</p>
    </main>
  );
}
