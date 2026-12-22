/** @jest-environment node */
import { NextRequest } from 'next/server';
import { GET } from './route';

const exchange = jest.fn();
const single = jest.fn();
jest.mock('@/shared/lib/prisma', () => ({ prisma: { auditLog: { create: jest.fn() } } }));
jest.mock('@/shared/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession: exchange },
    from: () => ({
      select: () => ({ eq: () => ({ single, maybeSingle: async () => ({ data: null }) }) }),
      insert: async () => ({ error: null }),
    }),
  }),
}));

const O = 'https://www.inmogrid.cl';
const call = (query: string, cookie?: string) =>
  GET(
    new NextRequest(`${O}/auth/callback${query}`, {
      headers: cookie ? { cookie: `inmogrid-login-next=${encodeURIComponent(cookie)}` } : {},
    })
  );

describe('/auth/callback: destino después del login', () => {
  beforeEach(() => {
    delete process.env.N8N_LOGIN_WEBHOOK_URL;
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    exchange.mockResolvedValue({ data: { user: { id: 'u', email: 'a@b.cl' } }, error: null });
    single.mockResolvedValue({ data: { id: 'u' } });
  });

  it('vuelve a la página guardada y borra la cookie', async () => {
    const res = await call('?code=x', '/referenciales/tabla?q=a&page=2#fila');
    expect(res.headers.get('location')).toBe(`${O}/referenciales/tabla?q=a&page=2#fila`);
    expect(res.headers.get('set-cookie')).toMatch(/inmogrid-login-next=;.*Path=\/auth\/callback/);
  });
  it('sin página guardada va a la portada', async () =>
    expect((await call('?code=x')).headers.get('location')).toBe(`${O}/`));
  it('ignora un destino externo', async () =>
    expect((await call('?code=x', '//evil.com')).headers.get('location')).toBe(`${O}/`));
  it('el primer login sigue yendo a completar el perfil', async () => {
    single.mockResolvedValue({ data: null });
    expect((await call('?code=x', '/directorio')).headers.get('location')).toBe(`${O}/perfil?welcome=1`);
  });
  it('si falla, conserva el destino para reintentar', async () =>
    expect((await call('', '/directorio')).headers.get('location')).toBe(
      `${O}/auth/login?next=%2Fdirectorio&error=auth_failed`
    ));
});
