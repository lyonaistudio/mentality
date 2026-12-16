import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { useActiveProfile } from '../../lib/profile';
import { formatHeight, formatKg } from '../../lib/dates';
import { ScreenHeader } from '../../components/ScreenHeader';
import './BilanScreen.css';

export function BilanScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const profile = useActiveProfile();
  const weighIns = useLiveQuery(
    () => db.bodyMetrics.where('profileId').equals(profile.id).filter((m) => m.weightKg !== undefined).count(),
    [profile.id],
  );
  const delta = Math.round((profile.weightKg - profile.startWeightKg) * 10) / 10;

  return (
    <div className="bilan">
      <ScreenHeader eyebrow="Bilan" onOpenSettings={onOpenSettings} />
      <h1 className="display bilan-title">{profile.name}</h1>
      <dl className="stats">
        <div><dt className="eyebrow">Poids</dt><dd className="num">{formatKg(profile.weightKg)}<small>kg</small></dd></div>
        <div><dt className="eyebrow">Depuis le départ</dt><dd className="num">{delta > 0 ? '+' : ''}{formatKg(delta)}<small>kg</small></dd></div>
        <div><dt className="eyebrow">Taille</dt><dd className="num">{formatHeight(profile.heightCm)}</dd></div>
        <div><dt className="eyebrow">Pesées</dt><dd className="num">{weighIns ?? 0}</dd></div>
      </dl>
      <p className="muted bilan-note">
        Poids de départ : {formatKg(profile.startWeightKg)} kg. Mets ton poids à jour dans les réglages : chaque modification compte comme une pesée.
      </p>
    </div>
  );
}
