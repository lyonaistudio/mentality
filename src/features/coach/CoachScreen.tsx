import { useActiveProfile } from '../../lib/profile';
import { CREATINE_G, maintenanceKcal, proteinRange, SLEEP_H, START_SURPLUS_KCAL, targetKcal, WEEKLY_GAIN_KG } from '../../domain/nutrition';
import { formatKg } from '../../lib/dates';
import { ScreenHeader } from '../../components/ScreenHeader';
import './CoachScreen.css';

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

export function CoachScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const p = useActiveProfile();
  const body = { weightKg: p.weightKg, heightCm: p.heightCm, age: p.age };
  const prot = proteinRange(p.weightKg);

  return (
    <div className="coach">
      <ScreenHeader eyebrow="Coach" onOpenSettings={onOpenSettings} />
      <h1 className="display coach-title">Nutrition et récupération</h1>
      <p className="muted coach-lead">Calculé pour {formatKg(p.weightKg)} kg. Les repères se mettent à jour quand ton poids change.</p>

      <ul className="list coach-list">
        <li className="coach-item">
          <p className="eyebrow">Protéines</p>
          <p className="coach-big num">{prot.min}–{prot.max}<small>g / jour</small></p>
          <p className="muted">1,6 à 2,2 g par kg, réparties sur 3 à 5 repas.</p>
        </li>
        <li className="coach-item">
          <p className="eyebrow">Calories</p>
          <p className="coach-big num">{fmt(targetKcal(body))}<small>kcal / jour</small></p>
          <p className="muted">
            Maintien estimé à {fmt(maintenanceKcal(body))} kcal, plus {START_SURPLUS_KCAL} pour une prise sèche.
            Vise {formatKg(WEEKLY_GAIN_KG.min)} à {formatKg(WEEKLY_GAIN_KG.max)} kg par semaine, puis ajuste selon la balance.
          </p>
        </li>
        <li className="coach-item">
          <p className="eyebrow">Créatine monohydrate</p>
          <p className="coach-big num">{CREATINE_G.min}–{CREATINE_G.max}<small>g / jour</small></p>
          <p className="muted">Tous les jours, repos compris, sans phase de charge.</p>
        </li>
        <li className="coach-item">
          <p className="eyebrow">Sommeil</p>
          <p className="coach-big num">{SLEEP_H.min}–{SLEEP_H.max}<small>h / nuit</small></p>
          <p className="muted">C’est là que tu récupères et que tu progresses.</p>
        </li>
      </ul>
      <p className="coach-disclaimer">
        Ces repères ne remplacent pas un avis médical, en particulier en cas de problème rénal.
      </p>
    </div>
  );
}
