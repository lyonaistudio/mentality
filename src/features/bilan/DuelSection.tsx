import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { buildDuelFile } from '../../db/bilan';
import type { Profile } from '../../db/types';
import { compareDuel, parseDuel, type DuelFile, type DuelRow } from '../../domain/duel';
import { pickTextFile, saveTextFile } from '../../lib/files';

const fmtPct = (v: number | null, unit: DuelRow['unit']) =>
  v === null ? '—' : unit === '%' ? `${v > 0 ? '+' : ''}${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v)} %` : String(v);
const fmtDate = (iso: string) => {
  const d = Date.parse(iso);
  return Number.isNaN(d) ? '' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(d);
};

/** « Duel » : exporter mon bilan, importer celui de mon pote, comparer en pourcentage. */
export function DuelSection({ profile }: { profile: Profile }) {
  const key = `duel:${profile.id}`;
  const [message, setMessage] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const [mine, stored] = await Promise.all([buildDuelFile(profile), db.meta.get(key)]);
    return { mine, theirs: (stored?.value as DuelFile | undefined) ?? null };
  }, [profile.id, profile.weightKg]);
  if (!data) return null;
  const rows = data.theirs ? compareDuel(data.mine, data.theirs) : [];

  const doExport = async () => {
    setMessage(null);
    const r = await saveTextFile(`mentality-bilan-${profile.name.toLowerCase()}.json`, JSON.stringify(data.mine));
    if (r !== 'annulé') setMessage('Envoie ce fichier à ton pote (Messages, AirDrop…) : il l’importe dans son Mentality.');
  };
  const doImport = async () => {
    setMessage(null);
    const text = await pickTextFile();
    if (text === null) return;
    const res = parseDuel(text);
    if (!res.ok) { setMessage(res.error); return; }
    if (res.file.profileId === profile.id) { setMessage('C’est ton propre bilan : importe celui de ton pote.'); return; }
    await db.meta.put({ key, value: res.file });
    setMessage(`Bilan de ${res.file.name} importé.`);
  };

  return (
    <section className="bl-section" aria-labelledby="bl-duel">
      <h2 id="bl-duel" className="eyebrow">Duel</h2>
      <p className="muted bl-note">Vos téléphones ne sont pas reliés : chacun exporte son bilan et importe celui de l’autre. Les progressions sont comparées en pourcentage, chacun par rapport à sa propre première séance.</p>
      <div className="bl-duel-actions">
        <button className="btn btn-quiet" onClick={() => void doExport()}>Exporter mon bilan</button>
        <button className="btn btn-quiet" onClick={() => void doImport()}>Importer le bilan de mon pote</button>
      </div>
      {message && <p className="bl-note" role="status">{message}</p>}

      {data.theirs && (
        <>
          <table className="bl-table bl-duel">
            <caption className="muted">Bilan de {data.theirs.name}{data.theirs.exportedAt ? ` du ${fmtDate(data.theirs.exportedAt)}` : ''}</caption>
            <thead><tr><th scope="col"></th><th scope="col">{profile.name}</th><th scope="col">{data.theirs.name}</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const lead = r.mine !== null && r.theirs !== null && r.mine !== r.theirs ? (r.mine > r.theirs ? 'mine' : 'theirs') : null;
                return (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    <td className={`num${lead === 'mine' ? ' lead' : ''}`}>{fmtPct(r.mine, r.unit)}</td>
                    <td className={`num${lead === 'theirs' ? ' lead' : ''}`}>{fmtPct(r.theirs, r.unit)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted bl-note">En gras : celui qui mène sur la ligne. Exercices : 1RM estimé des 2 dernières séances comparé à la première.</p>
          <button className="btn btn-ghost bl-duel-remove" onClick={() => void db.meta.delete(key)}>Retirer le bilan de {data.theirs.name}</button>
        </>
      )}
    </section>
  );
}
