// API privada para gestionar el perfil del usuario autenticado
// GET /api/users/profile - Obtiene perfil completo del usuario
// PUT /api/users/profile - Actualiza perfil del usuario

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/shared/lib/prisma';
import { getUser } from '@/shared/lib/supabase/auth';
import { profileUpdateSchema } from '@/shared/lib/schemas/profile';

export async function GET(_request: NextRequest) {
  try {
    const authUser = await getUser();

    if (!authUser?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const profile = await prisma.profile.findUnique({
      where: { id: authUser.id },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        username: true,
        bio: true,
        tagline: true,
        coverImageUrl: true,
        location: true,
        identityTags: true,
        profession: true,
        company: true,
        phone: true,
        contactEmail: true,
        region: true,
        commune: true,
        address: true,
        website: true,
        linkedin: true,
        isPublicProfile: true,
        showContact: true,
        externalLinks: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!profile) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('[API Profile GET Error]:', error);
    return NextResponse.json({ error: 'Error al obtener perfil' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authUser = await getUser();

    if (!authUser?.id) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const body = await request.json();
    const validation = profileUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Datos inválidos',
          details: validation.error.issues.map(err => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }

    const updatedProfile = await prisma.profile.update({
      where: { id: authUser.id },
      data: validation.data,
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        username: true,
        bio: true,
        tagline: true,
        coverImageUrl: true,
        location: true,
        identityTags: true,
        profession: true,
        company: true,
        phone: true,
        contactEmail: true,
        region: true,
        commune: true,
        address: true,
        website: true,
        linkedin: true,
        isPublicProfile: true,
        showContact: true,
        externalLinks: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      profile: updatedProfile,
      message: 'Perfil actualizado correctamente',
    });
  } catch (error) {
    console.error('[API Profile PUT Error]:', error);

    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'P2002') {
        return NextResponse.json({ error: 'Ya existe un usuario con esos datos' }, { status: 409 });
      }
      if (error.code === 'P2025') {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
      }
    }

    return NextResponse.json({ error: 'Error al actualizar perfil' }, { status: 500 });
  }
}
