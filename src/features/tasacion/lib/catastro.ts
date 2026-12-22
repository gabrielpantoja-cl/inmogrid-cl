import type { CatastroRow } from '@/shared/lib/queries/referenciales';
import type { AppraisalInput } from './types';

/**
 * Catastro SII como respaldo de la tasación.
 *
 * Fuente: superficies y destino del SII que quedaron en `referenciales` (rol
 * principal de cada venta registrada). Cubre los roles que se han vendido; el
 * catastro nacional completo (BRORGA2441*_NAC) todavía no está en línea.
 *
 * Regla de uso (Gabriel, 2026-12-22): si la persona escribe una superficie, se
 * usa la suya. Sólo lo que deja en blanco se completa con el dato del SII.
 */

export interface PredioCatastro {
  rol: string;
  comuna: string;
  /** Dirección tal como la registra el SII (mayúsculas, abreviada) */
  direccion: string;
  destino: string | null;
  superficieTerreno: number | null;
  superficieConstruida: number | null;
  /** Año de la venta en que se registró el dato */
  anio: number | null;
  lat: number | null;
  lng: number | null;
  /** Distancia al punto buscado (sólo búsqueda por ubicación) */
  distanciaM: number | null;
}

export type ViaCatastro = 'rol' | 'direccion' | 'ubicacion';

export interface BusquedaCatastro {
  /** unico: se identificó un predio; varios: hay que elegir; ninguno: sin datos */
  estado: 'unico' | 'varios' | 'ninguno';
  via: ViaCatastro | null;
  predio: PredioCatastro | null;
  candidatos: PredioCatastro[];
}

export const SIN_RESULTADO: BusquedaCatastro = {
  estado: 'ninguno',
  via: null,
  predio: null,
  candidatos: [],
};

const MAX_CANDIDATOS = 12;
/** Un predio a menos de esto del punto se toma como "el predio donde estás". */
const DISTANCIA_PREDIO_M = 30;
/** Puntos a menos de esto entre sí son el mismo edificio (unidades con el punto del rol padre). */
const MISMO_PUNTO_M = 3;

// ── Normalización ────────────────────────────────────────────────────────────

/** Mayúsculas, sin tildes y sin signos: "Av. Providencia 1234, depto 501" → "AV PROVIDENCIA 1234 DEPTO 501" */
export function normalizarTexto(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/** "970-18", "970 18", "00970-00018" → "970-18". null si no parece un rol. */
export function normalizarRol(s: string | undefined | null): string | null {
  if (!s) return null;
  const m = s.trim().match(/^0*(\d{1,6})\s*[-\s/]\s*0*(\d{1,6})$/);
  if (!m) return null;
  return `${Number(m[1])}-${Number(m[2])}`;
}

const PALABRAS_UNIDAD =
  'DEPARTAMENTO|DEPTO|DPTO|DEP|DP|OFICINA|OF|BODEGA|BOD|BD|ESTACIONAMIENTO|EST|LOCAL|LC|CASA';

const PALABRAS_GENERICAS = new Set([
  'AV', 'AVDA', 'AVENIDA', 'CALLE', 'PASAJE', 'PJE', 'PSJE', 'PJ', 'CAMINO', 'CAM',
  'LOS', 'LAS', 'EL', 'LA', 'DE', 'DEL', 'Y', 'GENERAL', 'GRAL', 'SANTA', 'STA',
  'SAN', 'VILLA', 'POBLACION', 'POB', 'CONDOMINIO', 'PARCELA', 'NUM', 'NRO', 'N',
]);

export interface DireccionParseada {
  /** Palabra más distintiva del nombre de la calle */
  calle: string;
  /** Todas las palabras distintivas (el SII abrevia nombres: "Alejandro Flores" → "A FLORES") */
  palabras: string[];
  numero: string;
  /** Número o letra del departamento, oficina, bodega, etc. */
  unidad: string | null;
}

/**
 * Separa calle, número y unidad. Devuelve null si no hay número de calle o
 * el nombre de la calle no tiene ninguna palabra distintiva.
 */
export function parsearDireccion(direccion: string | undefined | null): DireccionParseada | null {
  if (!direccion) return null;
  let s = normalizarTexto(direccion);

  let unidad: string | null = null;
  const reUnidad = new RegExp(
    `\\b(?:${PALABRAS_UNIDAD})(?:\\s*([0-9]+(?:\\s?[A-Z])?)|\\s+([A-Z](?:\\s?[0-9]+)?))\\b`
  );
  const mu = s.match(reUnidad);
  if (mu) {
    unidad = (mu[1] ?? mu[2]).replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
    s = s.replace(mu[0], ' ');
  }

  const tokens = s.split(/\s+/).filter(Boolean);
  const iNum = tokens.findIndex((t, i) => i > 0 && /^\d+$/.test(t));
  if (iNum < 0) return null;
  const numero = String(Number(tokens[iNum]));

  const palabras = tokens
    .slice(0, iNum)
    .filter((t) => t.length >= 3 && !PALABRAS_GENERICAS.has(t) && !/^\d+$/.test(t));
  if (palabras.length === 0) return null;
  const calle = palabras.reduce((a, b) => (b.length >= a.length ? b : a));
  const unicas = [...new Set(palabras)];

  // Unidad escrita sin palabra clave: "Lynch 940 32" → unidad 32
  if (!unidad) {
    const resto = tokens.slice(iNum + 1).find((t) => /^\d+[A-Z]?$/.test(t));
    if (resto) unidad = resto.replace(/^0+(?=\d)/, '');
  }

  return { calle, palabras: unicas, numero, unidad };
}

// ── Agrupación por rol ───────────────────────────────────────────────────────

const ROL_SIMPLE = /^\d+-\d+$/;

/**
 * Un predio por rol. Las filas llegan ordenadas por relevancia (la más
 * reciente o la más cercana primero); cada superficie se toma de la primera
 * fila que la tenga.
 */
export function agruparPorRol(rows: CatastroRow[]): PredioCatastro[] {
  const porRol = new Map<string, PredioCatastro>();
  for (const r of rows) {
    if (!r.rol || !ROL_SIMPLE.test(r.rol) || !r.comuna) continue;
    const clave = `${r.comuna.toLowerCase()}|${r.rol}`;
    const t = r.superficieTerreno && r.superficieTerreno > 0 ? r.superficieTerreno : null;
    const c = r.superficieConstruida && r.superficieConstruida > 0 ? r.superficieConstruida : null;
    const actual = porRol.get(clave);
    if (!actual) {
      porRol.set(clave, {
        rol: r.rol,
        comuna: r.comuna,
        direccion: (r.predio ?? '').trim(),
        destino: r.destino,
        superficieTerreno: t,
        superficieConstruida: c,
        anio: r.anio,
        lat: r.lat,
        lng: r.lng,
        distanciaM: r.distanciaM,
      });
    } else {
      if (actual.superficieTerreno == null && t) actual.superficieTerreno = t;
      if (actual.superficieConstruida == null && c) actual.superficieConstruida = c;
      if (!actual.destino && r.destino) actual.destino = r.destino;
    }
  }
  return [...porRol.values()].filter(
    (p) => p.superficieTerreno != null || p.superficieConstruida != null
  );
}

// ── Resolución ───────────────────────────────────────────────────────────────

function resultado(
  via: ViaCatastro,
  grupos: PredioCatastro[],
  elegido: PredioCatastro | null
): BusquedaCatastro {
  if (grupos.length === 0) return { ...SIN_RESULTADO, via };
  return {
    estado: elegido ? 'unico' : 'varios',
    via,
    predio: elegido,
    candidatos: grupos.slice(0, MAX_CANDIDATOS),
  };
}

export function resolverPorRol(rows: CatastroRow[]): BusquedaCatastro {
  const grupos = agruparPorRol(rows);
  return resultado('rol', grupos, grupos[0] ?? null);
}

export function resolverPorDireccion(rows: CatastroRow[], dir: DireccionParseada): BusquedaCatastro {
  let grupos = agruparPorRol(rows);
  if (grupos.length === 0) return { ...SIN_RESULTADO, via: 'direccion' };

  if (dir.unidad) {
    // "D32" también calza con "D 32" y "505A" con "505 A"
    const u = dir.unidad.replace(/^([A-Z])(\d)/, '$1\\s*$2').replace(/(\d)([A-Z])$/, '$1\\s*$2');
    const reUnidad = new RegExp(`\\b${dir.numero}\\b.*\\b${u}\\b`);
    const conUnidad = grupos.filter((g) => reUnidad.test(normalizarTexto(g.direccion)));
    if (conUnidad.length === 1) return resultado('direccion', conUnidad, conUnidad[0]);
    if (conUnidad.length > 1) grupos = conUnidad;
    return resultado('direccion', grupos, null);
  }

  if (grupos.length === 1) return resultado('direccion', grupos, grupos[0]);

  // Sin unidad: si sólo uno termina en el número, es la casa o el sitio (los demás son unidades)
  const reFinal = new RegExp(`\\b${dir.numero}$`);
  const sinUnidad = grupos.filter((g) => reFinal.test(normalizarTexto(g.direccion)));
  if (sinUnidad.length === 1) {
    const resto = grupos.filter((g) => g !== sinUnidad[0]);
    return resultado('direccion', [sinUnidad[0], ...resto], sinUnidad[0]);
  }
  return resultado('direccion', grupos, null);
}

export function resolverPorUbicacion(rows: CatastroRow[]): BusquedaCatastro {
  const grupos = agruparPorRol(rows).sort(
    (a, b) => (a.distanciaM ?? Infinity) - (b.distanciaM ?? Infinity)
  );
  if (grupos.length === 0) return { ...SIN_RESULTADO, via: 'ubicacion' };
  const d0 = grupos[0].distanciaM ?? Infinity;
  const mismoPunto = grupos.filter((g) => (g.distanciaM ?? Infinity) - d0 <= MISMO_PUNTO_M);
  const elegido = d0 <= DISTANCIA_PREDIO_M && mismoPunto.length === 1 ? grupos[0] : null;
  return resultado('ubicacion', grupos, elegido);
}

// ── Completar superficies ────────────────────────────────────────────────────

export type CampoSuperficie = 'superficieTerreno' | 'superficieConstruida';

export interface DatoCatastroUsado {
  rol: string;
  comuna: string;
  direccion: string;
  destino: string | null;
  anio: number | null;
  /** Campos que la persona dejó en blanco y se completaron con el SII */
  completados: CampoSuperficie[];
  superficieTerreno: number | null;
  superficieConstruida: number | null;
}

/**
 * Completa con el SII sólo las superficies que la persona dejó en blanco.
 * Lo que escribió la persona nunca se reemplaza.
 */
export function completarSuperficies<T extends Partial<AppraisalInput>>(
  input: T,
  predio: PredioCatastro
): { input: T; dato: DatoCatastroUsado } {
  const completados: CampoSuperficie[] = [];
  const out = { ...input };
  const vacio = (v: number | undefined) => v == null || !(v > 0);
  if (vacio(input.superficieTerreno) && predio.superficieTerreno) {
    out.superficieTerreno = predio.superficieTerreno;
    completados.push('superficieTerreno');
  }
  if (vacio(input.superficieConstruida) && predio.superficieConstruida) {
    out.superficieConstruida = predio.superficieConstruida;
    completados.push('superficieConstruida');
  }
  return {
    input: out,
    dato: {
      rol: predio.rol,
      comuna: predio.comuna,
      direccion: predio.direccion,
      destino: predio.destino,
      anio: predio.anio,
      completados,
      superficieTerreno: predio.superficieTerreno,
      superficieConstruida: predio.superficieConstruida,
    },
  };
}
