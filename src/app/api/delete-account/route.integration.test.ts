/**
 * @jest-environment node
 *
 * Ejecuta la transacción real: un mock no detecta columnas ni tablas que no
 * existen. Se omite si falta DELETE_ACCOUNT_TEST_DATABASE_URL. Para correrla,
 * con una base local vacía (nunca producción):
 *
 *   psql "$URL" -v ON_ERROR_STOP=1 -f src/app/api/delete-account/__fixtures__/schema.sql
 *   DELETE_ACCOUNT_TEST_DATABASE_URL="$URL" npm test -- delete-account
 */
import { NextRequest } from 'next/server';
import type { PrismaClient } from '@prisma/client';

const USER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';

jest.mock('@/shared/lib/supabase/auth', () => ({
  getUser: jest.fn().mockResolvedValue({
    id: '00000000-0000-4000-8000-000000000001',
    email: 'test@example.com',
  }),
}));

const url = process.env.DELETE_ACCOUNT_TEST_DATABASE_URL;
const describeWithDb = url ? describe : describe.skip;

describeWithDb('DELETE /api/delete-account contra Postgres', () => {
  let db: PrismaClient;

  beforeAll(async () => {
    if (!['localhost', '127.0.0.1'].includes(new URL(url!).hostname)) {
      throw new Error('Esta prueba borra datos: solo corre contra una base local');
    }
    process.env.DATABASE_URL = url;
    db = (await import('@/shared/lib/prisma')).prisma;
  });

  afterAll(async () => {
    await db?.$disconnect();
  });

  it('borra la cuenta de quien revisó aportes sin borrar los aportes ajenos', async () => {
    await db.$executeRaw`DELETE FROM auth.users WHERE id = ${OTHER}::uuid`;
    for (const id of [USER, OTHER]) {
      await db.$executeRaw`INSERT INTO auth.users VALUES (${id}::uuid)`;
      await db.$executeRaw`INSERT INTO public.profiles VALUES (${id}::uuid)`;
    }
    await db.$executeRaw`INSERT INTO public.posts VALUES (${USER}::uuid)`;
    await db.$executeRaw`INSERT INTO public.professional_profiles VALUES (${USER}::uuid)`;
    await db.$executeRaw`INSERT INTO public.connections VALUES (${OTHER}::uuid, ${USER}::uuid)`;
    await db.$executeRaw`INSERT INTO public.audit_logs VALUES (${USER}::uuid)`;
    await db.$executeRaw`INSERT INTO public.events VALUES (${USER}::uuid)`;
    await db.$executeRaw`INSERT INTO public.contributions VALUES (${USER}::uuid, NULL)`;
    await db.$executeRaw`INSERT INTO public.contributions VALUES (${OTHER}::uuid, ${USER}::uuid)`;

    const { DELETE } = await import('./route');
    const response = await DELETE(
      new NextRequest('http://localhost/api/delete-account', {
        method: 'DELETE',
        body: JSON.stringify({ confirmation: 'test@example.com' }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await db.$queryRaw`SELECT id::text FROM auth.users`).toEqual([{ id: OTHER }]);
    expect(
      await db.$queryRaw`SELECT user_id::text, reviewer_id::text FROM public.contributions`,
    ).toEqual([{ user_id: OTHER, reviewer_id: null }]);
  });
});
