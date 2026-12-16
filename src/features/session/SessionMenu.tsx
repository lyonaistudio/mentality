import { Sheet } from '../../components/Sheet';
import type { WakeLockStatus } from '../../lib/wakelock';

interface Props {
  canShorten: boolean;
  hasSets: boolean;
  wakeLock: WakeLockStatus;
  onPause: () => void;
  onShorten: () => void;
  onFinish: () => void;
  onCancel: () => void;
  onClose: () => void;
}

export function SessionMenu({ canShorten, hasSets, wakeLock, onPause, onShorten, onFinish, onCancel, onClose }: Props) {
  return (
    <Sheet title="Séance" onClose={onClose}>
      <ul className="list">
        <li><button className="row" onClick={onPause}>Mettre en pause<span className="muted">reprends quand tu veux</span></button></li>
        {canShorten && <li><button className="row" onClick={onShorten}>Pas en forme ? Séance courte</button></li>}
        {hasSets
          ? <li><button className="row" onClick={onFinish}>Terminer la séance maintenant</button></li>
          : <li><button className="row menu-danger" onClick={onCancel}>Annuler la séance</button></li>}
      </ul>
      <p className="muted menu-wake">
        {wakeLock === 'actif'
          ? 'L’écran reste allumé pendant la séance.'
          : 'Ton iPhone ne permet pas de garder l’écran allumé ici : le chrono reste juste même si l’écran se verrouille.'}
      </p>
    </Sheet>
  );
}
