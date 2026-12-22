'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowTrendingUpIcon, ArrowTrendingDownIcon, MinusIcon } from '@heroicons/react/24/solid';

type UfPoint = { fecha: string; valor: number };
type UfPayload = {
  valor: number;
  fecha: string;
  source: string;
  serie: UfPoint[];
  cambio?: { absoluto: number; porcentaje: number; previa: UfPoint };
};

const formatCLP = (value: number) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    // Siempre 2 decimales: con mínimo 0 el texto pasaba de "$1.234" a
    // "$1.234,5" a "$1.234,56" durante el count-up y cambiaba de ancho.
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

/**
 * Plantilla con el mismo número de caracteres que un valor UF típico
 * ("$39.730,12"). Con `FixedDigits` cada dígito ocupa lo mismo, así que el
 * esqueleto de carga mide exactamente lo mismo que el valor real.
 */
const UF_WIDTH_TEMPLATE = '$00.000,00';

/** Ancho/alto del sparkline compacto; el esqueleto reserva el mismo espacio. */
const SPARK_W = 60;
const SPARK_H = 20;

/**
 * Ancho de la casilla de cada dígito. La Poppins que entrega Google Fonts
 * viene recortada y sin la función `tnum`, así que `tabular-nums` no tiene
 * efecto: en Poppins SemiBold el "1" mide 0,36em y el "4" 0,66em. Durante el
 * count-up un valor intermedio podía quedar más ancho que el final y empujar
 * el buscador. Cada dígito va en una casilla de 0,67em (el más ancho de
 * Poppins es 0,661em), con lo que el ancho depende solo de cuántos
 * caracteres tiene el número, no de cuáles son, y tampoco cambia con la
 * fuente de respaldo mientras Poppins carga.
 */
const DIGIT_SLOT = '0.67em';

function FixedDigits({ text }: { text: string }) {
  return (
    <>
      {Array.from(text).map((ch, i) =>
        ch >= '0' && ch <= '9' ? (
          <span key={i} className="inline-block text-center" style={{ width: DIGIT_SLOT }}>
            {ch}
          </span>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </>
  );
}

/**
 * Casilla de ancho fijo para el número. El texto "fantasma" invisible fija
 * el ancho al del valor final; el valor animado se pinta encima, alineado a
 * la derecha. Como el count-up nunca tiene más caracteres que el valor final
 * y cada dígito mide lo mismo, el widget no cambia de ancho mientras anima.
 */
function NumberSlot({ reserve, children }: { reserve: string; children?: ReactNode }) {
  return (
    <span className="inline-grid text-sm font-semibold text-gray-900">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">
        <FixedDigits text={reserve} />
      </span>
      <span className="col-start-1 row-start-1 whitespace-nowrap text-right">{children}</span>
    </span>
  );
}

const formatDateShort = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' });

/**
 * Easing cubic out — arranca rápido, desacelera al llegar al valor final.
 * Hace que la animación de count-up se sienta orgánica en vez de lineal.
 */
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function useCountUp(target: number, durationMs = 800) {
  const [value, setValue] = useState(target);
  const previousRef = useRef(target);

  useEffect(() => {
    const start = previousRef.current;
    const delta = target - start;
    if (delta === 0) return;

    // Respeta "reducir movimiento" del sistema: muestra el valor final directo.
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      previousRef.current = target;
      setValue(target);
      return;
    }

    let rafId: number;
    const t0 = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / durationMs);
      const eased = easeOutCubic(progress);
      setValue(start + delta * eased);
      if (progress < 1) rafId = requestAnimationFrame(tick);
      else previousRef.current = target;
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}

function Sparkline({ points, color }: { points: UfPoint[]; color: string }) {
  // Sin serie suficiente se reserva el hueco igual, para no cambiar el ancho.
  if (points.length < 2) {
    return <span aria-hidden="true" style={{ width: SPARK_W, height: SPARK_H }} />;
  }

  const width = SPARK_W;
  const height = SPARK_H;
  const values = points.map((p) => p.valor);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p.valor - min) / range) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

export function UfWidget() {
  const [data, setData] = useState<UfPayload | null>(null);
  const [error, setError] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animatedValue = useCountUp(data?.valor ?? 0);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/public/uf')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload: UfPayload) => {
        if (!cancelled) setData(payload);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Cierra el tooltip al hacer click fuera o presionar Escape.
  useEffect(() => {
    if (!tooltipOpen) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setTooltipOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTooltipOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tooltipOpen]);

  if (error) return null;
  if (!data) {
    // Esqueleto con la misma estructura y medidas que el botón final
    // (etiqueta, número, sparkline, ícono), para que al llegar el dato el
    // widget no cambie de ancho y el buscador no salte.
    return (
      <div className="hidden lg:block" aria-hidden="true">
        <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-card px-3 py-1.5 animate-pulse">
          <span className="text-[10px] font-bold tracking-wider text-gray-300 uppercase">UF</span>
          <NumberSlot reserve={UF_WIDTH_TEMPLATE}>
            <span className="inline-block h-3 w-full rounded bg-gray-200 align-middle" />
          </NumberSlot>
          <span className="rounded bg-gray-100" style={{ width: SPARK_W, height: SPARK_H }} />
          <span className="w-3.5 h-3.5 shrink-0 rounded-full bg-gray-100" />
        </div>
      </div>
    );
  }

  const cambioPct = data.cambio?.porcentaje ?? 0;
  const trendColor =
    cambioPct > 0.001 ? 'rgb(var(--text-green-600, 22 163 74))' : cambioPct < -0.001 ? 'rgb(var(--text-red-600, 220 38 38))' : 'rgb(var(--text-gray-500, 107 114 128))';
  const TrendIcon =
    cambioPct > 0.001
      ? ArrowTrendingUpIcon
      : cambioPct < -0.001
      ? ArrowTrendingDownIcon
      : MinusIcon;

  return (
    <div className="relative hidden lg:block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setTooltipOpen((v) => !v)}
        aria-expanded={tooltipOpen}
        aria-label={`Valor UF ${formatCLP(data.valor)}`}
        className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-card hover:bg-gray-50 px-3 py-1.5 transition-colors"
      >
        <span className="text-[10px] font-bold tracking-wider text-gray-500 uppercase">UF</span>
        <NumberSlot reserve={formatCLP(data.valor)}>
          <FixedDigits text={formatCLP(animatedValue)} />
        </NumberSlot>
        <Sparkline points={data.serie} color={trendColor} />
        <TrendIcon className="w-3.5 h-3.5 shrink-0" style={{ color: trendColor }} />
      </button>

      {tooltipOpen && (
        <div
          role="tooltip"
          className="absolute right-0 mt-2 w-72 rounded-lg border border-gray-200 bg-card p-4 shadow-lg z-50"
        >
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-bold tracking-wider text-gray-500 uppercase">
              Unidad de Fomento
            </span>
            <span className="text-xs text-gray-500">{formatDateShort(data.fecha)}</span>
          </div>

          <div className="text-3xl font-bold text-gray-900 tabular-nums">
            {formatCLP(data.valor)}
          </div>

          {data.cambio && (
            <div className="mt-1 flex items-center gap-1 text-xs" style={{ color: trendColor }}>
              <TrendIcon className="w-3.5 h-3.5" />
              <span className="font-medium">
                {data.cambio.absoluto >= 0 ? '+' : ''}
                {data.cambio.absoluto.toFixed(2)} ({cambioPct >= 0 ? '+' : ''}
                {cambioPct.toFixed(3)}%)
              </span>
              <span className="text-gray-500">vs día anterior</span>
            </div>
          )}

          {data.serie.length >= 2 && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="text-[10px] font-bold tracking-wider text-gray-400 uppercase mb-1">
                Últimos {data.serie.length} días
              </div>
              <div className="h-12">
                <SparklineLarge points={data.serie} color={trendColor} />
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 mt-1 tabular-nums">
                <span>{formatDateShort(data.serie[0].fecha)}</span>
                <span>{formatDateShort(data.serie[data.serie.length - 1].fecha)}</span>
              </div>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
            Fuente: {data.source} · actualización diaria
          </div>
        </div>
      )}
    </div>
  );
}

function SparklineLarge({ points, color }: { points: UfPoint[]; color: string }) {
  const width = 240;
  const height = 48;
  const values = points.map((p) => p.valor);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p.valor - min) / range) * (height - 4) - 2;
    return { x, y };
  });

  const linePath = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaSegments = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `M ${coords[0].x.toFixed(1)} ${height} ${areaSegments} L ${coords[coords.length - 1].x.toFixed(1)} ${height} Z`;

  return (
    <svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={areaPath} fill={color} fillOpacity="0.1" />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePath}
      />
    </svg>
  );
}
