import { useId, type ReactNode } from 'react';

interface PlateProps {
  /** Diamètre : px ou valeur CSS (ex. « min(60vw, 30dvh) »). */
  size: number | string;
  /** Couleur de la peinture (couleur du jour) ; par défaut, fonte brute. */
  color?: string;
  /** Texte gravé sur l'arc du haut. */
  top?: string;
  /** Texte gravé sur l'arc du bas. */
  bottom?: string;
  /** 0 → 1 : part de l'anneau encore pleine (chronomètre). Absent = anneau plein, sans piste. */
  progress?: number;
  /** Couleur de l'anneau du chrono (contraste avec la peinture). */
  ringColor?: string;
  /** Contenu centré par-dessus le moyeu (gros chiffres du chrono). */
  children?: ReactNode;
  /** Le moyeu central (masqué quand on affiche des chiffres). */
  hub?: boolean;
  className?: string;
  label?: string;
}

/**
 * Disque olympique vu de face, entièrement dessiné en SVG.
 * Viewbox 200×200 : jante (r 100→88), face peinte, anneau en relief (r 62),
 * moyeu acier (r 26) et trou de barre (r 13).
 */
export function Plate({ size, color = '#3a4153', ringColor = '#fff', top, bottom, progress, children, hub = true, className, label }: PlateProps) {
  const id = useId().replace(/:/g, '');
  const ringR = 76;
  const circumference = 2 * Math.PI * ringR;
  const clamped = progress === undefined ? 1 : Math.min(1, Math.max(0, progress));

  return (
    <div
      className={className}
      style={{ position: 'relative', width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
        <defs>
          <path id={`${id}-top`} d="M 34 100 A 66 66 0 0 1 166 100" />
          <path id={`${id}-bottom`} d="M 20 100 A 80 80 0 0 0 180 100" />
        </defs>

        {/* Jante extérieure : plus sombre, épaisseur du disque */}
        <circle cx="100" cy="100" r="99" fill="#0f1219" />
        <circle cx="100" cy="100" r="97" fill={color} />
        <circle cx="100" cy="100" r="97" fill="#000" opacity="0.28" />
        {/* Face peinte */}
        <circle cx="100" cy="100" r="89" fill={color} />
        {/* Lumière rasante en haut, ombre en bas : relief sans dégradé décoratif */}
        <circle cx="100" cy="100" r="89" fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.2"
          strokeDasharray="140 420" transform="rotate(200 100 100)" />

        {/* Piste du chronomètre */}
        {progress !== undefined && (
          <>
            <circle cx="100" cy="100" r={ringR} fill="none" stroke="#000" strokeOpacity="0.32" strokeWidth="14" />
            <circle
              cx="100" cy="100" r={ringR} fill="none" stroke={ringColor} strokeOpacity="0.92" strokeWidth="14"
              strokeLinecap="butt"
              strokeDasharray={clamped >= 0.999 ? undefined : circumference}
              strokeDashoffset={clamped >= 0.999 ? undefined : circumference * (1 - clamped)}
              transform="rotate(-90 100 100)"
              style={{ transition: 'stroke-dashoffset 120ms linear' }}
            />
          </>
        )}

        {/* Anneau en relief autour du moyeu */}
        <circle cx="100" cy="100" r="62" fill="none" stroke="#000" strokeOpacity="0.22" strokeWidth="3" />
        <circle cx="100" cy="100" r="60.5" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="1" />

        {hub && (
          <>
            {/* Moyeu acier */}
            <circle cx="100" cy="100" r="27" fill="#8a93a6" />
            <circle cx="100" cy="100" r="27" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="21" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
            {/* Trou de barre */}
            <circle cx="100" cy="100" r="13" fill="#161a23" />
          </>
        )}

        {/* Lettres gravées : ombre claire décalée + creux sombre */}
        {top && (
          <g fontFamily="'Big Shoulders Display', sans-serif" fontWeight={800} fontSize="21" letterSpacing="3" textAnchor="middle">
            <text fill="#000" fillOpacity="0.5" dy="-1">
              <textPath href={`#${id}-top`} startOffset="50%">{top.toUpperCase()}</textPath>
            </text>
            <text fill="#eef1f4" fillOpacity="0.92">
              <textPath href={`#${id}-top`} startOffset="50%">{top.toUpperCase()}</textPath>
            </text>
          </g>
        )}
        {bottom && (
          <g fontFamily="'Big Shoulders Display', sans-serif" fontWeight={700} fontSize="13" letterSpacing="2.5" textAnchor="middle">
            <text fill="#000" fillOpacity="0.5" dy="-0.8">
              <textPath href={`#${id}-bottom`} startOffset="50%">{bottom.toUpperCase()}</textPath>
            </text>
            <text fill="#eef1f4" fillOpacity="0.8">
              <textPath href={`#${id}-bottom`} startOffset="50%">{bottom.toUpperCase()}</textPath>
            </text>
          </g>
        )}
      </svg>
      {children && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
      )}
    </div>
  );
}
