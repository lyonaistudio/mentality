import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Profile } from '../../db/types';
import { checkImport, exportToFile, importSnapshot, lastExportAt } from '../../sync/fileBackup';
import type { Snapshot } from '../../sync/snapshot';
import { pickTextFile } from '../../lib/files';
import { Sheet } from '../../components/Sheet';
import { formatBackupDate } from './backupLabel';

export function FileBackup({ profile }: { profile: Profile }) {
  const last = useLiveQuery(() => lastExportAt(profile.id), [profile.id]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState<{ snap: Snapshot; sessions: number } | null>(null);

  const pick = async () => {
    setMsg(null);
    const text = await pickTextFile();
    if (text === null) return;
    const c = checkImport(text, profile);
    if (!c.ok) { setMsg({ ok: false, text: c.error }); return; }
    setPending({ snap: c.snapshot, sessions: c.sessions });
  };

  return (
    <div className="settings-code">
      <p className="settings-code-title">Fichier de sauvegarde</p>
      <p className="muted settings-hint">
        Une copie complète dans un fichier, à garder dans Fichiers ou à t’envoyer. Mentality te le rappelle chaque mois.
        {last ? ` Dernier export : ${formatBackupDate(last)}.` : ' Aucun export pour l’instant.'}
      </p>
      <div className="settings-code-actions">
        <button className="btn btn-quiet" onClick={async () => {
          setMsg(null);
          const r = await exportToFile(profile);
          if (r === 'enregistré') setMsg({ ok: true, text: 'Fichier de sauvegarde créé.' });
        }}>Exporter</button>
        <button className="btn btn-quiet" onClick={() => void pick()}>Importer</button>
      </div>
      {msg && <p className={`settings-hint ${msg.ok ? '' : 'settings-error'}`} role="status">{msg.text}</p>}
      {pending && (
        <Sheet title="Importer la sauvegarde" onClose={() => setPending(null)}>
          <p>
            Remplacer toutes les données de {profile.name} sur ce téléphone par ce fichier du {formatBackupDate(pending.snap.exportedAt)} ({pending.sessions} séance{pending.sessions > 1 ? 's' : ''}) ?
          </p>
          <button className="btn btn-primary" onClick={async () => {
            const r = await importSnapshot(pending.snap, profile.id);
            setPending(null);
            setMsg(r.ok ? { ok: true, text: 'Sauvegarde importée.' } : { ok: false, text: r.error });
          }}>Importer</button>
          <button className="btn btn-ghost" onClick={() => setPending(null)}>Annuler</button>
        </Sheet>
      )}
    </div>
  );
}
