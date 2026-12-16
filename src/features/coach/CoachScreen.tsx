import { useLiveQuery } from 'dexie-react-hooks';
import { useActiveProfile } from '../../lib/profile';
import { getKcalAdjust } from '../../db/coach';
import { CREATINE_G, maintenanceKcal, proteinRange, SLEEP_H, START_SURPLUS_KCAL, targetKcal, WEEKLY_GAIN_KG } from '../../domain/nutrition';
import { formatKg } from '../../lib/dates';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Checklist } from './Checklist';
import { AdviceList } from './AdviceList';
import { ReminderSection } from './ReminderSection';
import './CoachScreen.css';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

export function CoachScreen({ onOpenSettings, focusCreatine = false }: { onOpenSettings: () => void; focusCreatine?: boolean }) {
  const p = useActiveProfile();
  const adjust = useLiveQuery(() => getKcalAdjust(p.id), [p.id]);
  const body = { weightKg: p.weightKg, heightCm: p.heightCm, age: p.age };
  const prot = proteinRange(p.weightKg);
  const adj = adjust?.value ?? 0;

  return (
    <div className="coach">
      <ScreenHeader eyebrow="Coach" onOpenSettings={onOpenSettings} />
      <h1 className="display coach-title">Coach</h1>

      <Checklist profile={p} focusCreatine={focusCreatine} />
      <AdviceList profileId={p.id} />

      <section className="co-section" aria-labelledby="co-nut">
        <h2 id="co-nut" className="eyebrow">Nutrition et récupération</h2>
        <p className="muted coach-lead">Calculé pour {formatKg(p.weightKg)} kg : ces repères se recalculent quand ton poids change.</p>
        <ul className="list coach-list">
          <li className="coach-item">
            <p className="coach-label">Protéines</p>
            <p className="coach-big num">{prot.min}–{prot.max}<small>g / jour</small></p>
            <p className="muted">1,6 à 2,2 g par kg, réparties sur 3 à 5 repas.</p>
          </li>
          <li className="coach-item">
            <p className="coach-label">Calories</p>
            <p className="coach-big num">{fmt(targetKcal(body, adj))}<small>kcal / jour</small></p>
            <p className="muted">
              Maintien estimé à {fmt(maintenanceKcal(body))} kcal, plus {START_SURPLUS_KCAL} pour une prise sèche
              {adj !== 0 ? `, ${adj > 0 ? 'plus' : 'moins'} ${fmt(Math.abs(adj))} ajustées par le coach` : ''}.
              Vise {formatKg(WEEKLY_GAIN_KG.min)} à {formatKg(WEEKLY_GAIN_KG.max)} kg par semaine.
            </p>
          </li>
          <li className="coach-item">
            <p className="coach-label">Créatine monohydrate</p>
            <p className="coach-big num">{CREATINE_G.min}–{CREATINE_G.max}<small>g / jour</small></p>
            <p className="muted">Tous les jours, repos compris, sans phase de charge.</p>
          </li>
          <li className="coach-item">
            <p className="coach-label">Sommeil</p>
            <p className="coach-big num">{SLEEP_H.min}–{SLEEP_H.max}<small>h / nuit</small></p>
            <p className="muted">C’est pendant le sommeil que tu récupères et que tu progresses.</p>
          </li>
        </ul>
      </section>

      <section className="co-section" aria-labelledby="co-warm">
        <h2 id="co-warm" className="eyebrow">Échauffement</h2>
        <ol className="co-steps">
          <li><strong>5 à 8 min de cardio</strong> léger : vélo, rameur ou corde.</li>
          <li><strong>Mobilité</strong> des articulations de la séance : épaules, hanches, chevilles.</li>
          <li><strong>2 à 3 séries de montée</strong> sur le premier exercice, à 50, 70 puis 85 % de la charge.</li>
        </ol>
        <p className="muted co-note">La séance te les propose avant le premier exercice.</p>
      </section>

      <ReminderSection profile={p} onOpenSettings={onOpenSettings} />

      <p className="coach-disclaimer">
        Ces repères ne remplacent pas un avis médical. Créatine et apport élevé en protéines : demande l’avis d’un médecin en cas de problème rénal.
      </p>
    </div>
  );
}
