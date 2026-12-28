'use client';

import type { ComparableUsado } from '../lib/types';

interface Props {
  comparables: ComparableUsado[];
}

function formatUf(v: number) {
  return v.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatUfM2(v: number) {
  return v.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatM2(v: number | null) {
  return v ? v.toLocaleString('es-CL', { maximumFractionDigits: 0 }) : '—';
}

function formatKm(v: number | null) {
  if (v == null) return '—';
  return v < 1
    ? `${Math.round(v * 1000).toLocaleString('es-CL')} m`
    : `${v.toLocaleString('es-CL', { maximumFractionDigits: 1 })} km`;
}

export default function ComparablesTable({ comparables }: Props) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-xs">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Fecha</th>
            <th className="px-3 py-2 text-right font-medium">Distancia</th>
            <th className="px-3 py-2 text-right font-medium">Construida m²</th>
            <th className="px-3 py-2 text-right font-medium">Terreno m²</th>
            <th className="px-3 py-2 text-right font-medium">Monto (UF)</th>
            <th className="px-3 py-2 text-right font-medium">UF/m²</th>
            <th className="px-3 py-2 text-right font-medium" title="UF/m² llevado a la superficie del inmueble tasado y a la fecha de hoy">
              UF/m² ajustado
            </th>
            <th className="px-3 py-2 text-right font-medium" title="Influencia de la venta en el resultado (100 = la más parecida)">
              Peso
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {comparables.slice(0, 20).map((c, i) => (
            <tr key={`${c.fecha}-${c.montoUf}-${i}`} className="hover:bg-muted/30">
              <td className="px-3 py-2 whitespace-nowrap">
                {c.fecha}
                {c.tipoFecha === 'inscripcion' && (
                  <span
                    className="ml-1 text-muted-foreground"
                    title="Fecha de inscripción en el Conservador; no se conoce la de escritura"
                  >
                    (inscr.)
                  </span>
                )}
                {c.ventasAgrupadas > 1 && (
                  <span
                    className="ml-1 text-muted-foreground"
                    title="Unidades vendidas el mismo día al mismo precio, contadas como una sola venta"
                  >
                    (×{c.ventasAgrupadas})
                  </span>
                )}
              </td>
              <td className="px-3 py-2 text-right">{formatKm(c.distanciaKm)}</td>
              <td className="px-3 py-2 text-right">{formatM2(c.superficieConstruida)}</td>
              <td className="px-3 py-2 text-right">{formatM2(c.superficieTerreno)}</td>
              <td className="px-3 py-2 text-right">{formatUf(c.montoUf)}</td>
              <td className="px-3 py-2 text-right">{formatUfM2(c.ufM2)}</td>
              <td className="px-3 py-2 text-right font-medium">{formatUfM2(c.ufM2Homologado)}</td>
              <td className="px-3 py-2 text-right text-muted-foreground">{c.peso}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {comparables.length > 20 && (
        <p className="px-3 py-2 text-center text-xs text-muted-foreground">
          Mostrando 20 de {comparables.length} comparables
        </p>
      )}
    </div>
  );
}
