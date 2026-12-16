import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { updateProfile } from '../../db/repo';
import { useActiveProfile, useProfile } from '../../lib/profile';
import { Plate } from '../../components/Plate';
import { Stepper } from '../../components/Stepper';
import { IconBack } from '../../components/Icons';
import { ServerSection } from './ServerSection';
import { BackupSection } from './BackupSection';
import './SettingsScreen.css';

export function SettingsScreen({ onClose }: { onClose: () => void }) {
  const profile = useActiveProfile();
  const { choose } = useProfile();
  const all = useLiveQuery(() => db.profiles.toArray(), []);
  const ordered = [...(all ?? [])].sort((a, b) => (a.id === 'zonzal' ? -1 : b.id === 'zonzal' ? 1 : 0));

  return (
    <div className="settings" role="dialog" aria-modal="true" aria-label="Réglages">
      <header className="settings-head">
        <button className="icon-btn" onClick={onClose} aria-label="Retour"><IconBack /></button>
        <h1 className="display settings-title">Réglages</h1>
      </header>

      <section className="settings-section">
        <h2 className="eyebrow">Qui s’entraîne ?</h2>
        <div className="settings-profiles">
          {ordered.map((p) => (
            <button
              key={p.id}
              className="settings-profile"
              aria-pressed={p.id === profile.id}
              onClick={() => void choose(p.id)}
            >
              <Plate size={92} top={p.name} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h2 className="eyebrow">Mesures de {profile.name}</h2>
        <div className="settings-field">
          <p>Poids actuel</p>
          <Stepper size="m" label="Poids" value={profile.weightKg} step={0.1} min={30} max={200} decimals={1} unit="kg"
            onChange={(v) => void updateProfile(profile.id, { weightKg: v })} />
        </div>
        <div className="settings-field">
          <p>Taille</p>
          <Stepper size="m" label="Taille" value={profile.heightCm} step={1} min={120} max={230} decimals={0} unit="cm"
            onChange={(v) => void updateProfile(profile.id, { heightCm: v })} />
        </div>
        <div className="settings-field">
          <p>Âge</p>
          <Stepper size="m" label="Âge" value={profile.age} step={1} min={14} max={99} decimals={0} unit="ans"
            onChange={(v) => void updateProfile(profile.id, { age: v })} />
        </div>
        <p className="muted settings-hint">Le poids sert aux repères de protéines et de calories. Chaque changement est enregistré comme une pesée du jour.</p>
      </section>

      <BackupSection profile={profile} />
      <ServerSection />
      <p className="muted settings-version-info">
        Mentality · version du {new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(__BUILD_TIME__))}
      </p>
    </div>
  );
}
