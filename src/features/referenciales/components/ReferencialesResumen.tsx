'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import type { Resumen } from '../lib/tiles/resumen';

interface Props {
  resumen: Resumen | null;
  /** Total del manifiesto (vale aunque el resumen no haya llegado). */
  total: number;
}

const ufFmt = (n: number | null, dec = 0) =>
  n == null ? '—' : `${n.toLocaleString('es-CL', { maximumFractionDigits: dec })} UF`;

/**
 * Estadísticas del conjunto completo desde `resumen-<token>.json` del SIG
 * (modo teselas). Son del universo entero, no de los filtros activos; el
 * mapa ya no carga filas, así que no hay muestra sobre la cual calcular.
 */
export default function ReferencialesResumen({ resumen, total }: Props) {
  const top = (resumen?.comunas ?? []).slice(0, 8);
  const Metric = ({ label, value, note }: { label: string; value: string; note?: string }) => (
    <div className="rounded-lg border border-gray-200 bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-lg font-semibold text-gray-900">{value}</div>
      {note && <div className="mt-0.5 text-[10px] text-gray-400">{note}</div>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Metric label="Transacciones" value={total.toLocaleString('es-CL')} />
        <Metric
          label="Comunas con datos"
          value={resumen ? resumen.comunas.length.toLocaleString('es-CL') : '—'}
        />
        <Metric label="Monto mediano" value={ufFmt(resumen?.medianaUf ?? null)} />
        <Metric label="Mediana UF/m²" value={ufFmt(resumen?.medianaUfM2 ?? null, 2)} />
      </div>
      <p className="text-[11px] leading-snug text-gray-500">
        Estadísticas de todo el conjunto
        {resumen?.minAnio != null && resumen.maxAnio != null
          ? ` (${resumen.minAnio}–${resumen.maxAnio})`
          : ''}
        ; no cambian con los filtros del mapa. La mediana UF/m² abarca todos
        los destinos y varía mucho entre ellos (casas, terrenos agrícolas,
        estacionamientos).
      </p>

      {top.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-card p-4">
          <div className="text-sm font-medium text-gray-900 mb-2">Top comunas</div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis type="number" fontSize={11} tickFormatter={(v: number) => v.toLocaleString('es-CL')} />
                <YAxis type="category" dataKey="comuna" width={100} fontSize={11} />
                <Tooltip formatter={(v: number) => v.toLocaleString('es-CL')} />
                <Bar dataKey="count" fill="#eab308" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
