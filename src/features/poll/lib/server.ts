import { createHash } from 'crypto';
import type { NextRequest } from 'next/server';
import prisma from '@/shared/lib/prisma';
import {
  POLL_CLOSES_AT,
  isPollClosed,
  type PollChoice,
  type PollResults,
} from '../config';

export const VOTER_COOKIE = 'inmogrid_voter';
export const VOTER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readVoterId(request: NextRequest): string | null {
  const v = request.cookies.get(VOTER_COOKIE)?.value;
  return v && UUID_RE.test(v) ? v : null;
}

export function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
}

let warnedSalt = false;
export function hashIp(ip: string): string {
  let salt = process.env.POLL_IP_SALT;
  if (!salt) {
    if (!warnedSalt) {
      console.warn('[poll] POLL_IP_SALT no configurada — usando sal por defecto');
      warnedSalt = true;
    }
    salt = 'inmogrid-poll-default-salt';
  }
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

/** Busca el voto de este visitante: por cuenta si hay sesión, si no por cookie. */
export async function findMyVote(slug: string, voterId: string | null, userId: string | null) {
  const or: Array<{ voterId: string } | { userId: string }> = [];
  if (userId) or.push({ userId });
  if (voterId) or.push({ voterId });
  if (or.length === 0) return null;

  const rows = await prisma.sitePollVote.findMany({
    where: { pollSlug: slug, OR: or },
    select: { id: true, choice: true, userId: true, comment: true, contact: true },
  });
  // Preferimos la fila de la cuenta si existe (puede haber una anónima previa del mismo navegador).
  return rows.find((r) => userId && r.userId === userId) ?? rows[0] ?? null;
}

export async function getPollResults(
  slug: string,
  voterId: string | null,
  userId: string | null,
): Promise<PollResults> {
  const [all, verified, mine] = await Promise.all([
    prisma.sitePollVote.groupBy({
      by: ['choice'],
      where: { pollSlug: slug },
      _count: { _all: true },
    }),
    prisma.sitePollVote.groupBy({
      by: ['choice'],
      where: { pollSlug: slug, userId: { not: null } },
      _count: { _all: true },
    }),
    findMyVote(slug, voterId, userId),
  ]);

  const count = (rows: typeof all, choice: PollChoice) =>
    rows.find((r) => r.choice === choice)?._count._all ?? 0;

  const yes = count(all, 'yes');
  const no = count(all, 'no');

  return {
    yes,
    no,
    total: yes + no,
    verified: { yes: count(verified, 'yes'), no: count(verified, 'no') },
    closesAt: POLL_CLOSES_AT.toISOString(),
    isClosed: isPollClosed(),
    myVote: (mine?.choice as PollChoice | undefined) ?? null,
    myCommentSent: Boolean(mine?.comment || mine?.contact),
  };
}
