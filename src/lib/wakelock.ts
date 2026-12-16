// Garde l'écran allumé pendant la séance (Screen Wake Lock), avec repli propre :
// si l'API manque ou refuse, l'app continue et l'indique dans le menu de séance.
import { useEffect, useState } from 'react';

export type WakeLockStatus = 'actif' | 'indisponible' | 'refusé';

export function useWakeLock(enabled: boolean): WakeLockStatus {
  const [status, setStatus] = useState<WakeLockStatus>(() => ('wakeLock' in navigator ? 'refusé' : 'indisponible'));

  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.visibilityState !== 'visible' || cancelled) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
        setStatus('actif');
        sentinel.addEventListener('release', () => { if (!cancelled) setStatus('refusé'); });
      } catch {
        setStatus('refusé');
      }
    };
    // iOS relâche le verrou quand l'app passe en arrière-plan : on le redemande au retour.
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire(); };

    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, [enabled]);

  return status;
}
