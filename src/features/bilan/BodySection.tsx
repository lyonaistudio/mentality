import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { saveMonthlyWaist, saveWeeklyWeight } from '../../db/bilan';
import type { Profile } from '../../db/types';
import { mondayOf } from '../../domain/cycle';
import { bodyReading, smoothed } from '../../domain/stats';
import { LineChart } from '../../components/charts/LineChart';
import { Stepper } from '../../components/Stepper';
import { formatKg, isoDay } from '../../lib/dates';

const t = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
const fmtDate = (ms: number) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(ms);

/** Poids (saisie hebdomadaire, moyenne lissée) et tour de taille (mensuel). */
export function BodySection({ profile }: { profile: Profile }) {
  const today = isoDay();
  const metrics = useLiveQuery(
    () => db.bodyMetrics.where('profileId').equals(profile.id).toArray().then((l) => l.sort((a, b) => a.date.localeCompare(b.date))),
    [profile.id],
  );
  const [kg, setKg] = useState<number | null>(null);
  const [cm, setCm] = useState<number | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [waistOpen, setWaistOpen] = useState(false);
  if (!metrics) return null;

  const weights = metrics.filter((m) => m.weightKg !== undefined).map((m) => ({ date: m.date, kg: m.weightKg! }));
  const waists = metrics.filter((m) => m.waistCm !== undefined).map((m) => ({ date: m.date, cm: m.waistCm! }));
  const sm = smoothed(weights.map((w) => w.kg));
  const weighedThisWeek = weights.find((w) => mondayOf(w.date) === mondayOf(today));
  const waistThisMonth = waists.find((w) => w.date.startsWith(today.slice(0, 7)));
  const lastWaist = waists[waists.length - 1];
  const reading = bodyReading(weights, waists);
  // Valeur proposée : la dernière pesée, sinon le poids du profil.
  const kgValue = kg ?? weights[weights.length - 1]?.kg ?? profile.weightKg;

  return (
    <section className="bl-section" aria-labelledby="bl-body">
      <h2 id="bl-body" className="eyebrow">Poids de corps</h2>
      <p className={`bl-reading bl-reading-${reading.tone}`}>{reading.message}</p>

      {weights.length > 0 && (
        <LineChart
          label="Poids de corps : pesées et moyenne lissée"
          series={[
            { id: 'moyenne', label: 'Moyenne lissée', mark: 'line', color: '#EEF1F4', points: weights.map((w, i) => ({ t: t(w.date), y: sm[i]! })) },
            { id: 'pesees', label: 'Pesées', mark: 'dots', color: '#8A93A6', points: weights.map((w) => ({ t: t(w.date), y: w.kg })) },
          ]}
          yFormat={(v) => formatKg(v)}
          xFormat={fmtDate}
        />
      )}

      <div className="bl-entry">
        <p className="bl-entry-title">Pesée de la semaine</p>
        <p className="muted bl-entry-hint">
          {weighedThisWeek ? `Déjà faite : ${formatKg(weighedThisWeek.kg)} kg. Une nouvelle pesée la remplace.` : 'Une fois par semaine, le matin à jeun, après être passé aux toilettes.'}
        </p>
        <Stepper size="m" label="Poids" value={kgValue} step={0.1} min={30} max={200} decimals={1} unit="kg" onChange={setKg} />
        <button className="btn btn-quiet"
          onClick={async () => { await saveWeeklyWeight(profile.id, kgValue, today); setKg(null); setSaved('Pesée enregistrée.'); }}>
          Enregistrer la pesée
        </button>
      </div>

      {waists.length === 0 && !waistOpen ? (
        <button className="btn btn-ghost bl-waist-open" onClick={() => setWaistOpen(true)}>Ajouter mon tour de taille (facultatif)</button>
      ) : (
        <div className="bl-entry">
          <p className="bl-entry-title">Tour de taille du mois <span className="muted">(facultatif)</span></p>
          <p className="muted bl-entry-hint">
            {waistThisMonth ? `Déjà mesuré ce mois-ci : ${formatKg(waistThisMonth.cm)} cm.` : 'Au niveau du nombril, ventre relâché. Une mesure par mois aide à vérifier que tu prends du muscle, pas du gras.'}
            {lastWaist && !waistThisMonth ? ` Dernière mesure : ${formatKg(lastWaist.cm)} cm.` : ''}
          </p>
          <Stepper size="m" label="Tour de taille" value={cm ?? lastWaist?.cm ?? null} step={0.5} min={40} max={200} decimals={1} unit="cm" onChange={setCm} />
          <button className="btn btn-quiet" disabled={(cm ?? lastWaist?.cm) == null}
            onClick={async () => { const v = cm ?? lastWaist?.cm; if (v != null) { await saveMonthlyWaist(profile.id, v, today); setSaved('Tour de taille enregistré.'); } }}>
            Enregistrer le tour de taille
          </button>
        </div>
      )}
      {waists.length > 0 && (
        <table className="bl-table">
          <thead><tr><th scope="col">Mois</th><th scope="col">Tour de taille</th></tr></thead>
          <tbody>
            {[...waists].reverse().map((w) => (
              <tr key={w.date}><td>{new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(t(w.date))}</td><td className="num">{formatKg(w.cm)} cm</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {saved && <p className="muted bl-note" role="status">{saved}</p>}
    </section>
  );
}
