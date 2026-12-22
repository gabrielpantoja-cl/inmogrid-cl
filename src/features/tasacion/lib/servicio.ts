import { queryComparables } from '@/shared/lib/queries/referenciales';
import { calcularTasacion, definirSegmento } from './calculator';
import type { AppraisalInput, AppraisalResult } from './types';
import { buscarCatastro } from './catastro-servicio';
import { completarSuperficies, type BusquedaCatastro, type DatoCatastroUsado } from './catastro';

/** Años hacia atrás que se consideran (los recientes pesan más). */
const ANIOS_VENTANA = 4;
/** Con menos comparables que esto en el radio, se prueba con toda la comuna. */
const MIN_COMPARABLES_RADIO = 5;

/** Tipos de resultado de Nominatim que no ubican una dirección, sólo un área. */
const TIPOS_IMPRECISOS = new Set([
  'country',
  'state',
  'region',
  'province',
  'county',
  'municipality',
  'city',
  'town',
  'administrative',
]);

export interface Geocodificacion {
  lat: number;
  lng: number;
  /** true si el resultado ubica la calle o el inmueble; false si sólo la ciudad o comuna */
  preciso: boolean;
}

/**
 * Geocodifica en Chile con Nominatim (OpenStreetMap). Devuelve null si no hay
 * resultados o el servicio no responde.
 */
export async function geocodeChile(query: string): Promise<Geocodificacion | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=cl&limit=1&accept-language=es`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'inmogrid.cl/1.0 (tasacion)' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const r = data[0];
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const tipo = String(r.addresstype ?? r.type ?? '');
    return { lat, lng, preciso: !TIPOS_IMPRECISOS.has(tipo) };
  } catch {
    return null;
  }
}

export interface ResultadoServicio {
  resultado: AppraisalResult | null;
  /** Punto para el mapa del informe (dirección o centro de la comuna) */
  geocode?: { lat: number; lng: number; label: string; preciso: boolean };
  comparablesEncontrados: number;
}

/**
 * Busca ventas comparables y calcula la tasación.
 *
 * Si la dirección se ubica con precisión, busca en un radio alrededor del
 * inmueble (sin importar límites comunales) y pondera por distancia. Si no hay
 * dirección, no se ubica o hay muy pocas ventas en el radio, usa la comuna.
 */
export async function tasarInmueble(input: AppraisalInput): Promise<ResultadoServicio> {
  const seg = definirSegmento(input);
  if (!seg) return { resultado: null, comparablesEncontrados: 0 };

  const anioDesde = new Date().getFullYear() - ANIOS_VENTANA;
  const base = {
    comuna: input.comuna,
    destino: input.destino,
    superficieRef: seg.superficie,
    unidad: seg.perfil.unidad,
    segmento: seg.perfil.filtro,
    anioDesde,
  } as const;

  let geocode: ResultadoServicio['geocode'];
  if (input.lat != null && input.lng != null) {
    geocode = {
      lat: input.lat,
      lng: input.lng,
      preciso: true,
      label: input.direccion ?? 'Ubicación marcada en el mapa',
    };
  } else if (input.direccion) {
    const g = await geocodeChile(`${input.direccion}, ${input.comuna}, Chile`);
    if (g) geocode = { ...g, label: input.direccion };
  }

  let resultado: AppraisalResult | null = null;
  let encontrados = 0;

  if (geocode?.preciso) {
    const filas = await queryComparables({
      ...base,
      lat: geocode.lat,
      lng: geocode.lng,
      radioKm: seg.perfil.radioMaxKm,
    });
    encontrados = filas.length;
    resultado = calcularTasacion(input, filas, { modo: 'radio' });
  }

  if (!resultado || resultado.comparablesUsados < MIN_COMPARABLES_RADIO) {
    const filas = await queryComparables(base);
    const porComuna = calcularTasacion(input, filas, { modo: 'comuna' });
    if (porComuna && (!resultado || porComuna.comparablesUsados > resultado.comparablesUsados)) {
      resultado = porComuna;
      encontrados = filas.length;
    } else if (!resultado) {
      encontrados = Math.max(encontrados, filas.length);
    }
  }

  // Punto para el mapa: si la dirección no se ubicó con precisión, centro de la comuna
  if (!geocode || !geocode.preciso) {
    const g = await geocodeChile(`${input.comuna}, Chile`);
    if (g) geocode = { ...g, preciso: false, label: `Centro referencial de ${input.comuna}` };
  }

  return { resultado, geocode, comparablesEncontrados: encontrados };
}

export interface InputConCatastro {
  input: AppraisalInput;
  /** Dato del SII usado para completar superficies en blanco (null si no se usó) */
  catastro: DatoCatastroUsado | null;
  busqueda: BusquedaCatastro | null;
}

/**
 * Si la persona dejó alguna superficie en blanco y dio rol, dirección o
 * ubicación, busca el predio en el catastro SII y completa sólo lo que falta.
 * Las superficies que escribió la persona no se tocan.
 */
export async function completarConCatastro(input: AppraisalInput): Promise<InputConCatastro> {
  const faltaAlguna = !(input.superficieTerreno! > 0) || !(input.superficieConstruida! > 0);
  const hayPista = !!(input.rol || input.direccion || (input.lat != null && input.lng != null));
  if (!faltaAlguna || !hayPista) return { input, catastro: null, busqueda: null };

  let busqueda: BusquedaCatastro;
  try {
    busqueda = await buscarCatastro(input);
  } catch (err) {
    console.error('[tasacion/catastro]', err);
    return { input, catastro: null, busqueda: null };
  }
  if (busqueda.estado !== 'unico' || !busqueda.predio) return { input, catastro: null, busqueda };

  const { input: completo, dato } = completarSuperficies(input, busqueda.predio);
  return { input: completo, catastro: dato.completados.length ? dato : null, busqueda };
}
