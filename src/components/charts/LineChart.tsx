import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { niceTicks } from '../../domain/stats';
import './charts.css';

export interface ChartSeries {
  id: string;
  label: string;
  points: { t: number; y: number }[];
  /** line : trait 2 px ; dots : points seuls (pesées brutes). */
  mark: 'line' | 'dots';
  color: string;
}

interface Props {
  series: ChartSeries[];
  yFormat: (v: number) => string;
  xFormat: (t: number) => string;
  /** Titre lisible par les lecteurs d'écran. */
  label: string;
  height?: number;
  /** Nom de la colonne de valeurs dans la vue tableau (une seule série). */
  tableValueLabel?: string;
}

const M = { top: 14, right: 16, bottom: 26, left: 44 };

/**
 * Courbe SVG sobre : trait 2 px, points ≥ 8 px avec anneau de surface, grille en
 * filet plein. Réticule + infobulle au doigt (et au clavier), vue tableau en option.
 */
export function LineChart({ series, yFormat, xFormat, label, height = 190, tableValueLabel }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setWidth(Math.max(200, Math.round(e.contentRect.width))); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const xs = useMemo(() => [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort((a, b) => a - b), [series]);
  const ys = series.flatMap((s) => s.points.map((p) => p.y));
  if (xs.length === 0) return null;

  const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 3);
  const y0 = ticks[0]!, y1 = ticks[ticks.length - 1]!;
  const t0 = xs[0]!, t1 = xs[xs.length - 1]!;
  const iw = width - M.left - M.right, ih = height - M.top - M.bottom;
  const sx = (t: number) => M.left + (t1 === t0 ? iw / 2 : ((t - t0) / (t1 - t0)) * iw);
  const sy = (v: number) => M.top + ih - ((v - y0) / (y1 - y0 || 1)) * ih;

  const nearest = (px: number) => {
    let best = 0, d = Infinity;
    xs.forEach((t, i) => { const dd = Math.abs(sx(t) - px); if (dd < d) { d = dd; best = i; } });
    return best;
  };
  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const r = (e.currentTarget.ownerSVGElement ?? e.currentTarget).getBoundingClientRect();
    setActive(nearest(e.clientX - r.left));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') { setActive((a) => Math.min(xs.length - 1, (a ?? -1) + 1)); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { setActive((a) => Math.max(0, (a ?? xs.length) - 1)); e.preventDefault(); }
    if (e.key === 'Escape') setActive(null);
  };

  const at = active !== null ? xs[active]! : null;
  const readout = at !== null
    ? series.map((s) => ({ s, p: s.points.find((p) => p.t === at) })).filter((r) => r.p)
    : [];
  const main = series[0]!;
  const lastMain = main.points[main.points.length - 1];

  return (
    <div className="lc" ref={wrap}>
      {series.length > 1 && (
        <ul className="lc-legend" aria-label="Légende">
          {series.map((s) => (
            <li key={s.id}>
              {s.mark === 'line'
                ? <span className="lc-key-line" style={{ background: s.color }} aria-hidden="true" />
                : <span className="lc-key-dot" style={{ background: s.color }} aria-hidden="true" />}
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="lc-plot">
        <svg
          width={width} height={height} role="img" aria-label={label} tabIndex={0} onKeyDown={onKey}
          onBlur={() => setActive(null)} className="lc-svg"
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={sy(v)} y2={sy(v)} className="lc-grid" />
              <text x={M.left - 8} y={sy(v)} className="lc-tick" textAnchor="end" dominantBaseline="middle">{yFormat(v)}</text>
            </g>
          ))}
          <text x={sx(t0)} y={height - 6} className="lc-tick" textAnchor={xs.length > 1 ? 'start' : 'middle'}>{xFormat(t0)}</text>
          {xs.length > 1 && <text x={sx(t1)} y={height - 6} className="lc-tick" textAnchor="end">{xFormat(t1)}</text>}

          {series.map((s) => s.mark === 'line' && s.points.length > 1 && (
            <polyline key={s.id} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
              points={s.points.map((p) => `${sx(p.t)},${sy(p.y)}`).join(' ')} />
          ))}
          {series.map((s) => s.mark === 'dots' && s.points.map((p) => (
            <circle key={`${s.id}-${p.t}`} cx={sx(p.t)} cy={sy(p.y)} r={4} fill={s.color} stroke="var(--bg)" strokeWidth={2} />
          )))}
          {/* Point final de la série principale, étiqueté (étiquetage sélectif) */}
          {lastMain && main.mark === 'line' && (
            <circle cx={sx(lastMain.t)} cy={sy(lastMain.y)} r={4.5} fill={main.color} stroke="var(--bg)" strokeWidth={2} />
          )}

          {at !== null && (
            <g pointerEvents="none">
              <line x1={sx(at)} x2={sx(at)} y1={M.top} y2={M.top + ih} className="lc-cross" />
              {readout.map(({ s, p }) => (
                <circle key={s.id} cx={sx(at)} cy={sy(p!.y)} r={5} fill={s.color} stroke="var(--bg)" strokeWidth={2} />
              ))}
            </g>
          )}
          <rect
            x={M.left - 10} y={0} width={iw + 20} height={height} fill="transparent"
            style={{ touchAction: 'pan-y' }}
            onPointerDown={onPointer} onPointerMove={onPointer} onPointerLeave={() => setActive(null)}
          />
        </svg>
        {at !== null && (
          <div
            className="lc-tip" role="status"
            // À côté du réticule, dans le graphique : ne recouvre jamais ce qui est au-dessus.
            style={{ top: M.top, left: sx(at), transform: sx(at) > width / 2 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)' }}
          >
            <p className="lc-tip-date">{xFormat(at)}</p>
            {readout.map(({ s, p }) => (
              <p key={s.id} className="lc-tip-row">
                <span className="lc-key-line" style={{ background: s.color }} aria-hidden="true" />
                <strong className="num">{yFormat(p!.y)}</strong>
                {series.length > 1 && <span className="muted">{s.label}</span>}
              </p>
            ))}
          </div>
        )}
        {lastMain && at === null && (
          <span className="lc-end num" style={{ left: sx(lastMain.t) - 10, top: sy(lastMain.y) + 8 }}>{yFormat(lastMain.y)}</span>
        )}
      </div>
      <button className="lc-toggle" onClick={() => setTable(!table)} aria-expanded={table}>
        {table ? 'Masquer les valeurs' : 'Voir les valeurs'}
      </button>
      {table && (
        <table className="lc-table">
          <thead><tr><th scope="col">Date</th>{series.map((s) => <th key={s.id} scope="col">{series.length > 1 ? s.label : (tableValueLabel ?? s.label)}</th>)}</tr></thead>
          <tbody>
            {[...xs].reverse().map((t) => (
              <tr key={t}>
                <td>{xFormat(t)}</td>
                {series.map((s) => { const p = s.points.find((q) => q.t === t); return <td key={s.id} className="num">{p ? yFormat(p.y) : '—'}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
