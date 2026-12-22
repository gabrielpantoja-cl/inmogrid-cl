import { renderToStaticMarkup } from 'react-dom/server.node';
import { prisma } from '@/shared/lib/prisma';
import { getUser } from '@/shared/lib/supabase/auth';
import ProfilePage, { generateMetadata } from './page';

jest.mock('@/shared/lib/prisma', () => ({
  prisma: { profile: { findUnique: jest.fn() }, forumThread: { findMany: jest.fn().mockResolvedValue([]) } },
}));
jest.mock('@/shared/lib/supabase/auth', () => ({ getUser: jest.fn() }));
jest.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));
jest.mock('./OwnerForumTabs', () => ({ __esModule: true, default: () => null }));
jest.mock('@/shared/components/layout/profile/ProfileHero', () => ({ __esModule: true, default: () => null }));

const PHONE = '+56 9 1111 2222';
const EMAIL = 'contacto@ejemplo.cl';
const LINKEDIN = 'https://linkedin.com/in/ejemplo';
const find = prisma.profile.findUnique as unknown as jest.Mock;

function setup(row: { isPublicProfile?: boolean; showContact?: boolean }, viewerId: string | null) {
  const db: Record<string, unknown> = {
    id: 'duena', username: 'ejemplo', fullName: 'Ana Ejemplo', identityTags: [], createdAt: new Date(0),
    phone: PHONE, contactEmail: EMAIL, linkedin: LINKEDIN, isPublicProfile: true, showContact: false, ...row,
  };
  find.mockImplementation(async ({ select }: { select: Record<string, true> }) =>
    Object.fromEntries(Object.keys(select).map((k) => [k, db[k] ?? null]))
  );
  (getUser as jest.Mock).mockResolvedValue(viewerId ? { id: viewerId } : null);
}
const props = { params: Promise.resolve({ username: 'ejemplo' }), searchParams: Promise.resolve({}) };
const html = async () => renderToStaticMarkup(await ProfilePage(props));
const selected = () => find.mock.calls.flatMap(([arg]) => Object.keys(arg.select));

describe('perfil público: contacto y visibilidad', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sin permiso no muestra ni consulta el contacto, aunque haya sesión', async () => {
    setup({ showContact: false }, 'otra');
    const out = await html();
    for (const v of [PHONE, EMAIL, LINKEDIN]) expect(out).not.toContain(v);
    expect(selected()).not.toContain('phone');
  });

  it('con permiso y sin sesión muestra LinkedIn, pero no consulta teléfono ni email', async () => {
    setup({ showContact: true }, null);
    const out = await html();
    expect(out).toContain(LINKEDIN);
    expect(out).toContain('Inicia sesión para ver el contacto');
    expect(selected()).not.toContain('phone');
    expect(selected()).not.toContain('contactEmail');
  });

  it('con permiso y sesión muestra todo', async () => {
    setup({ showContact: true }, 'otra');
    const out = await html();
    for (const v of [PHONE, EMAIL, LINKEDIN]) expect(out).toContain(v);
  });

  it('un perfil oculto es 404 para el resto y no filtra el nombre en los metadatos', async () => {
    setup({ isPublicProfile: false }, 'otra');
    await expect(html()).rejects.toThrow('NOT_FOUND');
    expect(JSON.stringify(await generateMetadata(props))).not.toContain('Ana');
  });

  it('la dueña ve su perfil oculto con un aviso', async () => {
    setup({ isPublicProfile: false }, 'duena');
    expect(await html()).toContain('Tu perfil está oculto');
  });
});
