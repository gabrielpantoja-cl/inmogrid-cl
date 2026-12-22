// app/api/users/verify/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/shared/lib/prisma';
import { getUser } from '@/shared/lib/supabase/auth';

export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const username: unknown = body?.username;

  if (typeof username !== 'string' || !username) {
    return NextResponse.json({ error: 'Username is required' }, { status: 400 });
  }

  try {
    const profile = await prisma.profile.findUnique({
      where: { username },
      select: { id: true, username: true, fullName: true, isPublicProfile: true },
    });

    if (!profile?.isPublicProfile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ profile }, { status: 200 });
  } catch (error) {
    console.error('Error verifying user:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
