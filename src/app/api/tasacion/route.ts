import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getUser } from '@/shared/lib/supabase/auth';
import prisma from '@/shared/lib/prisma';
import { tasarInmueble, completarConCatastro } from '@/features/tasacion/lib/servicio';
import { definirSegmento } from '@/features/tasacion/lib/calculator';

const AppraisalInputSchema = z.object({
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

export async function GET(request: NextRequest) {
  try {
    const user = await getUser();
    if (!user?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = 10;

    const [items, total] = await Promise.all([
      prisma.appraisal.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: (page - 1) * limit,
      }),
      prisma.appraisal.count({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({ data: items, total, page, limit });
  } catch (err) {
    console.error('[api/tasacion GET]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getUser();
    if (!user?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = AppraisalInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parámetros inválidos', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { input, catastro, busqueda } = await completarConCatastro(parsed.data);
    if (!definirSegmento(input)) {
      return NextResponse.json(
        {
          error:
            busqueda?.estado === 'varios'
              ? 'Falta la superficie: hay varias propiedades en esa dirección en el catastro del SII'
              : 'Falta la superficie necesaria para este tipo de propiedad',
        },
        { status: 400 }
      );
    }

    const { resultado, comparablesEncontrados } = await tasarInmueble(input);

    if (!resultado) {
      return NextResponse.json(
        { error: 'Sin comparables suficientes', comparablesEncontrados },
        { status: 422 }
      );
    }

    const appraisal = await prisma.appraisal.create({
      data: {
        userId: user.id,
        comuna: input.comuna,
        destino: input.destino,
        direccion: input.direccion,
        superficieTerreno: input.superficieTerreno,
        superficieConstruida: input.superficieConstruida,
        anoConstruccion: input.anoConstruccion,
        estadoConservacion: input.estadoConservacion,
        calidad: input.calidad,
        disposicion: input.disposicion,
        valorEstimadoUf: resultado.valorEstimadoUf,
        valorMinUf: resultado.valorMinUf,
        valorMaxUf: resultado.valorMaxUf,
        medianaMercadoUfM2: resultado.medianaMercadoUfM2,
        comparablesUsados: resultado.comparablesUsados,
        nivelConfianza: resultado.nivelConfianza,
        status: 'completed',
      },
    });

    return NextResponse.json({
      id: appraisal.id,
      resultado,
      ...(catastro && { catastro }),
    }, { status: 201 });
  } catch (err) {
    console.error('[api/tasacion POST]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
