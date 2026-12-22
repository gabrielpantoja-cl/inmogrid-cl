'use client';

import { useCallback, useRef, useState } from 'react';
import type { BusquedaCatastro } from '../lib/catastro';

export type RespuestaCatastro = BusquedaCatastro & { comunaSugerida?: string };

export interface ParametrosCatastro {
  comuna?: string;
  direccion?: string;
  rol?: string;
  lat?: number;
  lng?: number;
}

/** Consulta el catastro SII disponible; ignora respuestas de búsquedas ya reemplazadas. */
export function useCatastro() {
  const [busqueda, setBusqueda] = useState<RespuestaCatastro | null>(null);
  const [cargando, setCargando] = useState(false);
  const ultima = useRef(0);

  const buscar = useCallback(async (p: ParametrosCatastro): Promise<RespuestaCatastro | null> => {
    const id = ++ultima.current;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    setCargando(true);
    try {
      const res = await fetch(`/api/v1/tasacion/catastro?${qs.toString()}`);
      const json = await res.json();
      if (id !== ultima.current) return null;
      const data: RespuestaCatastro | null = res.ok && json.success ? json.data : null;
      setBusqueda(data);
      return data;
    } catch {
      if (id === ultima.current) setBusqueda(null);
      return null;
    } finally {
      if (id === ultima.current) setCargando(false);
    }
  }, []);

  const limpiar = useCallback(() => {
    ultima.current++;
    setBusqueda(null);
    setCargando(false);
  }, []);

  return { busqueda, cargando, buscar, limpiar, setBusqueda };
}
