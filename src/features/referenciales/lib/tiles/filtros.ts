import { parseDestinos } from './destinos';

/**
 * Filtros evaluados en el navegador sobre los puntos de las teselas. Basado en
 * `predicadoFiltros` de sig.gabrielpantoja.cl (commit 8dee765,
 * `src/lib/filtros-cliente.ts`), con dos agregados propios de inmogrid:
 * `fuente` (`curada` | `sii`) y `q` (texto libre sobre predio o ROL).
 *
 * Claves del query: comuna, anio_min/max, fecha_desde/hasta, monto_min/max
 * (CLP), uf_min/max, sup_min/max, destinos, predio, rol, q, fuente.
 */
export interface PuntoFiltrable {
  comuna: string;
  fechaEscritura: string | null;
  fechaInscripcion: string | null;
  monto: number | null;
  montoUf: number | null;
  superficie: number | null;
  destino: string | null;
  predio: string | null;
  rol: string | null;
  fuente: 'curada' | 'sii';
}

const MAX_TEXT_FILTER = 100;

function num(sp: URLSearchParams, key: string): number | null {
  const v = sp.get(key);
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fecha(sp: URLSearchParams, key: string): string | null {
  const v = sp.get(key);
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const [y, m, d] = v.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? v : null;
}

function texto(sp: URLSearchParams, key: string): string | null {
  const t = sp.get(key)?.trim().slice(0, MAX_TEXT_FILTER);
  return t ? t.toLowerCase() : null;
}

/** Predicado para un query de filtros (sin `?`). Sin filtros devuelve `null`: todo pasa. */
export function predicadoFiltros(qs: string): ((p: PuntoFiltrable) => boolean) | null {
  const sp = new URLSearchParams(qs);
  const conds: ((p: PuntoFiltrable) => boolean)[] = [];
  const efectiva = (p: PuntoFiltrable) => p.fechaEscritura ?? p.fechaInscripcion ?? null;
  const rango = (v: number | null | undefined, min: number | null, max: number | null) =>
    v != null && (min == null || v >= min) && (max == null || v <= max);

  const comuna = sp.get('comuna');
  if (comuna && comuna !== 'todas') conds.push((p) => p.comuna === comuna);

  const fuente = sp.get('fuente');
  if (fuente === 'curada' || fuente === 'sii') conds.push((p) => p.fuente === fuente);

  const anioMin = num(sp, 'anio_min');
  const anioMax = num(sp, 'anio_max');
  if (anioMin != null || anioMax != null) {
    conds.push((p) => {
      const f = efectiva(p);
      return f != null && rango(Number(f.slice(0, 4)), anioMin, anioMax);
    });
  }
  const desde = fecha(sp, 'fecha_desde');
  if (desde) conds.push((p) => { const f = efectiva(p); return f != null && f >= desde; });
  const hasta = fecha(sp, 'fecha_hasta');
  if (hasta) conds.push((p) => { const f = efectiva(p); return f != null && f <= hasta; });

  const pares: [string, string, 'monto' | 'montoUf' | 'superficie'][] = [
    ['monto_min', 'monto_max', 'monto'],
    ['uf_min', 'uf_max', 'montoUf'],
    ['sup_min', 'sup_max', 'superficie'],
  ];
  for (const [kMin, kMax, campo] of pares) {
    const min = num(sp, kMin);
    const max = num(sp, kMax);
    if (min != null || max != null) conds.push((p) => rango(p[campo], min, max));
  }

  const destinos = parseDestinos(sp.get('destinos'));
  if (destinos.length > 0) {
    const set = new Set(destinos);
    conds.push((p) => p.destino != null && set.has(p.destino));
  }

  const predio = texto(sp, 'predio');
  if (predio) conds.push((p) => (p.predio ?? '').toLowerCase().includes(predio));
  const rol = texto(sp, 'rol');
  if (rol) conds.push((p) => (p.rol ?? '').toLowerCase().includes(rol));
  const q = texto(sp, 'q');
  if (q) conds.push((p) => (p.predio ?? '').toLowerCase().includes(q) || (p.rol ?? '').toLowerCase().includes(q));

  if (conds.length === 0) return null;
  return (p) => conds.every((c) => c(p));
}
