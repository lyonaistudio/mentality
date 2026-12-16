import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from './Icons';

/** Feuille modale qui monte du bas, fermable au bouton ou par Échap. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // La feuille est rendue dans <body> (au-dessus de la barre d'onglets) : on lui
  // transmet la couleur du jour de l'écran qui l'ouvre.
  const anchor = useRef<HTMLSpanElement>(null);
  const [day, setDay] = useState<string | undefined>(undefined);
  useLayoutEffect(() => {
    setDay(anchor.current?.closest('[data-day]')?.getAttribute('data-day') ?? undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <>
      <span ref={anchor} hidden />
      {createPortal(
        <div className="sheet-backdrop" data-day={day} onClick={onClose}>
          <section className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
            <header className="sheet-head">
              <h2 className="display sheet-title">{title}</h2>
              <button className="icon-btn" onClick={onClose} aria-label="Fermer"><IconClose /></button>
            </header>
            <div className="sheet-body">{children}</div>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
