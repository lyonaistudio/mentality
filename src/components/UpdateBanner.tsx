import { useState } from 'react';
import { useUpdateReady } from '../lib/update';

/** Bandeau discret en haut de l'écran quand une nouvelle version de l'appli est prête. */
export function UpdateBanner({ blocked }: { blocked: boolean }) {
  const apply = useUpdateReady();
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!apply || later) return null;
  return (
    <div className="update-banner" role="status">
      <p><strong>Nouvelle version disponible.</strong>{blocked ? ' Elle s’installera après ta séance.' : ''}</p>
      <button className="btn btn-ghost update-later" onClick={() => setLater(true)}>Plus tard</button>
      {!blocked && (
        <button className="btn btn-quiet update-btn" disabled={busy} onClick={() => { setBusy(true); void apply(); }}>Mettre à jour</button>
      )}
    </div>
  );
}
