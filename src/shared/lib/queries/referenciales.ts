import { unstable_cache } from 'next/cache';
import { getNeonDb } from '@/shared/lib/neon';
import {
  MapPointRowSchema,
  ComunaCountSchema,
  type MapPointRow,
  type MapPointResponse,
  type ComunaCount,
} from '@/shared/lib/schemas/referencial';

/**
 * Formats a raw monto string (from BigInt::text) to CLP currency.
 * Input: "150000000" → Output: "$150.000.000"
 * Returns undefined if input is null/empty.
 */
export function formatMontoCLP(monto: string | null | undefined): string | undefined {
  if (!monto) return undefined;
  const num = Number(monto);
  if (!Number.isFinite(num)) return undefined;
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Formats a Date to DD/MM/YYYY string (es-CL locale).
 */
export function formatFechaEscritura(fecha: Date | null | undefined): string | undefined {
  if (!fecha) return undefined;
  return fecha.toLocaleDateString('es-CL');
}

/**
 * Transforms a raw DB row into the API response format.
 * - monto: BigInt string → CLP formatted string
 * - fechaescritura: Date → DD/MM/YYYY
 * - Nulls become undefined (omitted from JSON)
 *
 * Cuando `includeRawMonto` es true, el campo `montoRaw` (string numérico
 * sin formato) viaja junto con `monto` — solo la API autenticada lo activa.
 */
function toResponsePoint(
  row: MapPointRow,
  options: { includeRawMonto?: boolean; includePII?: boolean } = {}
): MapPointResponse {
  return {
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    ...(row.fojas && { fojas: row.fojas }),
    ...(row.numero != null && { numero: row.numero }),
    ...(row.anio != null && { anio: row.anio }),
    ...(row.cbr && { cbr: row.cbr }),
    ...(row.predio && { predio: row.predio }),
    ...(row.comuna && { comuna: row.comuna }),
    ...(row.rol && { rol: row.rol }),
    ...(row.fechaescritura && { fechaescritura: formatFechaEscritura(row.fechaescritura) }),
    ...(row.superficieTerreno != null && { superficieTerreno: row.superficieTerreno }),
    ...(row.superficieConstruida != null && { superficieConstruida: row.superficieConstruida }),
    ...(row.destino && { destino: row.destino }),
    ...(row.montoUf != null && { montoUf: row.montoUf }),
    ...(row.monto && { monto: formatMontoCLP(row.monto) }),
    ...(options.includeRawMonto && row.monto && { montoRaw: row.monto }),
    // PII solo se propaga si el caller lo pidió explícitamente. Sin flag,
    // comprador, vendedor y observaciones (texto libre que puede citar a las
    // partes) nunca salen del módulo de queries, aunque la row los contenga.
    ...(options.includePII && row.observaciones && { observaciones: row.observaciones }),
    ...(options.includePII && row.comprador && { comprador: row.comprador }),
    ...(options.includePII && row.vendedor && { vendedor: row.vendedor }),
  };
}

/**
 * Query map data from Neon with optional filters.
 * Uses PostGIS ST_X/ST_Y with fallback to lat/lng columns.
 * monto is cast to text in SQL to preserve BigInt precision.
 */
export async function queryMapData(params: {
  comuna?: string;
  anio?: number;
  limit?: number;
}): Promise<{ data: MapPointResponse[]; total: number; dbTotal: number }> {
  const { comuna, anio, limit = 20000 } = params;

  const sql = getNeonDb();

  // Run data query and total count in parallel for performance
  const [rows, countRows] = await Promise.all([
    sql`
      SELECT
        r.id,
        COALESCE(ST_Y(r.geom), r.lat) as lat,
        COALESCE(ST_X(r.geom), r.lng) as lng,
        r.fojas, r.numero, r.anio, c.nombre AS cbr, r.predio, r.comuna, r.rol,
        r.fechaescritura,
        r."superficieTerreno", r."superficieConstruida", r.destino, r."montoUf",
        r.monto::text as monto
      FROM neon_mirror.referenciales r
      LEFT JOIN neon_mirror.conservadores c ON r."conservadorId" = c.id
      WHERE (COALESCE(ST_Y(r.geom), r.lat)) IS NOT NULL
        AND (COALESCE(ST_X(r.geom), r.lng)) IS NOT NULL
        AND COALESCE(ST_Y(r.geom), r.lat) BETWEEN -90 AND 90
        AND COALESCE(ST_X(r.geom), r.lng) BETWEEN -180 AND 180
        AND (${comuna ?? null}::text IS NULL OR LOWER(r.comuna) = LOWER(${comuna ?? null}))
        AND (${anio ?? null}::int IS NULL OR r.anio = ${anio ?? null})
      ORDER BY r.fechaescritura DESC
      LIMIT ${limit}
    `,
    sql`
      SELECT COUNT(*)::int as total
      FROM neon_mirror.referenciales
      WHERE (COALESCE(ST_Y(geom), lat)) IS NOT NULL
        AND (COALESCE(ST_X(geom), lng)) IS NOT NULL
        AND COALESCE(ST_Y(geom), lat) BETWEEN -90 AND 90
        AND COALESCE(ST_X(geom), lng) BETWEEN -180 AND 180
        AND (${comuna ?? null}::text IS NULL OR LOWER(comuna) = LOWER(${comuna ?? null}))
        AND (${anio ?? null}::int IS NULL OR anio = ${anio ?? null})
    `,
  ]);

  const validated = rows.map((row) => MapPointRowSchema.parse(row));
  const data = validated.map((r) => toResponsePoint(r));
  const dbTotal = (countRows[0]?.total as number) ?? 0;

  return { data, total: data.length, dbTotal };
}

/**
 * Query map data from Neon con filtros avanzados — uso exclusivo de la
 * API autenticada (`/api/referenciales/map-data`).
 *
 * Extiende `queryMapData` añadiendo:
 *   - `fechaDesde` / `fechaHasta`: rango sobre `fechaescritura`.
 *   - `montoMin` / `montoMax`: rango sobre `monto::bigint`.
 *   - `superficieTerrenoMin` / `superficieTerrenoMax`: rango sobre
 *     `superficieTerreno` (post split 2026-04-29). Records con NULL
 *     quedan fuera — la UI debe avisar de la cobertura ~66%.
 *   - `superficieConstruidaMin` / `superficieConstruidaMax`: idem para
 *     `superficieConstruida`.
 *   - `bbox`: [minLng, minLat, maxLng, maxLat] — filtra geométricamente
 *     vía `ST_MakeEnvelope` + `ST_Contains`, con fallback a comparación
 *     directa sobre `lat`/`lng` si `geom IS NULL` (manteniendo el patrón
 *     COALESCE del resto del módulo).
 *   - `q`: match parcial case-insensitive sobre `predio` o `rol`.
 *   - `includeRawMonto`: si true, cada punto incluye `montoRaw` (string
 *     numérico sin formato) para analíticas/export sin re-parseo.
 *
 * Todos los filtros son opcionales; el patrón `${value ?? null}::type IS
 * NULL OR …` permite dejarlos sin bindear en el template tag sin romper
 * el parsing del query.
 */
export async function queryMapDataExtended(params: {
  comuna?: string;
  anio?: number;
  limit?: number;
  offset?: number;
  fechaDesde?: Date;
  fechaHasta?: Date;
  montoMin?: number;
  montoMax?: number;
  superficieTerrenoMin?: number;
  superficieTerrenoMax?: number;
  superficieConstruidaMin?: number;
  superficieConstruidaMax?: number;
  q?: string;
  bbox?: [number, number, number, number];
  includeRawMonto?: boolean;
  includePII?: boolean;
}): Promise<{ data: MapPointResponse[]; total: number; dbTotal: number }> {
  const {
    comuna,
    anio,
    limit = 50000,
    offset = 0,
    fechaDesde,
    fechaHasta,
    montoMin,
    montoMax,
    superficieTerrenoMin,
    superficieTerrenoMax,
    superficieConstruidaMin,
    superficieConstruidaMax,
    q,
    bbox,
    includeRawMonto = false,
    includePII = false,
  } = params;

  const sql = getNeonDb();

  // Extraer bbox a 4 bindings individuales para que postgres.js los trate
  // como `float8` explícitos; el pattern `(${minLng ?? null}::float8 IS NULL …)`
  // desactiva la cláusula entera cuando bbox no viene.
  const minLng = bbox?.[0] ?? null;
  const minLat = bbox?.[1] ?? null;
  const maxLng = bbox?.[2] ?? null;
  const maxLat = bbox?.[3] ?? null;

  // `q` se usa con ILIKE → escapamos los comodines `%` y `_` para que
  // un input del usuario no arme una query de prefix/wildcard no deseada.
  const qPattern = q
    ? `%${q.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')}%`
    : null;

  const [rows, countRows] = await Promise.all([
    sql`
      SELECT
        r.id,
        COALESCE(ST_Y(r.geom), r.lat) as lat,
        COALESCE(ST_X(r.geom), r.lng) as lng,
        r.fojas, r.numero, r.anio, c.nombre AS cbr, r.predio, r.comuna, r.rol,
        r.fechaescritura,
        r."superficieTerreno", r."superficieConstruida", r.destino, r."montoUf",
        r.monto::text as monto
        ${includePII ? sql`, r.comprador, r.vendedor, r.observaciones` : sql``}
      FROM neon_mirror.referenciales r
      LEFT JOIN neon_mirror.conservadores c ON r."conservadorId" = c.id
      WHERE (COALESCE(ST_Y(r.geom), r.lat)) IS NOT NULL
        AND (COALESCE(ST_X(r.geom), r.lng)) IS NOT NULL
        AND COALESCE(ST_Y(r.geom), r.lat) BETWEEN -90 AND 90
        AND COALESCE(ST_X(r.geom), r.lng) BETWEEN -180 AND 180
        AND (${comuna ?? null}::text IS NULL OR LOWER(r.comuna) = LOWER(${comuna ?? null}))
        AND (${anio ?? null}::int IS NULL OR r.anio = ${anio ?? null})
        AND (${fechaDesde ?? null}::timestamp IS NULL OR r.fechaescritura >= ${fechaDesde ?? null})
        AND (${fechaHasta ?? null}::timestamp IS NULL OR r.fechaescritura <= ${fechaHasta ?? null})
        AND (${montoMin ?? null}::bigint IS NULL OR r.monto >= ${montoMin ?? null})
        AND (${montoMax ?? null}::bigint IS NULL OR r.monto <= ${montoMax ?? null})
        AND (${superficieTerrenoMin ?? null}::numeric IS NULL OR r."superficieTerreno" >= ${superficieTerrenoMin ?? null})
        AND (${superficieTerrenoMax ?? null}::numeric IS NULL OR r."superficieTerreno" <= ${superficieTerrenoMax ?? null})
        AND (${superficieConstruidaMin ?? null}::numeric IS NULL OR r."superficieConstruida" >= ${superficieConstruidaMin ?? null})
        AND (${superficieConstruidaMax ?? null}::numeric IS NULL OR r."superficieConstruida" <= ${superficieConstruidaMax ?? null})
        AND (
          ${qPattern}::text IS NULL
          OR r.predio ILIKE ${qPattern}
          OR r.rol ILIKE ${qPattern}
        )
        AND (
          ${minLng}::float8 IS NULL
          OR COALESCE(ST_X(r.geom), r.lng) BETWEEN ${minLng ?? null} AND ${maxLng ?? null}
        )
        AND (
          ${minLat}::float8 IS NULL
          OR COALESCE(ST_Y(r.geom), r.lat) BETWEEN ${minLat ?? null} AND ${maxLat ?? null}
        )
      ORDER BY r.fechaescritura DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `,
    sql`
      SELECT COUNT(*)::int as total
      FROM neon_mirror.referenciales
      WHERE (COALESCE(ST_Y(geom), lat)) IS NOT NULL
        AND (COALESCE(ST_X(geom), lng)) IS NOT NULL
        AND COALESCE(ST_Y(geom), lat) BETWEEN -90 AND 90
        AND COALESCE(ST_X(geom), lng) BETWEEN -180 AND 180
        AND (${comuna ?? null}::text IS NULL OR LOWER(comuna) = LOWER(${comuna ?? null}))
        AND (${anio ?? null}::int IS NULL OR anio = ${anio ?? null})
        AND (${fechaDesde ?? null}::timestamp IS NULL OR fechaescritura >= ${fechaDesde ?? null})
        AND (${fechaHasta ?? null}::timestamp IS NULL OR fechaescritura <= ${fechaHasta ?? null})
        AND (${montoMin ?? null}::bigint IS NULL OR monto >= ${montoMin ?? null})
        AND (${montoMax ?? null}::bigint IS NULL OR monto <= ${montoMax ?? null})
        AND (${superficieTerrenoMin ?? null}::numeric IS NULL OR "superficieTerreno" >= ${superficieTerrenoMin ?? null})
        AND (${superficieTerrenoMax ?? null}::numeric IS NULL OR "superficieTerreno" <= ${superficieTerrenoMax ?? null})
        AND (${superficieConstruidaMin ?? null}::numeric IS NULL OR "superficieConstruida" >= ${superficieConstruidaMin ?? null})
        AND (${superficieConstruidaMax ?? null}::numeric IS NULL OR "superficieConstruida" <= ${superficieConstruidaMax ?? null})
        AND (
          ${qPattern}::text IS NULL
          OR predio ILIKE ${qPattern}
          OR rol ILIKE ${qPattern}
        )
        AND (
          ${minLng}::float8 IS NULL
          OR COALESCE(ST_X(geom), lng) BETWEEN ${minLng ?? null} AND ${maxLng ?? null}
        )
        AND (
          ${minLat}::float8 IS NULL
          OR COALESCE(ST_Y(geom), lat) BETWEEN ${minLat ?? null} AND ${maxLat ?? null}
        )
    `,
  ]);

  const validated = rows.map((row) => MapPointRowSchema.parse(row));
  const data = validated.map((r) => toResponsePoint(r, { includeRawMonto, includePII }));
  const dbTotal = (countRows[0]?.total as number) ?? 0;

  return { data, total: data.length, dbTotal };
}

/**
 * Query distinct comunas with their record count.
 * Ordered by count descending for relevance.
 */
export async function queryComunas(): Promise<ComunaCount[]> {
  const sql = getNeonDb();
  const rows = await sql`
    SELECT comuna, COUNT(*)::int as count
    FROM neon_mirror.referenciales
    WHERE comuna IS NOT NULL
      AND comuna <> ''
      AND (COALESCE(ST_Y(geom), lat)) IS NOT NULL
      AND (COALESCE(ST_X(geom), lng)) IS NOT NULL
    GROUP BY comuna
    ORDER BY count DESC
  `;

  return rows.map((row) => ComunaCountSchema.parse(row));
}

export type ConservadorEntry = {
  id: string;
  nombre: string;
  direccion: string | null;
  comuna: string;
  region: string;
  telefono: string | null;
  email: string | null;
  sitioWeb: string | null;
  jurisdiccion: string[];
  transacciones: number;
};

/** Datos personales de una referencial curada. Solo para el endpoint admin por id. */
export type ReferencialPII = {
  id: string;
  comprador: string | null;
  vendedor: string | null;
  observaciones: string | null;
};

/**
 * Comprador, vendedor y observaciones de UNA referencial curada (id uuid).
 * Existe para que los datos personales nunca viajen en lote: el llamador debe
 * haber verificado el rol admin antes.
 */
export async function queryReferencialPII(id: string): Promise<ReferencialPII | null> {
  const sql = getNeonDb();
  const rows = await sql`
    SELECT r.id, r.comprador, r.vendedor, r.observaciones
    FROM neon_mirror.referenciales r
    WHERE r.id = ${id}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id as string,
    comprador: (row.comprador as string | null) ?? null,
    vendedor: (row.vendedor as string | null) ?? null,
    observaciones: (row.observaciones as string | null) ?? null,
  };
}

/**
 * Query conservadores directory from Neon with transaction counts joined from referenciales.
 * Ordered by transaction count desc, then alphabetically.
 */
async function queryConservadoresDirectoryUncached(): Promise<ConservadorEntry[]> {
  const sql = getNeonDb();
  const rows = await sql`
    SELECT
      c.id,
      c.nombre,
      c.direccion,
      c.comuna,
      c.region,
      c.telefono,
      c.email,
      c."sitioWeb"    AS "sitioWeb",
      c.jurisdiccion,
      COUNT(r.id)::int AS transacciones
    FROM neon_mirror.conservadores c
    LEFT JOIN neon_mirror.referenciales r ON r."conservadorId" = c.id
    GROUP BY c.id, c.nombre, c.direccion, c.comuna, c.region,
             c.telefono, c.email, c."sitioWeb", c.jurisdiccion
    ORDER BY transacciones DESC, c.nombre
  `;
  return rows.map((r) => ({
    id: r.id as string,
    nombre: r.nombre as string,
    direccion: r.direccion as string | null,
    comuna: r.comuna as string,
    region: r.region as string,
    telefono: r.telefono as string | null,
    email: r.email as string | null,
    sitioWeb: (r.sitioWeb as string | null) || null,
    jurisdiccion: (r.jurisdiccion as string[]) ?? [],
    transacciones: (r.transacciones as number) ?? 0,
  }));
}

/**
 * Directorio de CBR con caché de 24 h: el JOIN + COUNT sobre ~215k filas no
 * debe correr en cada visita (la ingesta cambia los conteos una vez al día).
 */
export const queryConservadoresDirectory = unstable_cache(
  queryConservadoresDirectoryUncached,
  ['conservadores-directory'],
  { revalidate: 86400 }
);

export type ComparableRow = {
  id: string;
  anio: number;
  /** null en las ventas que traen sólo el año (la mayoría de las del SII) */
  fechaescritura: Date | null;
  superficieTerreno: number | null;
  superficieConstruida: number | null;
  destino: string | null;
  montoUf: number | null;
  monto: string | null;
  predio: string | null;
  rol: string | null;
  fojas: string | null;
  numero: number | null;
  /** Distancia al punto buscado (km). Sólo en búsquedas por radio. */
  distanciaKm: number | null;
};

/**
 * Ventas candidatas para el motor de tasación (src/features/tasacion).
 *
 * Dos modos:
 *  - Por radio (`lat`/`lng`): ventas dentro de `radioKm`, ordenadas por
 *    distancia. No se restringe a la comuna: una venta a 300 m al otro lado
 *    del límite comunal es mejor comparable que una a 8 km en la misma comuna.
 *    Usa el índice GiST de `geom` con un bounding box.
 *  - Por comuna (sin coordenadas): ventas de la comuna, las más recientes.
 *
 * El filtro de superficie es amplio (1/3 a 3 veces) porque el motor homologa
 * por tamaño y pondera por parecido; aquí sólo se acota el volumen.
 * `segmento` separa casas (con terreno propio) de departamentos.
 */
export async function queryComparables(params: {
  comuna: string;
  destino: string;
  /** Superficie del inmueble en la unidad de comparación (m²) */
  superficieRef: number;
  unidad: 'terreno' | 'construida';
  segmento?: 'casa' | 'departamento' | null;
  anioDesde: number;
  limit?: number;
  lat?: number;
  lng?: number;
  radioKm?: number;
}): Promise<ComparableRow[]> {
  const {
    comuna,
    destino,
    superficieRef,
    unidad,
    segmento = null,
    anioDesde,
    limit = 300,
    lat,
    lng,
    radioKm = 5,
  } = params;

  const supMin = superficieRef / 3;
  const supMax = superficieRef * 3;
  const hasCoords = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);

  const sql = getNeonDb();

  const filtroSuperficie =
    unidad === 'terreno'
      ? sql`r."superficieTerreno" BETWEEN ${supMin} AND ${supMax}`
      : sql`r."superficieConstruida" BETWEEN ${supMin} AND ${supMax}`;

  const filtroSegmento =
    segmento === 'casa'
      ? sql`AND r."superficieTerreno" > 0 AND r."superficieConstruida" > 0`
      : segmento === 'departamento'
        ? sql`AND (r."superficieTerreno" IS NULL OR r."superficieTerreno" <= 0)`
        : sql``;

  const columnas = sql`
    r.id,
    r.anio,
    r.fechaescritura,
    r."superficieTerreno",
    r."superficieConstruida",
    r.destino,
    r."montoUf",
    r.monto::text AS monto,
    r.predio,
    r.rol,
    r.fojas,
    r.numero
  `;

  let rows;
  if (hasCoords) {
    const latRad = (lat! * Math.PI) / 180;
    const dLat = radioKm / 111.32;
    const dLng = radioKm / (111.32 * Math.max(0.1, Math.cos(latRad)));
    rows = await sql`
      SELECT * FROM (
        SELECT
          ${columnas},
          ST_DistanceSphere(r.geom, ST_SetSRID(ST_MakePoint(${lng!}::float8, ${lat!}::float8), 4326)) / 1000.0 AS distancia_km
        FROM neon_mirror.referenciales r
        WHERE r.geom && ST_MakeEnvelope(
            ${lng! - dLng}::float8, ${lat! - dLat}::float8,
            ${lng! + dLng}::float8, ${lat! + dLat}::float8, 4326)
          AND r.destino = ${destino}
          AND r."montoUf" > 0
          AND r.anio >= ${anioDesde}
          AND ${filtroSuperficie}
          ${filtroSegmento}
      ) c
      WHERE c.distancia_km <= ${radioKm}
      ORDER BY c.distancia_km
      LIMIT ${limit}
    `;
  } else {
    // Las ventas del SII traen sólo el año (fechaescritura nula). Se piden por
    // separado para que no copen el límite: hasta 2/3 con fecha, el resto sin
    // fecha. El cálculo les da menos peso cuando hay suficientes con fecha.
    const limiteConFecha = Math.round((limit * 2) / 3);
    const filtros = sql`
      LOWER(r.comuna) = LOWER(${comuna})
        AND r.destino = ${destino}
        AND r."montoUf" > 0
        AND r.anio >= ${anioDesde}
        AND ${filtroSuperficie}
        ${filtroSegmento}
    `;
    rows = await sql`
      (SELECT ${columnas}, NULL::float8 AS distancia_km
        FROM neon_mirror.referenciales r
        WHERE ${filtros} AND r.fechaescritura IS NOT NULL
        ORDER BY r.fechaescritura DESC, r.id
        LIMIT ${limiteConFecha})
      UNION ALL
      (SELECT ${columnas}, NULL::float8 AS distancia_km
        FROM neon_mirror.referenciales r
        WHERE ${filtros} AND r.fechaescritura IS NULL
        ORDER BY r.anio DESC, r.id
        LIMIT ${limit - limiteConFecha})
    `;
  }

  return rows.map((r) => ({
    id: r.id as string,
    anio: r.anio as number,
    fechaescritura: (r.fechaescritura as Date | null) ?? null,
    superficieTerreno: r.superficieTerreno as number | null,
    superficieConstruida: r.superficieConstruida as number | null,
    destino: r.destino as string | null,
    montoUf: r.montoUf as number | null,
    monto: r.monto as string | null,
    predio: r.predio as string | null,
    rol: r.rol as string | null,
    fojas: r.fojas as string | null,
    numero: r.numero as number | null,
    distanciaKm: r.distancia_km == null ? null : Number(r.distancia_km),
  }));
}

/**
 * Query aggregate stats for the referenciales dataset.
 */
export async function queryReferencialStats(): Promise<{
  totalReferenciales: number;
  lastUpdate: string;
}> {
  const sql = getNeonDb();
  const [stats] = await sql`
    SELECT
      COUNT(*)::int as total,
      MAX("updatedAt") as last_update
    FROM neon_mirror.referenciales
  `;

  return {
    totalReferenciales: stats.total ?? 0,
    lastUpdate: stats.last_update
      ? new Date(stats.last_update).toISOString()
      : new Date().toISOString(),
  };
}

// ── Catastro SII para la tasación ────────────────────────────────────────────

/**
 * Datos catastrales (SII) de un rol tal como quedaron en `referenciales`:
 * superficies y destino del ROL principal al momento de la venta registrada.
 * Sin montos ni partes: sólo lo que el SII publica del predio.
 */
export interface CatastroRow {
  comuna: string | null;
  rol: string | null;
  predio: string | null;
  destino: string | null;
  superficieTerreno: number | null;
  superficieConstruida: number | null;
  anio: number | null;
  lat: number | null;
  lng: number | null;
  distanciaM: number | null;
}

function toCatastroRow(r: Record<string, unknown>): CatastroRow {
  const num = (v: unknown) => (v == null ? null : Number(v));
  return {
    comuna: (r.comuna as string | null) ?? null,
    rol: (r.rol as string | null) ?? null,
    predio: (r.predio as string | null) ?? null,
    destino: (r.destino as string | null) ?? null,
    superficieTerreno: num(r.superficieTerreno),
    superficieConstruida: num(r.superficieConstruida),
    anio: num(r.anio),
    lat: num(r.lat),
    lng: num(r.lng),
    distanciaM: num(r.distancia_m),
  };
}

function columnasCatastro(sql: ReturnType<typeof getNeonDb>) {
  return sql`
    r.comuna, r.rol, r.predio, r.destino,
    r."superficieTerreno", r."superficieConstruida", r.anio,
    COALESCE(ST_Y(r.geom), r.lat) AS lat, COALESCE(ST_X(r.geom), r.lng) AS lng
  `;
}

/** Registros de un rol en una comuna, del más reciente al más antiguo. */
export async function queryCatastroPorRol(comuna: string, rol: string): Promise<CatastroRow[]> {
  const sql = getNeonDb();
  const rows = await sql`
    SELECT ${columnasCatastro(sql)}, NULL::float8 AS distancia_m
    FROM neon_mirror.referenciales r
    WHERE LOWER(r.comuna) = LOWER(${comuna}) AND r.rol = ${rol}
    ORDER BY r.fechaescritura DESC NULLS LAST
    LIMIT 20
  `;
  return rows.map(toCatastroRow);
}

/**
 * Registros cuya dirección SII (`predio`) contiene alguna palabra de la calle
 * seguida del número. `palabras` y `numero` llegan normalizados (A-Z, 0-9),
 * así que pueden ir dentro de la expresión regular sin escapar.
 */
export async function queryCatastroPorDireccion(
  comuna: string,
  palabras: string[],
  numero: string
): Promise<CatastroRow[]> {
  const validas = palabras.filter((p) => /^[A-Z0-9]+$/.test(p)).slice(0, 5);
  if (validas.length === 0 || !/^[0-9]+$/.test(numero)) return [];
  const patron = `\\m(${validas.join('|')}).*\\m${numero}\\M`;
  const sql = getNeonDb();
  const rows = await sql`
    SELECT ${columnasCatastro(sql)}, NULL::float8 AS distancia_m
    FROM neon_mirror.referenciales r
    WHERE LOWER(r.comuna) = LOWER(${comuna})
      AND translate(upper(r.predio), 'ÁÉÍÓÚÜÑ', 'AEIOUUN') ~ ${patron}
    ORDER BY r.fechaescritura DESC NULLS LAST
    LIMIT 200
  `;
  return rows.map(toCatastroRow);
}

/** Registros con coordenada a menos de `radioM` metros del punto, del más cercano al más lejano. */
export async function queryCatastroCercano(
  lat: number,
  lng: number,
  radioM = 60,
  limite = 200
): Promise<CatastroRow[]> {
  const sql = getNeonDb();
  const dLat = radioM / 111_320;
  const dLng = radioM / (111_320 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
  const rows = await sql`
    SELECT * FROM (
      SELECT ${columnasCatastro(sql)},
        ST_DistanceSphere(r.geom, ST_SetSRID(ST_MakePoint(${lng}::float8, ${lat}::float8), 4326)) AS distancia_m,
        r.fechaescritura
      FROM neon_mirror.referenciales r
      WHERE r.geom && ST_MakeEnvelope(
          ${lng - dLng}::float8, ${lat - dLat}::float8,
          ${lng + dLng}::float8, ${lat + dLat}::float8, 4326)
    ) c
    WHERE c.distancia_m <= ${radioM}
    ORDER BY c.distancia_m, c.fechaescritura DESC NULLS LAST
    LIMIT ${limite}
  `;
  return rows.map(toCatastroRow);
}
