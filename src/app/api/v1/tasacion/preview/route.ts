import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { corsHeaders, handleOptions } from '@/shared/lib/cors';
import { applyRateLimit } from '@/shared/lib/ratelimit';
import { tasarInmueble, completarConCatastro } from '@/features/tasacion/lib/servicio';
import { definirSegmento } from '@/features/tasacion/lib/calculator';

export async function OPTIONS() {
  return handleOptions();
}

const PreviewSchema = z.object({
  comuna: z.string().min(2).max(100),
  destino: z.enum(['H', 'W', 'C', 'O', 'Z', 'L', 'I', 'A', 'B', 'F']),
  direccion: z.string().max(200).optional(),
  rol: z.string().max(20).optional(),
  lat: z.number().min(-56).max(-17).optional(),
  lng: z.number().min(-110).max(-66).optional(),
  superficieTerreno: z.number().positive().max(1_000_000).optional(),
  superficieConstruida: z.number().positive().max(100_000).optional(),
  anoConstruccion: z.number().min(1900).max(new Date().getFullYear()).optional(),
  estadoConservacion: z.enum([
    'STATE_1', 'STATE_1_5', 'STATE_2', 'STATE_2_5', 'STATE_3',
    'STATE_3_5', 'STATE_4', 'STATE_4_5', 'STATE_5',
  ]).optional(),
  calidad: z.enum(['ECONOMIC', 'MEDIUM', 'GOOD', 'VERY_GOOD', 'EXCELLENT']).optional(),
  disposicion: z.enum(['FRONT', 'CORNER', 'LATERAL', 'INTERNAL']).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rl = await applyRateLimit(request);
    if (rl?.response?.status === 429) return rl.response;
    const rlHeaders = rl?.headers ?? {};

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, error: 'Body inválido' },
        { status: 400, headers: corsHeaders() }
      );
    }

    const parsed = PreviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Parámetros inválidos', details: parsed.error.issues },
        { status: 400, headers: corsHeaders() }
      );
    }

    const { input, catastro, busqueda } = await completarConCatastro(parsed.data);

    if (!definirSegmento(input)) {
      const falta =
        input.destino === 'H'
          ? 'Indica la superficie construida (y el terreno si es casa)'
          : ['W', 'A', 'B', 'F'].includes(input.destino)
            ? 'Indica la superficie del terreno'
            : 'Indica la superficie construida';
      const pista =
        busqueda?.estado === 'varios'
          ? ' En el catastro del SII hay varias propiedades en esa dirección: elige la tuya en el formulario o agrega el departamento.'
          : busqueda
            ? ' No encontramos esta propiedad en el catastro del SII.'
            : '';
      return NextResponse.json(
        { success: false, error: `${falta}.${pista}`.replace('..', '.') },
        { status: 400, headers: corsHeaders() }
      );
    }

    const { resultado, geocode, comparablesEncontrados } = await tasarInmueble(input);

    if (!resultado) {
      return NextResponse.json(
        {
          success: false,
          error: 'Sin comparables suficientes',
          details: {
            comparablesEncontrados,
            sugerencia:
              'No encontramos suficientes ventas parecidas en esta zona en los últimos 4 años. Revisa las superficies, prueba con una dirección más precisa o con una comuna vecina.',
          },
        },
        { status: 422, headers: { ...corsHeaders(), ...rlHeaders } }
      );
    }

    // Versión sanitizada de comparables para el preview anónimo:
    // incluimos fojas, numero, anio, fecha, superficies, monto — sin PII (predio, rol).
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const comparablesSanitizados = resultado.comparables.map(({ id, predio, rol, ...c }) => c);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { comparables: _comps, ...resumenSinComps } = resultado;

    return NextResponse.json(
      {
        success: true,
        data: {
          ...resumenSinComps,
          comparablesUsados: resultado.comparablesUsados,
          comparables: comparablesSanitizados,
          ...(catastro && { catastro }),
          ...(geocode && { lat: geocode.lat, lng: geocode.lng, geocodeLabel: geocode.label }),
        },
        meta: {
          nota: 'Estimación referencial basada en transacciones reales del Conservador de Bienes Raíces. No reemplaza un peritaje profesional.',
          ...(geocode && { geocode: { lat: geocode.lat, lng: geocode.lng, preciso: geocode.preciso, label: geocode.label } }),
        },
      },
      { status: 200, headers: { ...corsHeaders(), ...rlHeaders } }
    );
  } catch (err) {
    console.error('[api/v1/tasacion/preview]', err);
    return NextResponse.json(
      { success: false, error: 'Error interno' },
      { status: 500, headers: corsHeaders() }
    );
  }
}
