import { TILES_BASE, type TilesManifest } from './manifest';

/**
 * `resumen-<token>.json` del SIG: estadísticas y facetas del conjunto completo
 * (sin filtros). Solo se tipan los campos que usa inmogrid.
 */
export interface Resumen {
  count: number;
  /** Mediana en UF y en UF/m² (null si el resumen no la trae). */
  medianaUf: number | null;
  medianaUfM2: number | null;
  /** Comunas con su cantidad de transacciones, de mayor a menor. */
  comunas: { comuna: string; count: number }[];
  minAnio: number | null;
  maxAnio: number | null;
  generatedAt: string | null;
}

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseResumen(raw: unknown): Resumen | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const stats = (r.stats ?? {}) as Record<string, unknown>;
  const facets = (r.facets ?? {}) as Record<string, unknown>;
  const count = numOrNull(stats.count);
  if (count == null) return null;
  const anios = (facets.anios && typeof facets.anios === 'object' ? facets.anios : {}) as Record<string, Record<string, unknown>>;
  const nombres = Array.isArray(facets.comunas) ? (facets.comunas as unknown[]).filter((c): c is string => typeof c === 'string') : [];
  const comunas = nombres
    .map((comuna) => ({
      comuna,
      count: Object.values(anios[comuna] ?? {}).reduce<number>((a, n) => a + (typeof n === 'number' ? n : 0), 0),
    }))
    .sort((a, b) => b.count - a.count || a.comuna.localeCompare(b.comuna, 'es'));
  return {
    count,
    medianaUf: numOrNull(stats.mediana_uf),
    medianaUfM2: numOrNull(stats.uf_m2_mediana),
    comunas,
    minAnio: numOrNull(facets.minAnio),
    maxAnio: numOrNull(facets.maxAnio),
    generatedAt: typeof r.generatedAt === 'string' ? r.generatedAt : null,
  };
}

/** `null` si no hay resumen o falla: las estadísticas simplemente no se muestran. */
export async function fetchResumen(manifest: TilesManifest, signal?: AbortSignal): Promise<Resumen | null> {
  if (!manifest.resumen) return null;
  try {
    // El nombre lleva el token: es inmutable, se deja cachear.
    const r = await fetch(TILES_BASE + manifest.resumen, { signal });
    return r.ok ? parseResumen(await r.json()) : null;
  } catch {
    return null;
  }
}
