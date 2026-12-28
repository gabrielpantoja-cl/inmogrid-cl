/** @jest-environment node */
import { queryMapData, queryMapDataExtended } from './referenciales';

const FILA = {
  id: 'a', lat: -39.8, lng: -73.2, comuna: 'Valdivia', monto: '1000',
  observaciones: 'Texto que cita a una parte', comprador: 'Persona Uno', vendedor: 'Persona Dos',
};
const consultas: string[] = [];

jest.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }));
jest.mock('@/shared/lib/neon', () => ({
  // Imita el template tag de postgres.js: los fragmentos anidados se expanden al texto.
  getNeonDb: () => (s: TemplateStringsArray, ...v: unknown[]) => {
    const texto = s.reduce((acc, parte, i) => {
      const valor = v[i - 1] as { texto?: string } | null | undefined;
      return acc + (valor?.texto ?? '?') + parte;
    });
    consultas.push(texto);
    const filas = /COUNT/.test(texto) ? [{ total: 1 }] : [FILA];
    return Object.assign(Promise.resolve(filas), { texto });
  },
}));

const PII = ['observaciones', 'comprador', 'vendedor'];

describe('datos personales en las consultas de mapa', () => {
  beforeEach(() => { consultas.length = 0; });

  it('la API pública no selecciona ni devuelve observaciones, comprador ni vendedor', async () => {
    const { data } = await queryMapData({});
    for (const campo of PII) {
      expect(consultas.join()).not.toContain(campo);
      expect(data[0]).not.toHaveProperty(campo);
    }
  });

  it('la consulta extendida sólo los trae con includePII', async () => {
    const sin = await queryMapDataExtended({});
    for (const campo of PII) {
      expect(consultas.join()).not.toContain(campo);
      expect(sin.data[0]).not.toHaveProperty(campo);
    }
    const con = await queryMapDataExtended({ includePII: true });
    for (const campo of PII) {
      expect(consultas.join()).toContain(campo);
      expect(con.data[0]).toHaveProperty(campo);
    }
  });
});
