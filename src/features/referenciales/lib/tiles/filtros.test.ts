import { predicadoFiltros, type PuntoFiltrable } from './filtros';
import { parseTilesManifest } from './manifest';
import { avisoFiltrosInexactos, filtrosInexactos } from './grupos';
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
