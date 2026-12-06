'use client';

import type { PollResults } from '../config';

/**
 * Torta 3D (SVG puro, sin librerías) con quién va ganando la encuesta.
 * El efecto 3D es una elipse (torta inclinada) + un canto extruido hecho
 * apilando la misma torta en tonos oscuros, desplazada hacia abajo.
 * La porción ganadora se separa un poco hacia el frente.
 */

const W = 240;
const H = 160;
const CX = W / 2;
const CY = 62;
const RX = 112;
const RY = 58;
const DEPTH = 20;
const EXPLODE = 7;
const FULL = Math.PI * 2;

const COLORS = {
  yes: { top: '#EFB810', side: '#9A7406', label: '#111827' },
  no: { top: '#737373', side: '#3A3A3A', label: '#FFFFFF' },
  empty: { top: '#404040', side: '#262626', label: '#FFFFFF' },
} as const;

type Key = keyof typeof COLORS;

interface Slice {
  key: Key;
  start: number;
  end: number;
  pct: number;
  dx: number;
  dy: number;
}

function point(angle: number, dx: number, dy: number): string {
  return `${(CX + dx + RX * Math.cos(angle)).toFixed(2)},${(CY + dy + RY * Math.sin(angle)).toFixed(2)}`;
}

function slicePath({ start, end, dx, dy }: Slice, offsetY: number): string {
  const y = dy + offsetY;
  if (end - start >= FULL - 1e-6) {
    // Un arco de 360° no se dibuja: dos medias elipses.
    return `M${point(0, dx, y)} A${RX} ${RY} 0 1 1 ${point(Math.PI, dx, y)} A${RX} ${RY} 0 1 1 ${point(0, dx, y)} Z`;
  }
  const large = end - start > Math.PI ? 1 : 0;
  return `M${(CX + dx).toFixed(2)},${(CY + y).toFixed(2)} L${point(start, dx, y)} A${RX} ${RY} 0 ${large} 1 ${point(end, dx, y)} Z`;
}

function buildSlices(yes: number, no: number, total: number): Slice[] {
  if (total === 0) return [{ key: 'empty', start: 0, end: FULL, pct: 0, dx: 0, dy: 0 }];

  const yesAngle = (yes / total) * FULL;
  // La porción del Sí queda centrada al frente (abajo, ángulo π/2).
  const yesStart = Math.PI / 2 - yesAngle / 2;
  const leader: Key | null = yes === no ? null : yes > no ? 'yes' : 'no';
  const parts: Array<{ key: Key; start: number; end: number; n: number }> = [
    { key: 'yes', start: yesStart, end: yesStart + yesAngle, n: yes },
    { key: 'no', start: yesStart + yesAngle, end: yesStart + FULL, n: no },
  ];

  return parts
    .filter((p) => p.n > 0)
    .map((p) => {
      const mid = (p.start + p.end) / 2;
      const explode = p.key === leader && p.n < total ? EXPLODE : 0;
      return {
        key: p.key,
        start: p.start,
        end: p.end,
        pct: Math.round((p.n / total) * 100),
        dx: Math.cos(mid) * explode,
        dy: Math.sin(mid) * explode * (RY / RX),
      };
    });
}

function headline(yes: number, no: number, total: number, isClosed: boolean): string {
  if (total === 0) return 'Aún no hay votos. ¡Sé el primero!';
  if (yes === no) return isClosed ? 'Terminó empatada' : 'Va empatada';
  const winner = yes > no ? 'Sí' : 'No';
  const p = Math.round((Math.max(yes, no) / total) * 100);
  return `${isClosed ? 'Ganó' : 'Va ganando'} el ${winner} con ${p}%`;
}

export function PollPie({ results }: { results: PollResults }) {
  const { yes, no, total, isClosed } = results;
  const slices = buildSlices(yes, no, total);
  const title = headline(yes, no, total, isClosed);
  const layers = Array.from({ length: DEPTH }, (_, i) => DEPTH - i);

  return (
    <figure className="space-y-3">
      <figcaption className="text-center text-lg font-bold text-white">{title}</figcaption>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mx-auto block w-full max-w-[340px] drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)] motion-safe:animate-[pollPieIn_700ms_ease-out]"
        role="img"
        aria-label={`${title}. Sí: ${yes} votos. No: ${no} votos.`}
      >
        <defs>
          <radialGradient id="poll-pie-shine" cx="35%" cy="25%" r="80%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#fff" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.15" />
          </radialGradient>
        </defs>

        {/* Canto: la torta repetida hacia abajo en tono oscuro */}
        {layers.map((d) =>
          slices.map((s) => (
            <path key={`${s.key}-${d}`} d={slicePath(s, d)} fill={COLORS[s.key].side} />
          )),
        )}

        {/* Cara superior + brillo */}
        {slices.map((s) => (
          <g key={s.key}>
            <path d={slicePath(s, 0)} fill={COLORS[s.key].top} stroke="#0a0a0a" strokeWidth="0.6" />
            <path d={slicePath(s, 0)} fill="url(#poll-pie-shine)" />
          </g>
        ))}

        {/* Porcentajes sobre cada porción (si cabe) */}
        {total > 0 &&
          slices
            .filter((s) => s.pct >= 8)
            .map((s) => {
              const mid = s.end - s.start >= FULL - 1e-6 ? Math.PI / 2 : (s.start + s.end) / 2;
              const k = s.end - s.start >= FULL - 1e-6 ? 0 : 0.58;
              return (
                <text
                  key={`t-${s.key}`}
                  x={CX + s.dx + RX * k * Math.cos(mid)}
                  y={CY + s.dy + RY * k * Math.sin(mid) + 5}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  fill={COLORS[s.key].label}
                >
                  {s.key === 'yes' ? 'Sí' : 'No'} {s.pct}%
                </text>
              );
            })}
      </svg>

      <div className="flex justify-center gap-5 text-sm text-neutral-300">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm" style={{ background: COLORS.yes.top }} aria-hidden="true" />
          Sí, que continúe · <strong className="tabular-nums text-white">{yes}</strong>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm" style={{ background: COLORS.no.top }} aria-hidden="true" />
          No · <strong className="tabular-nums text-white">{no}</strong>
        </span>
      </div>
      <p className="text-center text-xs text-neutral-400">
        {total} {total === 1 ? 'voto' : 'votos'} en total
      </p>
    </figure>
  );
}
