import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import { TransaccionesLayer } from '../lib/tiles/layer';
import type { TilesManifest } from '../lib/tiles/manifest';
import type { OpcionesFicha } from '../lib/tiles/popup';

const DEBOUNCE_FILTRO_MS = 180;

/**
 * Monta la capa de teselas en el mapa de react-leaflet. Los filtros (`qs`) se
 * aplican en el navegador con un debounce de 180 ms: el canvas se repinta por
 * CPU y un campo numérico dispara muchos cambios seguidos.
 */
export function useTransaccionesLayer({
  manifest,
  qs,
  ficha,
  onAviso,
}: {
  manifest: TilesManifest;
  qs: string;
  ficha: OpcionesFicha;
  onAviso?: (texto: string | null) => void;
}): void {
  const map = useMap();
  const capaRef = useRef<TransaccionesLayer | null>(null);
  const qsRef = useRef(qs);
  const avisoRef = useRef(onAviso);

  useEffect(() => {
    qsRef.current = qs;
    avisoRef.current = onAviso;
  });

  useEffect(() => {
    const capa = new TransaccionesLayer(manifest);
    capa.setFiltro(qsRef.current);
    capa.onAviso = (t) => avisoRef.current?.(t);
    capa.addTo(map);
    capaRef.current = capa;
    return () => {
      map.removeLayer(capa);
      capaRef.current = null;
    };
  }, [map, manifest]);

  useEffect(() => {
    const capa = capaRef.current;
    if (!capa) return;
    const t = window.setTimeout(() => capa.setFiltro(qs), DEBOUNCE_FILTRO_MS);
    return () => window.clearTimeout(t);
  }, [qs, manifest]);

  useEffect(() => {
    if (capaRef.current) capaRef.current.ficha = ficha;
  }, [ficha, manifest]);
}
