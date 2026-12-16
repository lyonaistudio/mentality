import { useEffect, useState } from 'react';
import { IconMinus, IconPlus } from './Icons';
import './Stepper.css';

interface StepperProps {
  label: string;
  value: number | null;
  step: number;
  min?: number;
  max?: number;
  unit?: string;
  /** Décimales autorisées à la saisie. */
  decimals?: number;
  onChange: (v: number) => void;
  placeholder?: string;
  size?: 'l' | 'm';
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * Sélecteur − / + utilisable au pouce, avec saisie exacte au clavier en option.
 * La valeur peut être vide (première fois) : le premier « + » part alors de 0.
 */
export function Stepper({ label, value, step, min = -Infinity, max = Infinity, unit, decimals = 2, onChange, placeholder = '—', size = 'l' }: StepperProps) {
  const [draft, setDraft] = useState(value === null ? '' : String(value).replace('.', ','));
  useEffect(() => { setDraft(value === null ? '' : String(value).replace('.', ',')); }, [value]);

  const clamp = (v: number) => Math.min(max, Math.max(min, round(v, decimals)));
  const bump = (dir: 1 | -1) => onChange(clamp((value ?? 0) + dir * step));

  const commit = () => {
    const parsed = Number(draft.replace(',', '.'));
    if (draft.trim() !== '' && Number.isFinite(parsed)) onChange(clamp(parsed));
    else setDraft(value === null ? '' : String(value).replace('.', ','));
  };

  return (
    <div className={`stepper stepper-${size}`}>
      <button className="stepper-btn" onClick={() => bump(-1)} aria-label={`${label} : moins ${step}`} disabled={value !== null && value <= min}>
        <IconMinus />
      </button>
      <label className="stepper-value">
        <span className="sr-only">{label}</span>
        <input
          className="num"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          onFocus={(e) => e.target.select()}
        />
        {unit && <span className="stepper-unit">{unit}</span>}
      </label>
      <button className="stepper-btn" onClick={() => bump(1)} aria-label={`${label} : plus ${step}`} disabled={value !== null && value >= max}>
        <IconPlus />
      </button>
    </div>
  );
}
