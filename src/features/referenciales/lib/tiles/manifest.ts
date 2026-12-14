/**
 * Contrato de `tiles.json` y utilidades puras de la capa de transacciones
 * (sin Leaflet, testeables en Node).
 *
 * Portado de sig.gabrielpantoja.cl (commit 8dee765), `src/lib/transacciones-manifest.ts`.
 * Adaptado: tipos propios (`PuntoTesela`) en vez de `MapPoint`, y sin la
 * persistencia `?teselas=` en sessionStorage (acá solo hay un interruptor de
 * entorno).
 */

export const ZOOM_MAX_TESELAS = 14;
/** `tiles.json` vigente. En desarrollo se puede apuntar a otro con `NEXT_PUBLIC_TILES_URL`. */
export const TILES_URL = process.env.NEXT_PUBLIC_TILES_URL || 'https://datos.gabrielpantoja.cl/sig/tiles.json';
/** Carpeta del `.pmtiles` y del resumen: la misma de `tiles.json`. */
export const TILES_BASE = TILES_URL.slice(0, TILES_URL.lastIndexOf('/') + 1);

export interface TilesManifest {
  token: string;
  count: number;
  file: string;
  /** Nombre del `resumen-<token>.json` (puede faltar en publicaciones antiguas). */
  resumen: string | null;
}

const ARCHIVO = /^transacciones-(\d+\.\d+)\.pmtiles$/;
const ARCHIVO_RESUMEN = /^resumen-(\d+\.\d+)\.json$/;

/** Valida la forma de `tiles.json`; `null` si algo no calza (se usa el modo anterior). */
export function parseTilesManifest(raw: unknown): TilesManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (m.version !== 1 || typeof m.token !== 'string' || typeof m.file !== 'string') return null;
  const match = ARCHIVO.exec(m.file);
  if (!match || match[1] !== m.token) return null;
  if (typeof m.count !== 'number' || !Number.isInteger(m.count) || m.count <= 0) return null;
  const rm = typeof m.resumen === 'string' ? ARCHIVO_RESUMEN.exec(m.resumen) : null;
  return { token: m.token, count: m.count, file: m.file, resumen: rm && rm[1] === m.token ? m.resumen as string : null };
}

/** `null` si `tiles.json` no responde (p. ej. falta el CORS del bucket) o no es válido. */
export async function fetchTilesManifest(signal?: AbortSignal): Promise<TilesManifest | null> {
  try {
    const r = await fetch(TILES_URL, { signal, cache: 'no-cache' });
    return r.ok ? parseTilesManifest(await r.json()) : null;
  } catch {
    return null;
  }
}

/** Interruptor de emergencia del despliegue: `NEXT_PUBLIC_REFERENCIALES_TESELAS=0` vuelve al modo por API. */
export function teselasHabilitadas(): boolean {
  return process.env.NEXT_PUBLIC_REFERENCIALES_TESELAS !== '0';
}

export type PropsTesela = Record<string, string | number | boolean>;

/**
 * Un punto de la tesela tal como lo usan la ficha y el reporte. `id` es el
 * uuid de una curada o `s-<n>` de una venta del SII. Nunca hay datos
 * personales: el `.pmtiles` es público.
 */
export interface PuntoTesela {
  id: string | null;
  lat: number;
  lng: number;
  fuente: 'curada' | 'sii';
  /** Solo SII: 0 precio contrastado con el avalúo fiscal, 4 sin ese contraste. */
  calidad: number | null;
  /** Tiene una corrección publicada (monto, superficie o destino). */
  corregida: boolean;
  /** CLP; las filas solo-UF no lo traen. */
  monto: number | null;
  montoUf: number | null;
  anio: number | null;
  comuna: string;
  predio: string | null;
  superficie: number | null;
  rol: string | null;
  destino: string | null;
  fechaEscritura: string | null;
  fechaInscripcion: string | null;
  fojas: string | null;
  numero: number | null;
  conservador: string | null;
}

export function propsAPunto(p: PropsTesela, lat: number, lng: number): PuntoTesela {
  const s = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : null);
  const n = (k: string) => (typeof p[k] === 'number' ? (p[k] as number) : null);
  return {
    id: s('id'),
    lat,
    lng,
    fuente: p.fuente === 's' ? 'sii' : 'curada',
    calidad: n('calidad'),
    corregida: p.corregida === true,
    monto: n('monto'),
    montoUf: n('montoUf'),
    anio: n('anio'),
    comuna: s('comuna') ?? '',
    predio: s('predio'),
    superficie: n('superficie'),
    rol: s('rol'),
    destino: s('destino'),
    fechaEscritura: s('fechaEscritura'),
    fechaInscripcion: s('fechaInscripcion'),
    fojas: s('fojas'),
    numero: n('numero'),
    conservador: s('conservador'),
  };
}

/** Archivos descargables que publica el SIG (`manifest.json`, hoy solo las curadas). */
export interface Exportes {
  /** URL absoluta, o null si esa publicación no la trae. */
  csv: string | null;
  geojson: string | null;
  /** Cantidad de registros de esos archivos. */
  count: number;
}

const ARCHIVO_EXPORT = /^referenciales-[\w.]+\.(csv|geojson)\.gz$/;

export function parseExportes(raw: unknown): Exportes | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const url = (k: string, ext: string) =>
    typeof m[k] === 'string' && ARCHIVO_EXPORT.test(m[k] as string) && (m[k] as string).includes(`.${ext}.gz`) ? TILES_BASE + (m[k] as string) : null;
  const csv = url('csv', 'csv');
  const geojson = url('geojson', 'geojson');
  if (!csv && !geojson) return null;
  return { csv, geojson, count: typeof m.count === 'number' ? m.count : 0 };
}

/** `null` si no hay `manifest.json` o falla: el botón de exportar simplemente no aparece. */
export async function fetchExportes(signal?: AbortSignal): Promise<Exportes | null> {
  try {
    const r = await fetch(TILES_BASE + 'manifest.json', { signal });
    return r.ok ? parseExportes(await r.json()) : null;
  } catch {
    return null;
  }
}
