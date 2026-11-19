/**
 * Lightweight chart components (plain SVG/HTML, no extra dependency) for the forensic screens.
 */

import React from 'react';
import { ShapValue } from '../types';

/* ------------------------------------------------------------------ */
/* SHAP waterfall: cumulative steps from the average score to f(x)     */
/* ------------------------------------------------------------------ */

interface ShapWaterfallProps {
  baseValue: number;
  finalScore: number;
  values: ShapValue[]; // already sorted by |value| desc
  threshold?: number;
  highlightKey?: string | null;
  onSelect?: (key: string) => void;
}

export const ShapWaterfall: React.FC<ShapWaterfallProps> = ({
  baseValue,
  finalScore,
  values,
  threshold = 0.5,
  highlightKey,
  onSelect,
}) => {
  // Build cumulative steps
  let running = baseValue;
  const steps = values.map(v => {
    const start = running;
    running += v.value;
    return { ...v, start, end: running };
  });

  const all = [baseValue, finalScore, threshold, ...steps.flatMap(s => [s.start, s.end])];
  const pad = 0.03;
  const lo = Math.max(0, Math.min(...all) - pad);
  const hi = Math.min(1, Math.max(...all) + pad);
  const x = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;

  const Row: React.FC<{ label: React.ReactNode; right: React.ReactNode; children: React.ReactNode; onClick?: () => void; active?: boolean }> = ({ label, right, children, onClick, active }) => (
    <div
      onClick={onClick}
      className={`grid grid-cols-[9.5rem_1fr_4.5rem] items-center gap-2 px-2 py-1.5 rounded ${onClick ? 'cursor-pointer hover:bg-neutral-800/60' : ''} ${active ? 'bg-red-950/30 ring-1 ring-red-600/50' : ''}`}
    >
      <div className="text-[0.6875rem] font-typewriter text-neutral-200 truncate">{label}</div>
      <div className="relative h-4">{children}</div>
      <div className="text-right font-mono-num text-[0.6875rem] font-bold">{right}</div>
    </div>
  );

  return (
    <div className="relative">
      {/* Threshold line */}
      <div className="absolute top-0 bottom-0 grid grid-cols-[9.5rem_1fr_4.5rem] gap-2 px-2 w-full pointer-events-none">
        <div />
        <div className="relative">
          <div className="absolute top-0 bottom-0 border-l-2 border-dashed border-amber-500/70" style={{ left: `${x(threshold)}%` }}>
            <span className="absolute -top-0.5 left-1 text-[0.625rem] font-mono-num text-amber-400 whitespace-nowrap">cutoff {threshold.toFixed(2)}</span>
          </div>
        </div>
        <div />
      </div>

      <div className="space-y-0.5 pt-4">
        <Row label="Average applicant" right={<span className="text-neutral-300">{baseValue.toFixed(3)}</span>}>
          <div className="absolute top-0.5 bottom-0.5 w-1 bg-neutral-300 rounded" style={{ left: `calc(${x(baseValue)}% - 2px)` }} />
        </Row>

        {steps.map(s => {
          const left = Math.min(x(s.start), x(s.end));
          const width = Math.max(0.6, Math.abs(x(s.end) - x(s.start)));
          const positive = s.value >= 0;
          return (
            <Row
              key={s.featureKey as string}
              label={<>{s.label} <span className="text-neutral-500 font-mono-num">({s.formattedValue})</span></>}
              right={<span className={positive ? 'text-teal-400' : 'text-rose-400'}>{positive ? '+' : ''}{s.value.toFixed(3)}</span>}
              onClick={onSelect ? () => onSelect(s.featureKey as string) : undefined}
              active={highlightKey === s.featureKey}
            >
              {/* connector from previous step */}
              <div className="absolute top-0 bottom-0 border-l border-neutral-600/60" style={{ left: `${x(s.start)}%` }} />
              <div
                className={`absolute top-0.5 bottom-0.5 rounded-sm ${positive ? 'bg-teal-500' : 'bg-rose-500'}`}
                style={{ left: `${left}%`, width: `${width}%` }}
              />
            </Row>
          );
        })}

        <Row label="This applicant's score" right={<span className={finalScore >= threshold ? 'text-teal-300' : 'text-rose-300'}>{finalScore.toFixed(3)}</span>}>
          <div className="absolute top-0 bottom-0 border-l border-neutral-600/60" style={{ left: `${x(finalScore)}%` }} />
          <div className={`absolute top-0.5 bottom-0.5 w-1.5 rounded ${finalScore >= threshold ? 'bg-teal-300' : 'bg-rose-300'}`} style={{ left: `calc(${x(finalScore)}% - 3px)` }} />
        </Row>
      </div>

      <div className="grid grid-cols-[9.5rem_1fr_4.5rem] gap-2 px-2 mt-1 text-[0.625rem] font-mono-num text-neutral-500">
        <div />
        <div className="flex justify-between"><span>{lo.toFixed(2)}</span><span>approval probability</span><span>{hi.toFixed(2)}</span></div>
        <div />
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Line chart for PDP + ICE curves                                     */
/* ------------------------------------------------------------------ */

interface PdpLineChartProps {
  xs: number[];
  average: number[];
  ice: number[][];        // each array is one applicant's curve
  iceLabels?: string[];
  highlightIce?: number;  // index of the selected applicant's curve
  marker?: { x: number; y: number; label: string };
  threshold?: number;
}

export const PdpLineChart: React.FC<PdpLineChartProps> = ({ xs, average, ice, iceLabels, highlightIce, marker, threshold = 0.5 }) => {
  const W = 420;
  const H = 210;
  const m = { l: 36, r: 10, t: 10, b: 26 };
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const sx = (v: number) => m.l + ((v - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
  const sy = (v: number) => m.t + (1 - v) * (H - m.t - m.b);
  const path = (ys: number[]) => ys.map((y, i) => `${i === 0 ? 'M' : 'L'}${sx(xs[i]).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Partial dependence plot with ICE curves">
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <g key={t}>
          <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="#2a2c33" strokeWidth={1} />
          <text x={m.l - 4} y={sy(t) + 3} textAnchor="end" fontSize="9" fill="#737373" fontFamily="monospace">{t.toFixed(2)}</text>
        </g>
      ))}
      <line x1={m.l} x2={W - m.r} y1={sy(threshold)} y2={sy(threshold)} stroke="#d97706" strokeDasharray="4 3" strokeWidth={1} />
      {xs.map(v => (
        <text key={v} x={sx(v)} y={H - 8} textAnchor="middle" fontSize="9" fill="#737373" fontFamily="monospace">{v}</text>
      ))}
      {ice.map((ys, i) => (
        <path
          key={i}
          d={path(ys)}
          fill="none"
          stroke={i === highlightIce ? '#fb7185' : '#a3a3a3'}
          strokeOpacity={i === highlightIce ? 0.95 : 0.35}
          strokeWidth={i === highlightIce ? 2 : 1}
        >
          {iceLabels?.[i] && <title>{iceLabels[i]}</title>}
        </path>
      ))}
      <path d={path(average)} fill="none" stroke="#fbbf24" strokeWidth={3} />
      {marker && (
        <g>
          <circle cx={sx(marker.x)} cy={sy(marker.y)} r={4.5} fill="#fb7185" stroke="#fff" strokeWidth={1.5} />
          <text x={sx(marker.x) + 7} y={sy(marker.y) - 6} fontSize="9" fill="#fecdd3" fontFamily="monospace">{marker.label}</text>
        </g>
      )}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Accuracy vs disparate impact scatter with the 0.8 line              */
/* ------------------------------------------------------------------ */

export interface ScatterPoint {
  id: string;
  label: string;
  x: number; // accuracy
  y: number; // disparate impact
  selected?: boolean;
}

export const TradeoffScatter: React.FC<{ points: ScatterPoint[]; onSelect?: (id: string) => void }> = ({ points, onSelect }) => {
  const W = 460;
  const H = 220;
  const m = { l: 40, r: 14, t: 12, b: 30 };
  const xsAll = points.map(p => p.x);
  const ysAll = [...points.map(p => p.y), 0.8];
  const xPad = Math.max(0.01, (Math.max(...xsAll) - Math.min(...xsAll)) * 0.15);
  const yPad = Math.max(0.03, (Math.max(...ysAll) - Math.min(...ysAll)) * 0.15);
  const xMin = Math.min(...xsAll) - xPad;
  const xMax = Math.max(...xsAll) + xPad;
  const yMin = Math.max(0, Math.min(...ysAll) - yPad);
  const yMax = Math.max(...ysAll) + yPad;
  const sx = (v: number) => m.l + ((v - xMin) / (xMax - xMin)) * (W - m.l - m.r);
  const sy = (v: number) => m.t + (1 - (v - yMin) / (yMax - yMin)) * (H - m.t - m.b);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map(t => xMin + t * (xMax - xMin));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(t => yMin + t * (yMax - yMin));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Accuracy versus disparate impact">
      {yTicks.map(t => (
        <g key={`y${t}`}>
          <line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="#2a2c33" />
          <text x={m.l - 4} y={sy(t) + 3} textAnchor="end" fontSize="9" fill="#737373" fontFamily="monospace">{t.toFixed(2)}</text>
        </g>
      ))}
      {xTicks.map(t => (
        <text key={`x${t}`} x={sx(t)} y={H - 14} textAnchor="middle" fontSize="9" fill="#737373" fontFamily="monospace">{(t * 100).toFixed(1)}%</text>
      ))}
      <text x={(m.l + W - m.r) / 2} y={H - 2} textAnchor="middle" fontSize="9" fill="#a3a3a3" fontFamily="monospace">accuracy against real repayment →</text>
      <text x={10} y={(m.t + H - m.b) / 2} textAnchor="middle" fontSize="9" fill="#a3a3a3" fontFamily="monospace" transform={`rotate(-90 10 ${(m.t + H - m.b) / 2})`}>disparate impact</text>

      <line x1={m.l} x2={W - m.r} y1={sy(0.8)} y2={sy(0.8)} stroke="#2dd4bf" strokeDasharray="5 3" strokeWidth={1.5} />
      <text x={W - m.r - 2} y={sy(0.8) - 4} textAnchor="end" fontSize="9" fill="#5eead4" fontFamily="monospace">0.80 rule</text>

      {points.map(p => (
        <g key={p.id} onClick={() => onSelect?.(p.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
          <circle
            cx={sx(p.x)}
            cy={sy(p.y)}
            r={p.selected ? 7 : 5.5}
            fill={p.selected ? '#fbbf24' : p.y >= 0.8 ? '#14b8a6' : '#f43f5e'}
            stroke={p.selected ? '#fff' : '#111'}
            strokeWidth={p.selected ? 2 : 1}
          />
          <text x={sx(p.x) + 9} y={sy(p.y) + 3} fontSize="10" fill="#e5e5e5" fontFamily="monospace">{p.label}</text>
        </g>
      ))}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* 80% rule needle gauge                                               */
/* ------------------------------------------------------------------ */

/** Smoothly tweens a number toward its target (ease-out), for needles that swing instead of jumping */
export function useTweenedNumber(target: number, durationMs = 900): number {
  const [current, setCurrent] = React.useState(target);
  const fromRef = React.useRef(target);
  React.useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // ease-out with a small overshoot, like a real meter needle settling
      const eased = 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.06 * (1 - t);
      const v = from + (target - from) * eased;
      fromRef.current = v;
      setCurrent(v);
      if (t < 1) raf = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return current;
}

export const NeedleGauge: React.FC<{ value: number; guess?: number | null; min?: number; max?: number; threshold?: number }> = ({
  value: targetValue,
  guess = null,
  min = 0.4,
  max = 1.2,
  threshold = 0.8,
}) => {
  const value = useTweenedNumber(targetValue);
  const W = 240;
  const H = 140;
  const cx = W / 2;
  const cy = 120;
  const r = 95;
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const ang = (v: number) => Math.PI * (1 - (clamp(v) - min) / (max - min)); // pi (left) -> 0 (right)
  const pt = (v: number, rr: number) => [cx + rr * Math.cos(ang(v)), cy - rr * Math.sin(ang(v))];
  const arc = (a: number, b: number, color: string) => {
    const [x1, y1] = pt(a, r);
    const [x2, y2] = pt(b, r);
    return <path d={`M${x1},${y1} A${r},${r} 0 0 1 ${x2},${y2}`} stroke={color} strokeWidth={14} fill="none" />;
  };
  const [nx, ny] = pt(value, r - 18);
  const [tx1, ty1] = pt(threshold, r - 12);
  const [tx2, ty2] = pt(threshold, r + 12);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[16rem] h-auto mx-auto" role="img" aria-label={`Disparate impact ${value.toFixed(2)}`}>
      {arc(min, threshold, '#9f1239')}
      {arc(threshold, max, '#0f766e')}
      <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke="#fff" strokeWidth={2} />
      <text x={tx2} y={ty2 - 4} textAnchor="middle" fontSize="10" fill="#e5e5e5" fontFamily="monospace">0.80</text>
      {guess !== null && (
        <g opacity={0.7}>
          <line x1={cx} y1={cy} x2={pt(guess, r - 18)[0]} y2={pt(guess, r - 18)[1]} stroke="#e5e5e5" strokeWidth={2} strokeDasharray="4 3" strokeLinecap="round" />
          <text x={pt(guess, r + 2)[0]} y={pt(guess, r + 2)[1] - 2} textAnchor="middle" fontSize="8" fill="#e5e5e5" fontFamily="monospace">you</text>
        </g>
      )}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#fbbf24" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={7} fill="#fbbf24" />
      <text x={pt(min, r)[0]} y={cy + 14} textAnchor="middle" fontSize="9" fill="#737373" fontFamily="monospace">{min.toFixed(1)}</text>
      <text x={pt(max, r)[0]} y={cy + 14} textAnchor="middle" fontSize="9" fill="#737373" fontFamily="monospace">{max.toFixed(1)}</text>
    </svg>
  );
};
