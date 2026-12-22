'use client';

import { DESTINO_LABELS } from '../lib/destino';
import type { PredioCatastro } from '../lib/catastro';
import type { RespuestaCatastro } from '../hooks/useCatastro';

interface Props {
  busqueda: RespuestaCatastro | null;
  cargando: boolean;
  elegido: PredioCatastro | null;
  destinoFormulario: string;
  onElegir: (p: PredioCatastro) => void;
  onCambiar: () => void;
  onUsarDestino: (destino: string) => void;
}

const m2 = (v: number | null) => (v ? `${v.toLocaleString('es-CL')} m²` : null);

function resumen(p: PredioCatastro): string {
  const partes = [
    m2(p.superficieTerreno) && `terreno ${m2(p.superficieTerreno)}`,
    m2(p.superficieConstruida) && `construida ${m2(p.superficieConstruida)}`,
  ].filter(Boolean);
  return partes.join(' · ');
}

export function CatastroAviso({
  busqueda,
  cargando,
  elegido,
  destinoFormulario,
  onElegir,
  onCambiar,
  onUsarDestino,
}: Props) {
  if (cargando) {
    return <p className="text-xs text-muted-foreground">Buscando el predio en el catastro del SII…</p>;
  }
  if (!busqueda && !elegido) return null;

  if (elegido) {
    const destinoDistinto =
      elegido.destino && elegido.destino !== destinoFormulario && DESTINO_LABELS[elegido.destino];
    return (
      <div className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs space-y-1">
        <p className="font-medium text-foreground">
          Catastro SII: rol {elegido.rol}, {elegido.direccion}
        </p>
        <p className="text-muted-foreground">
          {resumen(elegido)}. Si dejas una superficie en blanco, se usa la del SII
          {elegido.anio ? ` (registrada en la venta de ${elegido.anio})` : ''}. Si la propiedad
          tiene ampliaciones, escribe la superficie real.
        </p>
        {destinoDistinto && (
          <button
            type="button"
            className="underline text-primary"
            onClick={() => onUsarDestino(elegido.destino!)}
          >
            El SII lo registra como {DESTINO_LABELS[elegido.destino!]}: usar ese tipo
          </button>
        )}
        {busqueda && busqueda.candidatos.length > 1 && (
          <button type="button" className="block underline text-muted-foreground" onClick={onCambiar}>
            No es esta: ver las otras {busqueda.candidatos.length - 1}
          </button>
        )}
      </div>
    );
  }

  if (!busqueda) return null;

  if (busqueda.estado !== 'ninguno' && busqueda.candidatos.length > 0) {
    return (
      <div className="rounded-md border px-3 py-2 text-xs space-y-2">
        <p className="text-foreground">
          {busqueda.candidatos.length === 1
            ? 'En el catastro del SII hay una propiedad cerca. ¿Es la tuya?'
            : `En el catastro del SII hay ${busqueda.candidatos.length} propiedades aquí. Elige la tuya:`}
        </p>
        <ul className="max-h-56 overflow-y-auto divide-y">
          {busqueda.candidatos.map((p) => (
            <li key={`${p.comuna}-${p.rol}`}>
              <button
                type="button"
                onClick={() => onElegir(p)}
                className="w-full text-left py-1.5 hover:bg-muted/60 rounded px-1"
              >
                <span className="font-medium">{p.direccion}</span>
                <span className="text-muted-foreground">
                  {' '}· rol {p.rol} · {resumen(p)}
                  {p.distanciaM != null ? ` · a ${Math.round(p.distanciaM)} m` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <p className="text-xs text-muted-foreground">
      No encontramos esta propiedad en el catastro del SII que tenemos (cubre los roles que se han
      vendido). Escribe las superficies.
    </p>
  );
}
