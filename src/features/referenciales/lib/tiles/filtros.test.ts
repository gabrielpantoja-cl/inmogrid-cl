import { predicadoFiltros, type PuntoFiltrable } from './filtros';
import { parseExportes, parseTilesManifest } from './manifest';
import { avisoFiltrosInexactos, contadorGrupos, filtrosInexactos, parseParesF, type GrupoPrecalculado } from './grupos';
import { lineaOrigen, esIdCurada } from './popup';

const base: PuntoFiltrable = {
  comuna: 'Valdivia', fechaEscritura: '2024-05-10', fechaInscripcion: null, monto: 50_000_000,
  montoUf: 1300, superficie: 200, destino: 'H', predio: 'Parcela Los Robles', rol: '123-4', fuente: 'curada',
};

describe('predicadoFiltros', () => {
  it('sin filtros no hay predicado', () => {
    expect(predicadoFiltros('')).toBeNull();
  });
  it('fuente curada / sii', () => {
    expect(predicadoFiltros('fuente=curada')!(base)).toBe(true);
    expect(predicadoFiltros('fuente=sii')!(base)).toBe(false);
    expect(predicadoFiltros('fuente=sii')!({ ...base, fuente: 'sii' })).toBe(true);
  });
  it('un valor de fuente desconocido no filtra', () => {
    expect(predicadoFiltros('fuente=otra')).toBeNull();
  });
  it('q busca en predio o ROL, sin distinguir mayúsculas', () => {
    expect(predicadoFiltros('q=robles')!(base)).toBe(true);
    expect(predicadoFiltros('q=123-4')!(base)).toBe(true);
    expect(predicadoFiltros('q=nada')!(base)).toBe(false);
  });
  it('un monto nulo nunca entra en un rango de monto', () => {
    expect(predicadoFiltros('monto_min=1')!({ ...base, monto: null })).toBe(false);
  });
  it('año sobre la fecha efectiva', () => {
    expect(predicadoFiltros('anio_min=2024&anio_max=2024')!(base)).toBe(true);
    expect(predicadoFiltros('anio_min=2025')!(base)).toBe(false);
  });
});

describe('avisos bajo z12', () => {
  it('fuente y búsqueda no se pueden aplicar exactas en los grupos', () => {
    expect(filtrosInexactos('fuente=sii&q=x')).toEqual(['búsqueda', 'fuente']);
    expect(avisoFiltrosInexactos(['fuente'])).toContain('filtro exacto de fuente');
  });
});

describe('parseTilesManifest', () => {
  const ok = { version: 1, token: '462093.202612111323', count: 462093, file: 'transacciones-462093.202612111323.pmtiles', resumen: 'resumen-462093.202612111323.json' };
  it('acepta un manifiesto válido', () => {
    expect(parseTilesManifest(ok)).toEqual({ token: ok.token, count: ok.count, file: ok.file, resumen: ok.resumen });
  });
  it('el archivo debe llevar el mismo token', () => {
    expect(parseTilesManifest({ ...ok, file: 'transacciones-1.2.pmtiles' })).toBeNull();
  });
  it('un resumen con otro token se ignora, sin invalidar el manifiesto', () => {
    expect(parseTilesManifest({ ...ok, resumen: 'resumen-9.9.json' })?.resumen).toBeNull();
  });
  it('rechaza basura', () => {
    expect(parseTilesManifest(null)).toBeNull();
    expect(parseTilesManifest({ ...ok, version: 2 })).toBeNull();
    expect(parseTilesManifest({ ...ok, count: 0 })).toBeNull();
  });
});

describe('ficha', () => {
  it('textos de origen y calidad', () => {
    expect(lineaOrigen({ fuente: 'curada', calidad: null, corregida: false })).toBe('Registro curado');
    expect(lineaOrigen({ fuente: 'sii', calidad: 0, corregida: true })).toBe('SII · precio contrastado con el avalúo fiscal · con corrección');
    expect(lineaOrigen({ fuente: 'sii', calidad: 4, corregida: false })).toBe('SII · precio sin contraste con el avalúo');
  });
  it('solo un uuid es una referencial curada', () => {
    expect(esIdCurada('3f2b8c1e-9a4d-4c11-8b7e-0a1b2c3d4e5f')).toBe(true);
    expect(esIdCurada('s-123')).toBe(false);
    expect(esIdCurada(null)).toBe(false);
  });
});

describe('paresf (filtro de fuente exacto bajo z12)', () => {
  it('parsea fuente:destino:año:n con campos vacíos', () => {
    expect(parseParesF('c:H:2024:12,s::2025:3')).toEqual([
      { fuente: 'c', destino: 'H', anio: 2024, n: 12 },
      { fuente: 's', destino: null, anio: 2025, n: 3 },
    ]);
    expect(parseParesF('')).toEqual([]);
  });
  it('un trozo mal formado invalida todo', () => {
    expect(parseParesF('x:H:2024:1')).toBeNull();
    expect(parseParesF('c:H:2024')).toBeNull();
    expect(parseParesF('c:H:2024:0')).toBeNull();
  });
  it('rechaza fuente en mayúscula, trozo repetido y suma distinta de n', () => {
    expect(parseParesF('C:H:2024:1')).toBeNull();
    expect(parseParesF('S::2025:3')).toBeNull();
    expect(parseParesF('c:H:2024:5,c:H:2024:2')).toBeNull();
    expect(parseParesF('c:H:2024:5,s:H:2024:2', 7)).toHaveLength(2);
    expect(parseParesF('c:H:2024:5,s:H:2024:2', 8)).toBeNull();
    expect(parseParesF('c:H:2024:5,s:H:2024:2')).toHaveLength(2);
  });
  const g: GrupoPrecalculado = {
    comuna: 'Valdivia', n: 15,
    pares: [{ destino: 'H', anio: 2024, n: 12 }, { destino: null, anio: 2025, n: 3 }],
    paresf: [{ fuente: 'c', destino: 'H', anio: 2024, n: 5 }, { fuente: 's', destino: 'H', anio: 2024, n: 7 }, { fuente: 's', destino: null, anio: 2025, n: 3 }],
  };
  it('cuenta por fuente cuando el grupo trae paresf', () => {
    expect(contadorGrupos('fuente=curada')!(g)).toBe(5);
    expect(contadorGrupos('fuente=sii')!(g)).toBe(10);
    expect(contadorGrupos('fuente=sii&anio_min=2025')!(g)).toBe(3);
    expect(contadorGrupos('fuente=sii&destinos=H')!(g)).toBe(7);
  });
  it('sin paresf ignora la fuente y cuenta el grupo entero', () => {
    const { paresf: _omit, ...sinF } = g;
    void _omit;
    expect(contadorGrupos('fuente=sii')!(sinF)).toBe(15);
  });
});

describe('parseExportes', () => {
  it('arma las URL del SIG y rechaza nombres raros', () => {
    const ok = parseExportes({ count: 10, csv: 'referenciales-1.2.csv.gz', geojson: 'referenciales-1.2.geojson.gz' });
    expect(ok?.csv).toMatch(/\/referenciales-1\.2\.csv\.gz$/);
    expect(ok?.count).toBe(10);
    expect(parseExportes({ csv: '../x.csv.gz', geojson: 'otro.json' })).toBeNull();
    expect(parseExportes(null)).toBeNull();
  });
});
