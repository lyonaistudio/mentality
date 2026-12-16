import { useActiveProfile } from '../lib/profile';
import { IconSettings } from './Icons';

/** En-tête commun : sur-titre + accès aux réglages (profil actif). */
export function ScreenHeader({ eyebrow, onOpenSettings }: { eyebrow: string; onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  return (
    <header className="screen-header">
      <p className="eyebrow">{eyebrow}</p>
      <button className="profile-chip" onClick={onOpenSettings} aria-label={`Réglages, profil ${profile.name}`}>
        <span>{profile.name}</span>
        <IconSettings size={20} />
      </button>
    </header>
  );
}
