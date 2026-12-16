import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { getChecklist, toggleChecklist } from '../../db/coach';
import type { ProfileId } from '../../db/types';
import type { BackupState } from '../../sync/backup';
import { getServer } from '../../sync/server';
import { isoDay, parisHour } from '../../lib/dates';
import { useNow } from '../../lib/useNow';

/** Bandeaux de l'écran Aujourd'hui : « Créatine prise ? » dès 17h, et alerte de sauvegarde. */
export function TodayBanners({ profileId, onOpenSettings }: { profileId: ProfileId; onOpenSettings: () => void }) {
  const now = useNow(true, 60_000);
  const today = isoDay(new Date(now));
  const data = useLiveQuery(async () => {
    const [check, state, server, done] = await Promise.all([
      getChecklist(profileId, today),
      db.meta.get(`backup:${profileId}`).then((m) => (m?.value as BackupState | undefined) ?? {}),
      getServer(),
      db.sessions.where('profileId').equals(profileId).filter((s) => s.status === 'terminée').count(),
    ]);
    return { check, state, server, done };
  }, [profileId, today]);
  if (!data) return null;
  const { check, state, server, done } = data;
  const creatine = parisHour(new Date(now)) >= 17 && !check.creatine;
  const failed = !!server && !!state.error && !state.offline;
  const notSetUp = !server && done > 0;
  if (!creatine && !failed && !notSetUp) return null;

  return (
    <div className="today-banners">
      {creatine && (
        <div className="today-banner" role="status">
          <p><strong>Créatine prise ?</strong> <span className="muted">3 à 5 g, tous les jours.</span></p>
          <button className="btn btn-quiet today-banner-btn" onClick={() => void toggleChecklist(profileId, 'creatine', true, today)}>C’est fait</button>
        </div>
      )}
      {failed && (
        <div className="today-banner today-banner-bad" role="alert">
          <p><strong>La sauvegarde en ligne a échoué.</strong> <span className="muted">{state.error} Tes données restent sur ce téléphone.</span></p>
          <button className="btn btn-quiet today-banner-btn" onClick={onOpenSettings}>Voir</button>
        </div>
      )}
      {notSetUp && (
        <div className="today-banner" role="status">
          <p><strong>Sauvegarde en ligne pas encore activée.</strong> <span className="muted">Renseigne le serveur pour ne rien perdre si tu changes de téléphone.</span></p>
          <button className="btn btn-quiet today-banner-btn" onClick={onOpenSettings}>Régler</button>
        </div>
      )}
    </div>
  );
}
