import { calcularTasacion, definirSegmento, type ComparableEntrada } from './calculator';
import type { AppraisalInput } from './types';

const HOY = new Date('2026-12-15T12:00:00Z');

/** Generador pseudoaleatorio determinista (LCG) para que las pruebas sean estables. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Ruido multiplicativo aproximadamente lognormal (±~10%). */
function ruido(r: () => number, sigma = 0.1) {
  const u = r() + r() + r() - 1.5; // ~N(0, 0.5)
  return Math.exp(sigma * 2 * u);
}

let idSeq = 0;
function venta(p: Partial<ComparableEntrada> & { montoUf: number; mesesAtras?: number }): ComparableEntrada {
  const fecha = new Date(HOY);
  fecha.setMonth(fecha.getMonth() - (p.mesesAtras ?? 6));
  idSeq++;
  return {
    id: `c${idSeq}`,
    anio: fecha.getFullYear(),
    fechaescritura: fecha,
    fechaInscripcion: null,
    superficieTerreno: null,
    superficieConstruida: null,
    destino: 'H',
    monto: null,
    predio: null,
    rol: null,
    fojas: null,
    numero: null,
    distanciaKm: null,
    ...p,
  };
}

/** Mercado de casas: UF = 30 · c^0.85 · t^0.15 · ruido, distancias de 0 a 3 km. */
function mercadoCasas(n: number, seed = 1): ComparableEntrada[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const c = 50 + r() * 110;
    const t = 120 + r() * 300;
    return venta({
      superficieConstruida: Math.round(c),
      superficieTerreno: Math.round(t),
      montoUf: Math.round(30 * Math.pow(c, 0.85) * Math.pow(t, 0.15) * ruido(r)),
      distanciaKm: r() * 3,
      mesesAtras: Math.floor(r() * 36) + (i % 3),
    });
  });
}

const CASA: AppraisalInput = {
  comuna: 'Valdivia',
  destino: 'H',
  superficieConstruida: 90,
  superficieTerreno: 200,
};
const VALOR_REAL_CASA = 30 * Math.pow(90, 0.85) * Math.pow(200, 0.15);

describe('definirSegmento', () => {
  it('separa casa, departamento y terreno habitacional', () => {
    expect(definirSegmento({ destino: 'H', superficieConstruida: 80, superficieTerreno: 200 })?.perfil.segmento).toBe('casa');
    expect(definirSegmento({ destino: 'H', superficieConstruida: 60 })?.perfil.segmento).toBe('departamento');
    expect(definirSegmento({ destino: 'H', superficieTerreno: 300 })?.perfil.segmento).toBe('habitacional_terreno');
    expect(definirSegmento({ destino: 'A', superficieTerreno: 50000 })?.perfil.segmento).toBe('rural');
    expect(definirSegmento({ destino: 'W', superficieConstruida: 100 })).toBeNull();
    expect(definirSegmento({ destino: 'C', superficieTerreno: 100 })).toBeNull();
  });
});

describe('calcularTasacion (motor v2)', () => {
  it('recupera el valor de un mercado sintético conocido', () => {
    const res = calcularTasacion(CASA, mercadoCasas(150), { modo: 'radio', hoy: HOY });
    expect(res).not.toBeNull();
    // La tendencia de referencia (+2%/año) sube levemente el valor; tolerancia ±10%
    expect(Math.abs(res!.valorEstimadoUf / VALOR_REAL_CASA - 1)).toBeLessThan(0.1);
    expect(res!.valorMinUf).toBeLessThanOrEqual(res!.valorEstimadoUf);
    expect(res!.valorMaxUf).toBeGreaterThanOrEqual(res!.valorEstimadoUf);
    expect(res!.metodologia.segmento).toBe('casa');
    expect(res!.metodologia.coeficientes.estimadosConDatosLocales).toBe(true);
    // Elasticidad real 0.85
    expect(res!.metodologia.coeficientes.elasticidadSuperficie).toBeGreaterThan(0.65);
    expect(res!.metodologia.coeficientes.elasticidadSuperficie).toBeLessThan(1.0);
  });

  it('no se deja mover por ventas atípicas (montos simbólicos o errores de registro)', () => {
    const limpio = mercadoCasas(80, 7);
    const sucio = [
      ...limpio,
      venta({ superficieConstruida: 90, superficieTerreno: 200, montoUf: 15, distanciaKm: 0.1, mesesAtras: 1 }),
      venta({ superficieConstruida: 88, superficieTerreno: 210, montoUf: 12, distanciaKm: 0.2, mesesAtras: 2 }),
      venta({ superficieConstruida: 92, superficieTerreno: 190, montoUf: 60000, distanciaKm: 0.1, mesesAtras: 1 }),
    ];
    const a = calcularTasacion(CASA, limpio, { modo: 'radio', hoy: HOY })!;
    const b = calcularTasacion(CASA, sucio, { modo: 'radio', hoy: HOY })!;
    expect(b.metodologia.descartes.atipicos).toBeGreaterThanOrEqual(3);
    expect(Math.abs(b.valorEstimadoUf / a.valorEstimadoUf - 1)).toBeLessThan(0.03);
    expect(b.comparables.some((c) => c.montoUf === 60000 || c.montoUf < 100)).toBe(false);
  });

  it('cuenta una venta en bloque (mismo día y monto) como una sola venta', () => {
    const base = mercadoCasas(60, 3);
    const fecha = new Date('2026-10-01');
    const bloque = Array.from({ length: 30 }, (_, i) =>
      venta({
        superficieConstruida: 55 + (i % 3),
        superficieTerreno: 150,
        montoUf: 642,
        fechaescritura: fecha,
        distanciaKm: 0.3,
      })
    );
    const res = calcularTasacion(CASA, [...base, ...bloque], { modo: 'radio', hoy: HOY })!;
    expect(res.metodologia.descartes.ventasEnBloque).toBe(29);
    const sinBloque = calcularTasacion(CASA, base, { modo: 'radio', hoy: HOY })!;
    expect(Math.abs(res.valorEstimadoUf / sinBloque.valorEstimadoUf - 1)).toBeLessThan(0.1);
  });

  it('no mezcla departamentos al tasar una casa', () => {
    const casas = mercadoCasas(40, 11);
    const deptos = Array.from({ length: 40 }, () =>
      venta({ superficieConstruida: 90, superficieTerreno: null, montoUf: 9000, distanciaKm: 0.2 })
    );
    const res = calcularTasacion(CASA, [...casas, ...deptos], { modo: 'radio', hoy: HOY })!;
    expect(res.comparables.every((c) => (c.superficieTerreno ?? 0) > 0)).toBe(true);
    expect(res.metodologia.candidatos).toBe(40);
  });

  it('da más peso a las ventas cercanas', () => {
    const r = rng(5);
    const cerca = Array.from({ length: 20 }, () =>
      venta({ superficieConstruida: 60, montoUf: 60 * 40 * ruido(r, 0.05), distanciaKm: 0.2 + r() * 0.3 })
    );
    const lejos = Array.from({ length: 20 }, () =>
      venta({ superficieConstruida: 60, montoUf: 60 * 30 * ruido(r, 0.05), distanciaKm: 3.5 + r() })
    );
    const depto: AppraisalInput = { comuna: 'Valdivia', destino: 'H', superficieConstruida: 60 };
    const res = calcularTasacion(depto, [...cerca, ...lejos], { modo: 'radio', hoy: HOY })!;
    expect(res.metodologia.segmento).toBe('departamento');
    expect(res.medianaHomologadaUfM2).toBeGreaterThan(37);
  });

  it('ajusta edad y calidad sólo sobre la parte construida y relativo a un inmueble típico', () => {
    const mercado = mercadoCasas(100, 9);
    const tipico = calcularTasacion(CASA, mercado, { modo: 'radio', hoy: HOY })!;
    const nueva = calcularTasacion(
      { ...CASA, anoConstruccion: 2026, estadoConservacion: 'STATE_1', calidad: 'GOOD' },
      mercado,
      { modo: 'radio', hoy: HOY }
    )!;
    const vieja = calcularTasacion(
      { ...CASA, anoConstruccion: 1970, estadoConservacion: 'STATE_3' },
      mercado,
      { modo: 'radio', hoy: HOY }
    )!;
    expect(tipico.factorTotal).toBe(1);
    expect(nueva.factorTotal).toBeGreaterThan(1);
    expect(nueva.factorTotal).toBeLessThan(1.25);
    expect(vieja.factorTotal).toBeLessThan(1);
    expect(vieja.factorTotal).toBeGreaterThan(0.6);
    expect(vieja.valorMinUf).toBeLessThanOrEqual(vieja.valorEstimadoUf);
    expect(vieja.valorMaxUf).toBeGreaterThanOrEqual(vieja.valorEstimadoUf);
  });

  it('no aplica edad ni calidad a un sitio', () => {
    const r = rng(2);
    const sitios = Array.from({ length: 30 }, () => {
      const t = 300 + r() * 500;
      return venta({ destino: 'W', superficieTerreno: t, montoUf: t * 4 * ruido(r), distanciaKm: r() * 4 });
    });
    const res = calcularTasacion(
      { comuna: 'Valdivia', destino: 'W', superficieTerreno: 500, anoConstruccion: 1950, calidad: 'EXCELLENT' },
      sitios,
      { modo: 'radio', hoy: HOY }
    )!;
    expect(res.factorTotal).toBe(1);
    expect(res.fuenteSuperficie).toBe('terreno');
  });

  it('devuelve null con menos de 3 comparables y confianza baja con 4', () => {
    const pocos = mercadoCasas(2, 4);
    expect(calcularTasacion(CASA, pocos, { hoy: HOY })).toBeNull();
    const cuatro = [
      venta({ superficieConstruida: 90, superficieTerreno: 200, montoUf: 2900 }),
      venta({ superficieConstruida: 85, superficieTerreno: 190, montoUf: 2800 }),
      venta({ superficieConstruida: 95, superficieTerreno: 220, montoUf: 3100 }),
      venta({ superficieConstruida: 92, superficieTerreno: 180, montoUf: 3000 }),
    ];
    const res = calcularTasacion(CASA, cuatro, { hoy: HOY })!;
    expect(res.nivelConfianza).toBe('bajo');
    expect(res.metodologia.coeficientes.estimadosConDatosLocales).toBe(false);
  });

  it('explica la confianza con motivos y sin dirección lo indica', () => {
    const res = calcularTasacion(CASA, mercadoCasas(60, 13), { modo: 'comuna', hoy: HOY })!;
    expect(res.metodologia.modoBusqueda).toBe('comuna');
    expect(res.metodologia.distanciaMedianaKm).toBeNull();
    expect(res.motivosConfianza.some((m) => m.texto.includes('toda la comuna'))).toBe(true);
    expect(res.puntajeConfianza).toBeGreaterThan(0);
    expect(res.puntajeConfianza).toBeLessThanOrEqual(100);
  });
  it('tasa con ventas que traen sólo el año (sin fecha de escritura)', () => {
    // Unas pocas ventas no traen escritura ni inscripción; antes se leían como de 1970
    // y el ajuste por fecha las descartaba todas.
    const soloAnio = mercadoCasas(60, 21).map((c) => ({
      ...c,
      fechaescritura: null,
      distanciaKm: null,
    }));
    const res = calcularTasacion(CASA, soloAnio, { modo: 'comuna', hoy: HOY });
    expect(res).not.toBeNull();
    expect(res!.comparablesUsados).toBeGreaterThanOrEqual(20);
    expect(res!.comparables.every((c) => /^\d{4}$/.test(c.fechaescritura))).toBe(true);
    // Sin el día no se pueden detectar ventas en bloque: no se agrupan.
    expect(res!.metodologia.descartes.ventasEnBloque).toBe(0);
  });
  it('usa la fecha de inscripción cuando falta la de escritura, con el mismo peso', () => {
    const conEscritura = mercadoCasas(60, 21);
    const soloInscripcion = conEscritura.map((c) => ({
      ...c,
      fechaescritura: null,
      fechaInscripcion: c.fechaescritura,
    }));
    const a = calcularTasacion(CASA, conEscritura, { modo: 'radio', hoy: HOY })!;
    const b = calcularTasacion(CASA, soloInscripcion, { modo: 'radio', hoy: HOY })!;
    expect(b.valorEstimadoUf).toBe(a.valorEstimadoUf);
    expect(b.puntajeConfianza).toBe(a.puntajeConfianza);
    expect(b.comparables.every((c) => c.tipoFecha === 'inscripcion' && /^\d{4}-\d{2}-\d{2}$/.test(c.fecha))).toBe(true);
    // La inscripción no se presenta como si fuera la escritura.
    expect(b.comparables.every((c) => /^\d{4}$/.test(c.fechaescritura))).toBe(true);

    // Mezcladas con ventas que sí traen escritura tampoco pierden peso.
    const mitad = conEscritura.map((c, i) => (i % 2 ? soloInscripcion[i] : c));
    const m = calcularTasacion(CASA, mitad, { modo: 'radio', hoy: HOY })!;
    expect(m.valorEstimadoUf).toBe(a.valorEstimadoUf);
  });
  it('da menos peso a las ventas sin fecha cuando hay suficientes con fecha', () => {
    const r = rng(2);
    const conFecha = mercadoCasas(30, 1);
    // Ventas con sólo el año y precios muy dispersos
    const sinFecha = Array.from({ length: 60 }, () => {
      const c = 50 + r() * 110;
      const t = 120 + r() * 300;
      return venta({
        superficieConstruida: Math.round(c),
        superficieTerreno: Math.round(t),
        montoUf: Math.round(30 * Math.pow(c, 0.85) * Math.pow(t, 0.15) * Math.exp((r() - 0.5) * 2)),
        mesesAtras: Math.floor(r() * 24),
        fechaescritura: null,
      });
    });
    const mezcla = calcularTasacion(CASA, [...conFecha, ...sinFecha], { modo: 'comuna', hoy: HOY })!;
    const soloConFecha = calcularTasacion(CASA, conFecha, { modo: 'comuna', hoy: HOY })!;
    const pesoTotal = mezcla.comparables.reduce((a, c) => a + c.peso, 0);
    const pesoSinFecha = mezcla.comparables
      .filter((c) => /^\d{4}$/.test(c.fechaescritura))
      .reduce((a, c) => a + c.peso, 0);
    // Sin el factor, las ventas sin fecha se llevan más de la mitad del peso.
    expect(pesoSinFecha / pesoTotal).toBeLessThan(0.2);
    expect(Math.abs(mezcla.valorEstimadoUf / soloConFecha.valorEstimadoUf - 1)).toBeLessThan(0.05);
    expect(mezcla.puntajeConfianza).toBeGreaterThanOrEqual(soloConFecha.puntajeConfianza - 3);
  });
});
