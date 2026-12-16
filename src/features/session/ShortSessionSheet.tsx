import { Sheet } from '../../components/Sheet';

/** « Pas en forme ? » : séance courte, ou repos en cas de maladie / douleur vive. */
export function ShortSessionSheet({ minutes, inProgress, onConfirm, onClose }: { minutes: number; inProgress: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet title="Pas en forme ?" onClose={onClose}>
      <div className="short">
        <p>
          Séance courte d’environ <strong className="num">{minutes} min</strong> : 4 exercices, une série de moins chacun,
          2 à 3 répétitions en réserve et aucune hausse de charge. L’échauffement reste le même.
        </p>
        <p className="muted">Elle compte pour ta régularité et le coach ne la lira pas comme une baisse de forme.</p>
        <button className="btn btn-primary" onClick={onConfirm}>
          {inProgress ? 'Passer en séance courte' : 'Lancer la séance courte'}
        </button>
        <div className="short-warning">
          <p className="short-warning-title">Malade ou douleur vive ?</p>
          <p>Ne t’entraîne pas aujourd’hui : le repos te fera plus progresser qu’une séance forcée. Si la douleur dure, consulte un médecin.</p>
        </div>
      </div>
    </Sheet>
  );
}
