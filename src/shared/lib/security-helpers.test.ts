/** @jest-environment node */
import { safeNextPath } from './safe-redirect';
import { serializeJsonLd } from './seo/jsonld';
import { errorResponse, UserInputError } from './api-error';

const ORIGIN = 'https://www.inmogrid.cl';

describe('safeNextPath', () => {
  it.each(['/foro/nuevo', '/foro/x?a=1#c'])('conserva la ruta interna %s', (p) => {
    expect(safeNextPath(p, ORIGIN)).toBe(p);
  });

  it.each([null, '', '@evil.com', '.evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com', 'javascript:alert(1)'])(
    'descarta %p',
    (p) => {
      expect(safeNextPath(p, ORIGIN)).toBe('/');
    },
  );
});

describe('serializeJsonLd', () => {
  it('no permite cerrar el <script> y conserva el dato', () => {
    const data = { name: '</script><script>alert(1)</script>\u2028&' };
    const out = serializeJsonLd(data);
    expect(out).not.toMatch(/[<>&\u2028]/);
    expect(JSON.parse(out)).toEqual(data);
  });
});

describe('errorResponse', () => {
  it('oculta errores internos', async () => {
    const res = errorResponse(new Error('relation "x" does not exist'), 'Error');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Error' });
  });

  it('muestra errores de entrada con 400', async () => {
    const res = errorResponse(new UserInputError('Vacío'), 'Error');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Vacío' });
  });
});
