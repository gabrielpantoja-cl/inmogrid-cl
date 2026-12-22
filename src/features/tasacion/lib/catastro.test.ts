import {
  agruparPorRol,
  completarSuperficies,
  normalizarRol,
  parsearDireccion,
  resolverPorDireccion,
  resolverPorUbicacion,
} from './catastro';
import type { CatastroRow } from '@/shared/lib/queries/referenciales';
import type { AppraisalInput } from './types';

const fila = (o: Partial<CatastroRow>): CatastroRow => ({
  comuna: 'Valdivia',
  rol: '1-1',
  predio: 'CALLE 1',
  destino: 'H',
  superficieTerreno: null,
  superficieConstruida: null,
  anio: 2022,
  lat: -39.81,
  lng: -73.24,
  distanciaM: null,
  ...o,
});

describe('normalizarRol', () => {
  it.each([
    ['970-18', '970-18'],
    ['970 18', '970-18'],
    ['00970-00018', '970-18'],
    ['970/18', '970-18'],
  ])('%s → %s', (a, b) => expect(normalizarRol(a)).toBe(b));
  it('rechaza lo que no es rol', () => {
    expect(normalizarRol('Lynch 940')).toBeNull();
    expect(normalizarRol('')).toBeNull();
  });
});

describe('parsearDireccion', () => {
  it('calle, número y depto', () => {
    expect(parsearDireccion('Av. Providencia 1234, depto 501')).toEqual({
      calle: 'PROVIDENCIA',
      palabras: ['PROVIDENCIA'],
      numero: '1234',
      unidad: '501',
    });
  });
  it('quita tildes y palabras genéricas', () => {
    expect(parsearDireccion('General Lagos 1885')).toMatchObject({ calle: 'LAGOS', numero: '1885', unidad: null });
    expect(parsearDireccion('Errázuriz 1623')).toMatchObject({ calle: 'ERRAZURIZ', numero: '1623', unidad: null });
    expect(parsearDireccion('Alejandro Flores 1780')?.palabras).toEqual(['ALEJANDRO', 'FLORES']);
  });
  it('unidad sin palabra clave', () => {
    expect(parsearDireccion('Lynch 940 32')?.unidad).toBe('32');
  });
  it('no confunde "Las Casas" con una unidad', () => {
    expect(parsearDireccion('Las Casas 123')).toMatchObject({ calle: 'CASAS', numero: '123', unidad: null });
  });
  it('unidad con letra de torre', () => {
    expect(parsearDireccion('Lynch 940 dpto D 32')?.unidad).toBe('D32');
    expect(parsearDireccion('Los Álamos 1121 depto 505 A')?.unidad).toBe('505A');
  });
  it('null sin número o sin palabra distintiva', () => {
    expect(parsearDireccion('Providencia')).toBeNull();
    expect(parsearDireccion('Pasaje 8 576')).toBeNull();
  });
});

describe('agruparPorRol', () => {
  it('toma la fila más reciente y completa superficies faltantes con las anteriores', () => {
    const g = agruparPorRol([
      fila({ rol: '94-15', superficieConstruida: 232 }),
      fila({ rol: '94-15', superficieTerreno: 193, superficieConstruida: 200 }),
    ]);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ superficieTerreno: 193, superficieConstruida: 232 });
  });
  it('descarta roles compuestos y roles sin superficies', () => {
    expect(agruparPorRol([fila({ rol: '1025-87; 1025-88', superficieTerreno: 10 }), fila({ rol: '5-5' })])).toEqual([]);
  });
});

describe('resolverPorDireccion', () => {
  const edificio = [
    fila({ rol: '31-94', predio: 'LYNCH 940 DPTO D 32', superficieConstruida: 56 }),
    fila({ rol: '31-95', predio: 'LYNCH 940 DPTO D 41', superficieConstruida: 70 }),
  ];
  it('elige el depto con letra de torre', () => {
    const r = resolverPorDireccion(edificio, parsearDireccion('Lynch 940 depto D41')!);
    expect(r.predio?.rol).toBe('31-95');
  });
  it('elige el depto indicado', () => {
    const r = resolverPorDireccion(edificio, parsearDireccion('Lynch 940 depto 32')!);
    expect(r.estado).toBe('unico');
    expect(r.predio?.rol).toBe('31-94');
  });
  it('sin depto en un edificio pide elegir', () => {
    const r = resolverPorDireccion(edificio, parsearDireccion('Lynch 940')!);
    expect(r.estado).toBe('varios');
    expect(r.candidatos).toHaveLength(2);
  });
  it('sin unidad prefiere la casa frente a la bodega del mismo número', () => {
    const r = resolverPorDireccion(
      [
        fila({ rol: '233-97', predio: 'ERRAZURIZ 1623 BD 14', superficieConstruida: 2 }),
        fila({ rol: '233-10', predio: 'ERRAZURIZ 1623', superficieTerreno: 300, superficieConstruida: 120 }),
      ],
      parsearDireccion('Errázuriz 1623')!
    );
    expect(r.predio?.rol).toBe('233-10');
  });
});

describe('resolverPorUbicacion', () => {
  it('toma el predio más cercano si está a menos de 30 m y no comparte punto', () => {
    const r = resolverPorUbicacion([
      fila({ rol: '1-1', distanciaM: 8, superficieTerreno: 300 }),
      fila({ rol: '1-2', distanciaM: 25, superficieTerreno: 280 }),
    ]);
    expect(r.estado).toBe('unico');
    expect(r.predio?.rol).toBe('1-1');
    expect(r.candidatos).toHaveLength(2);
  });
  it('un edificio (varias unidades en el mismo punto) pide elegir', () => {
    const r = resolverPorUbicacion([
      fila({ rol: '1-1', distanciaM: 10, superficieConstruida: 50 }),
      fila({ rol: '1-2', distanciaM: 10, superficieConstruida: 60 }),
    ]);
    expect(r.estado).toBe('varios');
  });
  it('lejos del pin no elige por su cuenta', () => {
    expect(resolverPorUbicacion([fila({ distanciaM: 50, superficieTerreno: 300 })]).estado).toBe('varios');
  });
});

describe('completarSuperficies', () => {
  const predio = agruparPorRol([fila({ rol: '2225-33', superficieTerreno: 190, superficieConstruida: 68 })])[0];
  it('completa sólo lo que está en blanco', () => {
    const { input, dato } = completarSuperficies(
      { comuna: 'Valdivia', destino: 'H', superficieConstruida: 80 } as Partial<AppraisalInput>,
      predio
    );
    expect(input.superficieConstruida).toBe(80);
    expect(input.superficieTerreno).toBe(190);
    expect(dato.completados).toEqual(['superficieTerreno']);
  });
  it('no toca nada si la persona escribió ambas', () => {
    const { dato } = completarSuperficies(
      { comuna: 'Valdivia', destino: 'H', superficieTerreno: 1, superficieConstruida: 1 },
      predio
    );
    expect(dato.completados).toEqual([]);
  });
});
