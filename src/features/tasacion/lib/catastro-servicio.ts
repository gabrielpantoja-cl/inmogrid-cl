import {
  queryCatastroCercano,
  queryCatastroPorDireccion,
  queryCatastroPorRol,
} from '@/shared/lib/queries/referenciales';
import {
  SIN_RESULTADO,
  normalizarRol,
  parsearDireccion,
  resolverPorDireccion,
  resolverPorRol,
  resolverPorUbicacion,
  type BusquedaCatastro,
} from './catastro';

/** Radio en que se buscan predios alrededor de una ubicación (m). */
const RADIO_UBICACION_M = 60;

export interface ConsultaCatastro {
  comuna?: string;
  direccion?: string;
  rol?: string;
  lat?: number;
  lng?: number;
}

/**
 * Busca el predio en el catastro SII disponible. Prioridad: rol (exacto),
 * luego ubicación (punto en el mapa), luego dirección.
 */
export async function buscarCatastro(q: ConsultaCatastro): Promise<BusquedaCatastro> {
  const rol = normalizarRol(q.rol);
  if (rol && q.comuna) {
    const r = resolverPorRol(await queryCatastroPorRol(q.comuna, rol));
    if (r.estado !== 'ninguno') return r;
  }

  if (q.lat != null && q.lng != null && Number.isFinite(q.lat) && Number.isFinite(q.lng)) {
    const r = resolverPorUbicacion(await queryCatastroCercano(q.lat, q.lng, RADIO_UBICACION_M));
    if (r.estado !== 'ninguno') return r;
  }

  const dir = parsearDireccion(q.direccion);
  if (dir && q.comuna) {
    return resolverPorDireccion(await queryCatastroPorDireccion(q.comuna, dir.palabras, dir.numero), dir);
  }

  return SIN_RESULTADO;
}
