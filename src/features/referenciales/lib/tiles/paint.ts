/**
 * Portado de sig.gabrielpantoja.cl (commit 8dee765), `src/lib/cbr-points.ts`
 * (solo el pintado en canvas de la capa de teselas).
 */

export const CBR_POINT_COLOR = '#e11d48';

export const CBR_CLUSTER_MIN_RADIUS = 6;
export const CBR_CLUSTER_MAX_RADIUS = 28;
export const CBR_CLUSTER_MAX_COUNT = 5_000;
export const CBR_CLUSTER_STROKE_WIDTH = 2;
export const CBR_CLUSTER_FILL_OPACITY = 0.12;
/** Margen del SVG alrededor del anillo; el box nunca baja de 24 px. */
export const CBR_CLUSTER_PADDING = 3;
export const CBR_CLUSTER_MIN_BOX_SIZE = 24;

const CBR_CLUSTER_MIN_COUNT = 2;

/**
 * Radio del anillo para `count` transacciones agrupadas. Función pura y
 * monótona no decreciente: `count <= 2` (o un valor no finito, que solo puede
 * venir de una entrada corrupta) cae al mínimo; desde `CBR_CLUSTER_MAX_COUNT`
 * se satura en el máximo. `Math.round` evita subpíxeles y mantiene el
 * `boxSize` par.
 */
export function cbrClusterRadius(count: number): number {
  if (!Number.isFinite(count) || count <= CBR_CLUSTER_MIN_COUNT) {
    return CBR_CLUSTER_MIN_RADIUS;
  }
  const t = Math.min(
    1,
    Math.max(
      0,
      (Math.log10(count) - Math.log10(CBR_CLUSTER_MIN_COUNT)) /
        (Math.log10(CBR_CLUSTER_MAX_COUNT) - Math.log10(CBR_CLUSTER_MIN_COUNT)),
    ),
  );
  return Math.round(
    CBR_CLUSTER_MIN_RADIUS + t * (CBR_CLUSTER_MAX_RADIUS - CBR_CLUSTER_MIN_RADIUS),
  );
}

/** Radio del punto suelto de la capa de teselas según el zoom (sin agrupar). */
export function cbrDotRadius(zoom: number): number {
  return zoom >= 12 ? 4 : zoom >= 9 ? 3 : 2.5;
}

/**
 * Anillo de un grupo pintado en un canvas: el mismo del SVG de `cbrClusterSvg`
 * (velo interior carmesí, trazo de 2 px, sin halo ni texto). Lo usan la capa
 * de teselas en vivo y el PNG, así ambos salen idénticos.
 */
export function paintCbrRing(ctx: CanvasRenderingContext2D, x: number, y: number, count: number): number {
  const radius = cbrClusterRadius(count);
  ctx.save();
  try {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = CBR_POINT_COLOR;
    ctx.globalAlpha = CBR_CLUSTER_FILL_OPACITY;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = CBR_CLUSTER_STROKE_WIDTH;
    ctx.strokeStyle = CBR_POINT_COLOR;
    ctx.stroke();
  } finally {
    ctx.restore();
  }
  return radius;
}

/** Punto suelto: relleno carmesí con borde blanco (el estilo de la capa de teselas). */
export function paintCbrDot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.save();
  try {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = CBR_POINT_COLOR;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}
