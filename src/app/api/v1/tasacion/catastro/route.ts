import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { corsHeaders, handleOptions } from '@/shared/lib/cors';
import { applyRateLimit } from '@/shared/lib/ratelimit';
import { buscarCatastro } from '@/features/tasacion/lib/catastro-servicio';
import { queryCatastroCercano } from '@/shared/lib/queries/referenciales';

export async function OPTIONS() {
  return handleOptions();
}

const coord = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === null || v === undefined || v === '' ? undefined : Number(v)),
    z.number().min(min).max(max).optional()
  );

const QuerySchema = z
  .object({
    comuna: z.string().min(2).max(100).optional(),
    direccion: z.string().min(3).max(200).optional(),
    rol: z.string().max(20).optional(),
    lat: coord(-56, -17),
    lng: coord(-110, -66),
  })
  .refine((q) => (q.lat != null && q.lng != null) || (q.comuna && (q.direccion || q.rol)), {
    message: 'Indica comuna y dirección o rol, o una ubicación (lat, lng)',
  });

/**
 * Busca un predio en el catastro SII disponible (superficies y destino del
 * rol registrados en las ventas de `referenciales`) para completar el
 * formulario de tasación. No entrega montos, fechas exactas ni partes.
 *
 * GET /api/v1/tasacion/catastro?comuna=Valdivia&direccion=Lynch 940 dpto 32
 * GET /api/v1/tasacion/catastro?comuna=Valdivia&rol=31-94
 * GET /api/v1/tasacion/catastro?lat=-39.81&lng=-73.24
 */
export async function GET(request: NextRequest) {
  try {
    const rl = await applyRateLimit(request);
    if (rl?.response?.status === 429) return rl.response;
    const rlHeaders = rl?.headers ?? {};

    const sp = request.nextUrl.searchParams;
    const parsed = QuerySchema.safeParse({
      comuna: sp.get('comuna') || undefined,
      direccion: sp.get('direccion') || undefined,
      rol: sp.get('rol') || undefined,
      lat: sp.get('lat'),
      lng: sp.get('lng'),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Parámetros inválidos', details: parsed.error.issues },
        { status: 400, headers: corsHeaders() }
      );
    }

    const data = await buscarCatastro(parsed.data);

    // Sin predio en el punto: al menos sugerir la comuna con la venta más cercana (hasta 3 km)
    let comunaSugerida: string | undefined;
    const { lat, lng } = parsed.data;
    if (lat != null && lng != null) {
      comunaSugerida = data.predio?.comuna ?? data.candidatos[0]?.comuna;
      if (!comunaSugerida) {
        const [cercana] = await queryCatastroCercano(lat, lng, 3000, 1);
        comunaSugerida = cercana?.comuna ?? undefined;
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: { ...data, ...(comunaSugerida && { comunaSugerida }) },
        meta: {
          fuente:
            'Catastro del SII registrado en las ventas de inmogrid (rol principal). Cubre los roles que se han vendido.',
        },
      },
      { status: 200, headers: { ...corsHeaders(), ...rlHeaders } }
    );
  } catch (err) {
    console.error('[api/v1/tasacion/catastro]', err);
    return NextResponse.json(
      { success: false, error: 'Error interno' },
      { status: 500, headers: corsHeaders() }
    );
  }
}
