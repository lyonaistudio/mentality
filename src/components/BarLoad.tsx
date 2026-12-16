import './BarLoad.css';

/**
 * Seule célébration animée de l'app : un disque à la couleur du jour vient se
 * charger sur la barre quand un record tombe.
 */
export function BarLoad({ label }: { label: string }) {
  return (
    <div className="barload" role="img" aria-label={label}>
      <svg viewBox="0 0 320 120" width="100%" aria-hidden="true">
        {/* Barre et manchon */}
        <rect x="0" y="56" width="150" height="8" rx="2" fill="#8a93a6" />
        <rect x="150" y="50" width="12" height="20" rx="2" fill="#a3abbc" />
        <rect x="162" y="54" width="158" height="12" rx="3" fill="#a3abbc" />
        {/* Disques déjà chargés */}
        <rect x="166" y="14" width="16" height="92" rx="3" fill="#3a4153" />
        <rect x="184" y="22" width="14" height="76" rx="3" fill="#3a4153" />
        {/* Le nouveau disque */}
        <g className="barload-plate">
          <rect x="200" y="6" width="20" height="108" rx="4" style={{ fill: 'var(--day)' }} />
          <rect x="203" y="6" width="3" height="108" fill="#fff" opacity="0.18" />
        </g>
        {/* Collier */}
        <rect className="barload-collar" x="222" y="46" width="10" height="28" rx="2" fill="#eef1f4" />
      </svg>
    </div>
  );
}
