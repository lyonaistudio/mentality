import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import type { Profile } from '../../db/types';
import { backupNow, getRecoveryCode, listRemote, normalizeCode, restoreRemote, type BackupState, type RemoteVersion } from '../../sync/backup';
import { getServer } from '../../sync/server';
import { Sheet } from '../../components/Sheet';
import { formatBackupDate } from './backupLabel';
import { FileBackup } from './FileBackup';

export function BackupSection({ profile }: { profile: Profile }) {
  const data = useLiveQuery(async () => ({
    state: ((await db.meta.get(`backup:${profile.id}`))?.value as BackupState | undefined) ?? {},
    code: ((await db.meta.get(`recovery:${profile.id}`))?.value as string | undefined) ?? null,
    server: await getServer(),
  }), [profile.id]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [restore, setRestore] = useState(false);
  // Création du code hors de la lecture en direct (qui n'a pas le droit d'écrire).
  useEffect(() => { void getRecoveryCode(profile.id); }, [profile.id]);
  if (!data || !data.code) return null;
  const { state, server } = data;
  const code = data.code;

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setMsg('Code copié. Colle-le dans tes notes.'); } catch { setShowCode(true); }
  };

  return (
    <section className="settings-section" aria-labelledby="st-bk">
      <h2 id="st-bk" className="eyebrow">Sauvegarde de {profile.name}</h2>
      <p className="settings-hint">
        Sur ce téléphone, chaque série est enregistrée tout de suite.
        {server ? ' Une copie part aussi en ligne après chaque séance et chaque changement important.' : ' La sauvegarde en ligne démarre dès que le serveur est renseigné ci-dessus.'}
      </p>
      {server && (
        <p className={`settings-backup ${state.error && !state.offline ? 'settings-error' : ''}`} role="status">
          {state.lastOkAt ? `Dernière sauvegarde : ${formatBackupDate(state.lastOkAt)}` : 'Aucune sauvegarde en ligne pour l’instant.'}
          {state.error && (state.offline ? ' · Hors ligne : elle repartira au retour du réseau.' : ` · Échec : ${state.error}`)}
        </p>
      )}
      {server && (
        <button className="btn btn-quiet" disabled={busy} onClick={async () => {
          setBusy(true); setMsg(null);
          const r = await backupNow(profile.id, { force: true });
          setMsg(r === 'envoyée' ? 'Sauvegarde envoyée.' : r === 'rien à envoyer' ? 'Rien à sauvegarder pour l’instant : fais ta première séance.' : r === 'échec' ? 'La sauvegarde a échoué (détail ci-dessus).' : 'Sauvegarde déjà en cours.');
          setBusy(false);
        }}>Sauvegarder maintenant</button>
      )}
      {msg && <p className="settings-hint" role="status">{msg}</p>}

      <div className="settings-code">
        <p className="settings-code-title">Code de récupération</p>
        <p className="muted settings-hint">Il permet de retrouver tes données sur un nouveau téléphone. Garde-le dans tes notes : sans lui, la sauvegarde en ligne est perdue.</p>
        {showCode ? <p className="settings-code-value num" aria-label="Code de récupération">{code}</p> : null}
        <div className="settings-code-actions">
          <button className="btn btn-quiet" onClick={() => setShowCode((v) => !v)}>{showCode ? 'Masquer' : 'Afficher'}</button>
          <button className="btn btn-quiet" onClick={() => void copy()}>Copier</button>
        </div>
      </div>

      <button className="btn btn-ghost settings-link" onClick={() => setRestore(true)}>Restaurer une sauvegarde en ligne</button>
      <FileBackup profile={profile} />
      {restore && <RestoreSheet profile={profile} currentCode={code} onClose={() => setRestore(false)} onDone={(t) => { setMsg(t); setRestore(false); }} />}
    </section>
  );
}

function RestoreSheet({ profile, currentCode, onClose, onDone }: { profile: Profile; currentCode: string; onClose: () => void; onDone: (msg: string) => void }) {
  const [code, setCode] = useState(currentCode);
  const [versions, setVersions] = useState<RemoteVersion[] | null>(null);
  const [pick, setPick] = useState<RemoteVersion | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true); setErr(null); setVersions(null);
    try {
      const v = await listRemote(code);
      setVersions(v);
      if (v.length === 0) setErr('Aucune sauvegarde pour ce code.');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Erreur inconnue.'); }
    setBusy(false);
  };
  const go = async (v: RemoteVersion) => {
    setBusy(true); setErr(null);
    try {
      const r = await restoreRemote(profile.id, code, v.slot);
      if (r.ok) onDone(`Sauvegarde du ${formatBackupDate(v.at)} restaurée.`);
      else setErr(r.error);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Erreur inconnue.'); }
    setBusy(false);
  };

  return (
    <Sheet title="Restaurer une sauvegarde" onClose={onClose}>
      {!pick ? (
        <>
          <label className="settings-input">
            <span>Code de récupération de {profile.name}</span>
            <input autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" value={code}
              onChange={(e) => setCode(e.target.value)} onBlur={() => setCode(normalizeCode(code))} />
          </label>
          <button className="btn btn-quiet" disabled={busy || normalizeCode(code).length < 24} onClick={() => void search()}>Voir les sauvegardes</button>
          {versions && versions.length > 0 && (
            <ul className="list settings-versions">
              {versions.map((v) => (
                <li key={v.slot}>
                  <button className="row settings-version" onClick={() => setPick(v)}>
                    <span>{formatBackupDate(v.at)}</span>
                    <span className="muted num">{v.sessions} séance{v.sessions > 1 ? 's' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p>Remplacer toutes les données de {profile.name} sur ce téléphone par la sauvegarde du {formatBackupDate(pick.at)} ({pick.sessions} séance{pick.sessions > 1 ? 's' : ''}) ?</p>
          <button className="btn btn-primary" disabled={busy} onClick={() => void go(pick)}>Restaurer</button>
          <button className="btn btn-ghost" onClick={() => setPick(null)}>Retour</button>
        </>
      )}
      {err && <p className="settings-error" role="alert">{err}</p>}
    </Sheet>
  );
}
