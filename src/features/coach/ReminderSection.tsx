import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Profile } from '../../db/types';
import { disablePush, enablePush, isIos, pushSupport, sendTestPush, type PushState } from '../../sync/push';
import { getServer } from '../../sync/server';

const STATUS_LABEL: Record<PushState['status'], string> = {
  'activé': 'Activé', 'refusé': 'Refusé', 'erreur': 'Erreur', 'non activé': 'Pas encore activé',
};

export function ReminderSection({ profile, onOpenSettings }: { profile: Profile; onOpenSettings: () => void }) {
  const support = pushSupport();
  const data = useLiveQuery(async () => ({
    push: ((await db.meta.get('push'))?.value as PushState | undefined) ?? { status: 'non activé' as const },
    server: await getServer(),
  }), []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!data) return null;
  const { push, server } = data;

  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(null); try { await f(); } finally { setBusy(false); } };

  return (
    <section className="co-section" aria-labelledby="co-rem">
      <h2 id="co-rem" className="eyebrow">Rappel créatine de 17h</h2>
      {support === 'installer' ? (
        <div className="co-install">
          <p>Sur iPhone, les notifications ne marchent que depuis l’appli posée sur l’écran d’accueil :</p>
          <ol>
            <li>touche le bouton <strong>Partager</strong> de Safari (le carré avec une flèche vers le haut) ;</li>
            <li>choisis <strong>« Sur l’écran d’accueil »</strong>, puis <strong>Ajouter</strong> ;</li>
            <li>ouvre Mentality depuis sa nouvelle icône et reviens ici.</li>
          </ol>
          <p className="muted">D’ici là, un bandeau « Créatine prise ? » s’affiche dans l’appli à partir de 17h.</p>
        </div>
      ) : support === 'indisponible' ? (
        <p className="muted">Ce navigateur ne gère pas les notifications. {isIos() ? 'Mets ton iPhone à jour (iOS 16.4 minimum).' : ''} Le bandeau « Créatine prise ? » s’affiche dans l’appli à partir de 17h.</p>
      ) : (
        <>
          <p className={`co-status co-status-${push.status === 'activé' ? 'ok' : push.status === 'non activé' ? 'off' : 'bad'}`} role="status">
            <span className="co-status-dot" aria-hidden="true" />
            {STATUS_LABEL[push.status]}
            {push.status === 'activé' && <span className="muted"> · tous les jours à 17h</span>}
          </p>
          {push.status === 'refusé' && <p className="muted co-note">Tu as refusé les notifications. Pour les autoriser : Réglages de l’iPhone → Notifications → Mentality.</p>}
          {push.status === 'erreur' && push.error && <p className="co-note co-error">{push.error}</p>}
          {!server && (
            <>
              <p className="muted co-note">Il faut d’abord renseigner le serveur Mentality et son code d’accès.</p>
              <button className="btn btn-quiet" onClick={onOpenSettings}>Ouvrir les réglages du serveur</button>
            </>
          )}
          {server && push.status !== 'activé' && (
            <button className="btn btn-primary" disabled={busy} onClick={() => void run(async () => {
              const s = await enablePush(profile.name);
              if (s.status === 'activé') setMsg('Rappel activé. Envoie-toi une notification test pour vérifier.');
            })}>Activer le rappel de 17h</button>
          )}
          {server && push.status === 'activé' && (
            <>
              <button className="btn btn-quiet" disabled={busy} onClick={() => void run(async () => {
                const r = await sendTestPush(profile.name);
                setMsg(r.ok ? 'Notification envoyée : elle arrive dans quelques secondes.' : r.error);
              })}>Envoyer une notification test</button>
              <button className="btn btn-ghost co-link" disabled={busy} onClick={() => void run(async () => { await disablePush(); setMsg('Rappel désactivé.'); })}>Désactiver le rappel</button>
            </>
          )}
          {msg && <p className="co-note" role="status">{msg}</p>}
        </>
      )}
    </section>
  );
}
