import { useEffect, useState } from 'react';
import { fetchExportes, fetchTilesManifest, teselasHabilitadas, type Exportes, type TilesManifest } from '../lib/tiles/manifest';
import { fetchResumen, type Resumen } from '../lib/tiles/resumen';

/**
 * Lee `tiles.json` del SIG una vez por montaje.
 *
 * - `pendiente`: leyendo el manifiesto.
 * - `activa`: hay manifiesto válido; el mapa usa el `.pmtiles`.
 * - `fallo`: `tiles.json` no responde o es inválido (p. ej. el bucket R2 aún no
 *   permite el origen de inmogrid, o el interruptor de entorno está apagado):
 *   el mapa vuelve al modo por API.
 */
export type EstadoTeselas = 'pendiente' | 'activa' | 'fallo';

export function useTilesManifest(): {
  estado: EstadoTeselas;
  manifest: TilesManifest | null;
  resumen: Resumen | null;
  exportes: Exportes | null;
} {
  const [estado, setEstado] = useState<EstadoTeselas>(() => (teselasHabilitadas() ? 'pendiente' : 'fallo'));
  const [manifest, setManifest] = useState<TilesManifest | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [exportes, setExportes] = useState<Exportes | null>(null);

  // Una sola vez por montaje: si dependiera de `estado`, al pasar a `activa` la
  // limpieza abortaría la descarga del resumen que acaba de empezar.
  useEffect(() => {
    if (!teselasHabilitadas()) return;
    const ctrl = new AbortController();
    fetchTilesManifest(ctrl.signal).then((m) => {
      if (ctrl.signal.aborted) return;
      if (!m) return setEstado('fallo');
      setManifest(m);
      setEstado('activa');
      fetchResumen(m, ctrl.signal).then((r) => {
        if (!ctrl.signal.aborted) setResumen(r);
      });
      fetchExportes(ctrl.signal).then((x) => {
        if (!ctrl.signal.aborted) setExportes(x);
      });
    });
    return () => ctrl.abort();
  }, []);

  return { estado, manifest, resumen, exportes };
}
