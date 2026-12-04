import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/shared/lib/prisma';
import { getUser } from '@/shared/lib/supabase/auth';
import { checkPollRateLimit } from '@/shared/lib/ratelimit';
import { POLL_SLUG, isPollClosed } from '@/features/poll/config';

const COMMENT_SEPARATOR = '\n\n---\n\n';
/** Tope del texto acumulado en DB (varios mensajes de 1000). Debe calzar con el CHECK del SQL. */
const COMMENT_STORED_MAX = 5000;
import { CommentInputSchema, VoteInputSchema } from '@/features/poll/lib/schemas';
import {
  VOTER_COOKIE,
  VOTER_COOKIE_MAX_AGE,
  clientIp,
  findMyVote,
  getPollResults,
  hashIp,
  readVoterId,
} from '@/features/poll/lib/server';

/**
 * Encuesta pública de continuidad del sitio.
 *
 * GET   → conteos agregados + voto propio (por cookie / sesión). Nunca expone
 *         IDs, comentarios ni contactos.
 * POST  → { choice } vota o cambia el voto (un voto por navegador y por cuenta).
 * PATCH → { comment?, contact? } comentario privado, requiere haber votado.
 *         Mensajes sucesivos se concatenan.
 */

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

const NO_STORE = { 'Cache-Control': 'no-store' };

async function resolveSlug(params: Params['params']): Promise<string | null> {
  const { slug } = await params;
  return slug === POLL_SLUG ? slug : null;
}

function withVoterCookie(res: NextResponse, voterId: string): NextResponse {
  res.cookies.set(VOTER_COOKIE, voterId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: VOTER_COOKIE_MAX_AGE,
    path: '/',
  });
  return res;
}

export async function GET(request: NextRequest, { params }: Params) {
  const slug = await resolveSlug(params);
  if (!slug) return NextResponse.json({ error: 'Encuesta no encontrada' }, { status: 404 });

  try {
    const user = await getUser();
    const results = await getPollResults(slug, readVoterId(request), user?.id ?? null);
    return NextResponse.json(results, { headers: NO_STORE });
  } catch (err) {
    console.error('[api/public/poll GET]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  const slug = await resolveSlug(params);
  if (!slug) return NextResponse.json({ error: 'Encuesta no encontrada' }, { status: 404 });
  if (isPollClosed()) {
    return NextResponse.json({ error: 'La votación ya cerró' }, { status: 410 });
  }

  const body = await request.json().catch(() => null);
  const parsed = VoteInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parámetros inválidos', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const ip = clientIp(request);
  const limited = await checkPollRateLimit(ip);
  if (limited) return limited;

  const voterId = readVoterId(request) ?? randomUUID();

  try {
    const user = await getUser();
    const userId = user?.id ?? null;

    // Honeypot lleno → respondemos como si nada, sin guardar.
    if (!parsed.data.website) {
      const existing = await findMyVote(slug, voterId, userId);
      const data = {
        choice: parsed.data.choice,
        ipHash: hashIp(ip),
        ...(userId && { userId }),
      };
      try {
        if (existing) {
          await prisma.sitePollVote.update({ where: { id: existing.id }, data });
        } else {
          await prisma.sitePollVote.create({ data: { ...data, pollSlug: slug, voterId } });
        }
      } catch (err) {
        // P2003: la cuenta aún no tiene fila en profiles → guardamos como anónimo.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
          const anon = { choice: parsed.data.choice, ipHash: hashIp(ip) };
          if (existing) {
            await prisma.sitePollVote.update({ where: { id: existing.id }, data: anon });
          } else {
            await prisma.sitePollVote.create({ data: { ...anon, pollSlug: slug, voterId } });
          }
        } else if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          return NextResponse.json({ error: 'Voto duplicado' }, { status: 409 });
        } else {
          throw err;
        }
      }
    }

    const results = await getPollResults(slug, voterId, userId);
    return withVoterCookie(NextResponse.json(results, { headers: NO_STORE }), voterId);
  } catch (err) {
    console.error('[api/public/poll POST]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const slug = await resolveSlug(params);
  if (!slug) return NextResponse.json({ error: 'Encuesta no encontrada' }, { status: 404 });

  const body = await request.json().catch(() => null);
  const parsed = CommentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parámetros inválidos', details: parsed.error.issues },
      { status: 400 },
    );
  }

  const limited = await checkPollRateLimit(clientIp(request));
  if (limited) return limited;

  try {
    const user = await getUser();
    const mine = await findMyVote(slug, readVoterId(request), user?.id ?? null);
    if (!mine) {
      return NextResponse.json({ error: 'Primero debes votar' }, { status: 403 });
    }

    if (!parsed.data.website) {
      // Un segundo mensaje se agrega al anterior (no lo pisa); el contacto
      // solo se reemplaza si viene uno nuevo.
      const { comment, contact } = parsed.data;
      const merged =
        comment && mine.comment ? `${mine.comment}${COMMENT_SEPARATOR}${comment}` : comment ?? mine.comment;
      if (merged && merged.length > COMMENT_STORED_MAX) {
        return NextResponse.json(
          { error: 'Ya enviaste varios mensajes; alcanzaste el límite.' },
          { status: 400 },
        );
      }
      await prisma.sitePollVote.update({
        where: { id: mine.id },
        data: { comment: merged, contact: contact ?? mine.contact },
      });
    }

    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error('[api/public/poll PATCH]', err);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
