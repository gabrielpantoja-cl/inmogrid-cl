import { displayName, filterProfessionals, professionCounts, sortByCompleteness, type DirectoryProfile } from './directory';

const profile = (id: string, data: Partial<DirectoryProfile> = {}): DirectoryProfile => ({
  id, username: id, fullName: null, avatarUrl: null, profession: null, tagline: null,
  company: null, commune: null, region: null, ...data,
});
const ids = (list: DirectoryProfile[]) => list.map((p) => p.id);

describe('displayName', () => {
  it.each([
    ['JUAN PÉREZ ÑANCO', 'Juan Pérez Ñanco'],
    ["ANA O'HIGGINS-SOTO", "Ana O'Higgins-Soto"],
    ['María de la Fuente', 'María de la Fuente'],
    ['P&P Bienes Raíces', 'P&P Bienes Raíces'],
    ['ACOP', 'ACOP'],
  ])('%s → %s', (input, expected) => expect(displayName(input)).toBe(expected));
});

describe('sortByCompleteness', () => {
  it('pone primero a quien indica profesión y conserva el orden en los empates', () => {
    const list = [
      profile('reciente'),
      profile('antiguo'),
      profile('sin-profesion', { tagline: 'x', commune: 'x', company: 'x', avatarUrl: 'x' }),
      profile('con-profesion', { profession: 'ARQUITECTO' }),
    ];
    expect(ids(sortByCompleteness(list))).toEqual(['con-profesion', 'sin-profesion', 'reciente', 'antiguo']);
    expect(list[0].id).toBe('reciente');
  });
});

describe('filterProfessionals', () => {
  const list = [
    profile('a', { fullName: 'Ana Soto', profession: 'PERITO_JUDICIAL', commune: 'Concepción' }),
    profile('b', { fullName: 'Beto Díaz', profession: 'ARQUITECTO', commune: 'Valdivia' }),
    profile('c', { fullName: 'Carla' }),
  ];
  const search = (query: string, profession = '') => ids(filterProfessionals(list, { query, profession }));

  it('ignora tildes y mayúsculas', () => expect(search('CONCEPCION')).toEqual(['a']));
  it('busca por la etiqueta de la profesión', () => expect(search('perito')).toEqual(['a']));
  it('combina palabras de distintos datos', () => expect(search('arquitecto valdivia')).toEqual(['b']));
  it('combina búsqueda y profesión', () => expect(search('ana', 'ARQUITECTO')).toEqual([]));
  it('sin filtros devuelve todos', () => expect(search('  ')).toEqual(['a', 'b', 'c']));
  it('cuenta solo las profesiones presentes', () =>
    expect(professionCounts(list)).toEqual([
      { code: 'ARQUITECTO', label: 'Arquitecto', count: 1 },
      { code: 'PERITO_JUDICIAL', label: 'Perito Judicial', count: 1 },
    ]));
});
