import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getUser, getProfile, isAdminRole } from '@/shared/lib/supabase/auth';
import { queryReferencialPII } from '@/shared/lib/queries/referenciales';

const IdSchema = z.string().uuid();
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/referenciales/[id]
 *
 * Datos personales (comprador, vendedor) y observaciones de UNA referencial
 * curada. Es lo que abre «Ver datos completos» en la ficha del mapa: así los
 * datos personales nunca viajan en lote ni dentro del `.pmtiles` público.
 *
 *   - 401 sin sesión; 403 si el rol no es admin/superadmin (los demás roles no
 *     ven datos personales: enmascararlos no les sirve de nada).
 *   - 404 si el id no es un uuid (p. ej. `s-123`, venta del SII sin ficha
 *     privada) o no existe.
 *   - Siempre `no-store`.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user?.id) {
    return NextResponse.json({ success: false, error: 'No autenticado' }, { status: 401, headers: NO_STORE });
  }
  const profile = await getProfile(user.id);
  if (!isAdminRole(profile?.role)) {
    return NextResponse.json({ success: false, error: 'Requiere rol admin' }, { status: 403, headers: NO_STORE });
  }

  const parsed = IdSchema.safeParse((await params).id);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'No encontrado' }, { status: 404, headers: NO_STORE });
  }

  try {
    const row = await queryReferencialPII(parsed.data);
    if (!row) {
      return NextResponse.json({ success: false, error: 'No encontrado' }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json(
      {
        success: true,
        data: {
          id: row.id,
          ...(row.comprador && { comprador: row.comprador }),
          ...(row.vendedor && { vendedor: row.vendedor }),
          ...(row.observaciones && { observaciones: row.observaciones }),
        },
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('[API auth] /api/referenciales/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500, headers: NO_STORE });
  }
}
