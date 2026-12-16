import { useEffect, useState } from 'react';

/**
 * Relit l'heure régulièrement pour rafraîchir l'affichage. Le décompte lui-même
 * vient toujours des horodatages : un rafraîchissement manqué ne fausse rien.
 */
export function useNow(active: boolean, intervalMs = 200): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    tick();
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [active, intervalMs]);
  return now;
}
