/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { DELETE } from './route';
import { prisma } from '@/shared/lib/prisma';

jest.mock('@/shared/lib/supabase/auth', () => ({
  getUser: jest.fn().mockResolvedValue({
    id: '00000000-0000-4000-8000-000000000001',
    email: 'test@example.com',
  }),
}));

jest.mock('@/shared/lib/prisma', () => ({
  prisma: {
    $executeRaw: jest.fn((sql: TemplateStringsArray) => sql.join('?').replace(/\s+/g, ' ').trim()),
    $transaction: jest.fn().mockResolvedValue([]),
  },
}));

const request = (confirmation: string) =>
  new NextRequest('http://localhost/api/delete-account', {
    method: 'DELETE',
    body: JSON.stringify({ confirmation }),
  });

const statements = () => jest.mocked(prisma.$transaction).mock.calls[0][0] as unknown as string[];

describe('DELETE /api/delete-account', () => {
  it('usa una sola transacción, libera reviewer_id y borra auth.users al final', async () => {
    const response = await DELETE(request('test@example.com'));

    expect(response.status).toBe(200);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    const sql = statements();
    expect(sql).toContain('DELETE FROM public.posts WHERE user_id = ?::uuid');
    expect(sql).toContain('UPDATE public.contributions SET reviewer_id = NULL WHERE reviewer_id = ?::uuid');
    expect(sql.at(-1)).toBe('DELETE FROM auth.users WHERE id = ?::uuid');
    expect(sql.join(' ')).not.toMatch(/author_id|chat_messages/);
  });

  it('no borra nada si la confirmación no coincide', async () => {
    const response = await DELETE(request('otro@example.com'));

    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
