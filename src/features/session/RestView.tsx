import { useEffect, useRef, useState } from 'react';
import { Plate } from '../../components/Plate';
import { formatClock, isDone, remainingSec, ringProgress, type RestTimer } from '../../domain/timer';
import { playClack, playTick } from '../../lib/audio';
import { RirPicker } from './RirPicker';
import type { ExerciseFeedback } from '../../db/types';
import './RestView.css';

interface RestViewProps {
  timer: RestTimer;
  now: number;
  /** Couleur du jour de la séance. */
  color: string;
  /** Couleur lisible sur la peinture du jour. */
  onColor: string;
  nextLabel: string;
  pendingRirName?: string;
  onRir: (rir: ExerciseFeedback['rir']) => void;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
  /** Appelé quand le repos est fini et qu'il n'y a plus rien à demander. */
  onDone: () => void;
}

export function RestView({ timer, now, color, onColor, nextLabel, pendingRirName, onRir, onAdjust, onSkip, onDone }: RestViewProps) {
  const sec = remainingSec(timer, now);
  const done = isDone(timer, now);
  const [slam, setSlam] = useState(false);
  const prevSec = useRef(sec);

  // Sons et « claquement » : seulement si l'on voit le passage à zéro en direct
  // (au retour dans l'app longtemps après, on ne fait pas de bruit).
  useEffect(() => {
    const prev = prevSec.current;
    prevSec.current = sec;
    if (sec < prev && sec > 0 && sec <= 3) playTick();
    if (prev > 0 && sec === 0 && now - timer.endsAt < 1500) {
      playClack();
      setSlam(true);
    }
  }, [sec, now, timer.endsAt]);

  useEffect(() => {
    if (!done || pendingRirName) return;
    const id = window.setTimeout(onDone, slam ? 900 : 350);
    return () => window.clearTimeout(id);
  }, [done, pendingRirName, slam, onDone]);

  return (
    <div className="rest" role="dialog" aria-modal="true" aria-label="Repos">
      {slam && <div className="rest-flash" onAnimationEnd={() => undefined} />}
      <p className="eyebrow rest-eyebrow">{done ? 'Repos terminé' : 'Repos'}</p>

      <div className="rest-plate-wrap">
        <Plate
          size="min(84vw, 46dvh, 360px)"
          color={color}
          ringColor={onColor}
          progress={ringProgress(timer, now)}
          hub={false}
          className={slam ? 'rest-plate slam' : 'rest-plate'}
          label={done ? 'Repos terminé' : `Repos : ${formatClock(sec)} restantes`}
        >
          <span className="rest-digits num" aria-live="off" style={{ color: onColor }}>{done ? 'GO' : formatClock(sec)}</span>
        </Plate>
      </div>

      <p className="rest-next">{nextLabel}</p>

      {pendingRirName ? (
        <RirPicker name={pendingRirName} onPick={onRir} />
      ) : null}

      <div className="rest-controls">
        <button className="rest-btn num" onClick={() => onAdjust(-15)} disabled={done} aria-label="Moins 15 secondes">−15 s</button>
        <button className="rest-btn rest-skip" onClick={onSkip} disabled={done}>Passer</button>
        <button className="rest-btn num" onClick={() => onAdjust(15)} aria-label="Plus 15 secondes">+15 s</button>
      </div>
    </div>
  );
}
