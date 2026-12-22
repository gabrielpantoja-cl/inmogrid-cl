import { loginPath, safeNextPath } from './safe-redirect';

const ORIGIN = 'https://www.inmogrid.cl';

describe('safeNextPath', () => {
  it.each(['/foro/nuevo', '/directorio?tab=conservadores', '/foro/hilo#comentarios'])('conserva %s', (p) =>
    expect(safeNextPath(p, ORIGIN)).toBe(p)
  );
  it.each([
    null, '', 'foro', '@evil.com', 'https://evil.com', '//evil.com', '/\\evil.com', '/.//evil.com', '/x/..//evil.com',
  ])('rechaza el destino externo o inválido %p', (p) => expect(safeNextPath(p, ORIGIN)).toBe('/'));
  it.each(['/auth/login', '/auth/callback?code=x', '/login', '/api/posts'])('evita bucles con %s', (p) =>
    expect(safeNextPath(p, ORIGIN)).toBe('/')
  );
  it('no confunde perfiles que empiezan igual', () => expect(safeNextPath('/authentico', ORIGIN)).toBe('/authentico'));
});

describe('loginPath', () => {
  it('codifica la ruta de origen', () =>
    expect(loginPath('/referenciales/tabla?q=a&page=2')).toBe(
      '/auth/login?next=%2Freferenciales%2Ftabla%3Fq%3Da%26page%3D2'
    ));
  it('omite next para la portada o un destino inválido', () => {
    expect(loginPath('/')).toBe('/auth/login');
    expect(loginPath('//evil.com')).toBe('/auth/login');
    expect(loginPath(null)).toBe('/auth/login');
  });
});
