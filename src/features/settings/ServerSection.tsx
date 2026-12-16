import { useEffect, useState } from 'react';
import { api, getServerDraft, setServer, ServerError } from '../../sync/server';

/** Adresse du Worker Mentality et code d'accès (à saisir une fois par téléphone). */
export function ServerSection() {
  const [url, setUrl] = useState('');
  const [code, setCode] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void getServerDraft().then((d) => { setUrl(d.url); setCode(d.code); setLoaded(true); }); }, []);
  if (!loaded) return null;

  const save = async () => {
    setBusy(true); setMsg(null);
    const cfg = { url: url.trim().replace(/\/+$/, ''), code: code.trim() };
    try {
      if (!/^https?:\/\/[^\s]+$/.test(cfg.url)) throw new ServerError('Adresse invalide : elle commence par https://', 0);
      if (!cfg.code) throw new ServerError('Saisis le code d’accès.', 0);
      await api(cfg, '/ping');
      await setServer(cfg);
      setMsg({ ok: true, text: 'Serveur joint, réglages enregistrés.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Erreur inconnue.' });
    } finally { setBusy(false); }
  };

  return (
    <section className="settings-section" aria-labelledby="st-srv">
      <h2 id="st-srv" className="eyebrow">Serveur Mentality</h2>
      <p className="muted settings-hint">Il envoie le rappel de 17h et garde la sauvegarde en ligne. Les deux téléphones utilisent la même adresse et le même code.</p>
      <label className="settings-input">
        <span>Adresse du serveur</span>
        <input type="url" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          placeholder="https://mentality.….workers.dev" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label className="settings-input">
        <span>Code d’accès</span>
        <input type="password" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off"
          value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <button className="btn btn-quiet" disabled={busy} onClick={() => void save()}>Vérifier et enregistrer</button>
      {msg && <p className={`settings-hint ${msg.ok ? '' : 'settings-error'}`} role="status">{msg.text}</p>}
    </section>
  );
}
