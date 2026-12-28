import type { ComparableRow } from '@/shared/lib/queries/referenciales';
import { calcEdadEstadoCoef } from './ross-heidecke';
import { getQualityCoef, getDispositionCoef } from './coeficientes';
import {
  clamp,
  cuantilPonderado,
  mad,
  mediana,
  minimosCuadradosPonderados,
  nEfectivo,
} from './estadistica';
import type {
  AppraisalInput,
  AppraisalResult,
  ComparableUsado,
  MotivoConfianza,
  NivelConfianza,
  SegmentoTasacion,
} from './types';

/**
 * Motor de tasación v2 — método de comparación de mercado homologado.
 *
 * Resumen (detalle en docs/tasacion-algoritmo.md):
 *   1. Segmenta el inmueble (casa, departamento, sitio, rural, comercial…) y
 *      sólo compara contra ventas del mismo segmento.
 *   2. Limpia los datos: agrupa ventas en bloque (mismo día y monto), descarta
 *      superficies muy distintas y precios por m² atípicos (MAD robusto).
 *   3. Pondera cada venta por cercanía, actualidad y parecido de superficie.
 *   4. Estima con los propios datos de la zona cuánto cambia el precio con la
 *      superficie, el terreno (casas) y el tiempo, y homologa cada venta a las
 *      condiciones del inmueble tasado. Si hay pocos datos, los coeficientes
 *      se acercan a valores de referencia.
 *   5. Valor = mediana ponderada de los UF/m² homologados × superficie, con
 *      ajustes de edad/estado/calidad sólo sobre la parte construida.
 *   6. Rango = cuartiles ponderados; confianza = puntaje 0–100 explicable.
 */

export type ModoBusqueda = 'radio' | 'comuna';

/** Venta candidata; `distanciaKm` viene cuando se buscó por radio. */
export type ComparableEntrada = Omit<ComparableRow, 'distanciaKm'> & { distanciaKm?: number | null };

export interface PerfilSegmento {
  segmento: SegmentoTasacion;
  unidad: 'terreno' | 'construida';
  /** Filtro adicional sobre el comparable */
  filtro: 'casa' | 'departamento' | null;
  /** Distancia (km) a la que el peso de un comparable cae a 1/e */
  escalaDistanciaKm: number;
  /** Radio máximo de búsqueda (km) */
  radioMaxKm: number;
  /** Elasticidad precio-superficie de referencia */
  elasticidadRef: number;
  /** Efecto terreno de referencia (sólo casas) */
  efectoTerrenoRef: number | null;
  /** Fracción del valor atribuible a la construcción (para ajustes de edad y calidad) */
  cuotaConstruccion: number;
}

const BASE: Record<SegmentoTasacion, Omit<PerfilSegmento, 'segmento' | 'filtro'>> = {
  casa: { unidad: 'construida', escalaDistanciaKm: 1, radioMaxKm: 5, elasticidadRef: 0.8, efectoTerrenoRef: 0.15, cuotaConstruccion: 0.6 },
  departamento: { unidad: 'construida', escalaDistanciaKm: 0.8, radioMaxKm: 5, elasticidadRef: 0.9, efectoTerrenoRef: null, cuotaConstruccion: 0.8 },
  habitacional_terreno: { unidad: 'terreno', escalaDistanciaKm: 1, radioMaxKm: 5, elasticidadRef: 0.75, efectoTerrenoRef: null, cuotaConstruccion: 0 },
  terreno_urbano: { unidad: 'terreno', escalaDistanciaKm: 2, radioMaxKm: 8, elasticidadRef: 0.75, efectoTerrenoRef: null, cuotaConstruccion: 0 },
  rural: { unidad: 'terreno', escalaDistanciaKm: 8, radioMaxKm: 40, elasticidadRef: 0.7, efectoTerrenoRef: null, cuotaConstruccion: 0 },
  comercial_oficina: { unidad: 'construida', escalaDistanciaKm: 1, radioMaxKm: 5, elasticidadRef: 0.9, efectoTerrenoRef: null, cuotaConstruccion: 0.7 },
  estacionamiento_bodega: { unidad: 'construida', escalaDistanciaKm: 1, radioMaxKm: 5, elasticidadRef: 0.9, efectoTerrenoRef: null, cuotaConstruccion: 0.5 },
  industrial: { unidad: 'construida', escalaDistanciaKm: 3, radioMaxKm: 15, elasticidadRef: 0.85, efectoTerrenoRef: null, cuotaConstruccion: 0.6 },
};

function perfil(segmento: SegmentoTasacion, filtro: PerfilSegmento['filtro'] = null): PerfilSegmento {
  return { segmento, filtro, ...BASE[segmento] };
}

/**
 * Define contra qué ventas se compara el inmueble y con qué superficie.
 * Devuelve null si falta la superficie necesaria.
 *
 * Habitacional (H):
 *   - con terreno y construida → casa: se compara por m² construido contra
 *     casas, homologando además el tamaño del terreno.
 *   - sólo construida → departamento: se compara contra unidades sin terreno
 *     propio (propiedad horizontal).
 *   - sólo terreno → se compara por m² de terreno (último recurso).
 */
export function definirSegmento(
  input: Pick<AppraisalInput, 'destino' | 'superficieTerreno' | 'superficieConstruida'>
): { perfil: PerfilSegmento; superficie: number; terreno: number | null } | null {
  const d = (input.destino ?? '').toUpperCase();
  const t = input.superficieTerreno && input.superficieTerreno > 0 ? input.superficieTerreno : null;
  const c = input.superficieConstruida && input.superficieConstruida > 0 ? input.superficieConstruida : null;

  if (d === 'H') {
    if (c && t) return { perfil: perfil('casa', 'casa'), superficie: c, terreno: t };
    if (c) return { perfil: perfil('departamento', 'departamento'), superficie: c, terreno: null };
    if (t) return { perfil: perfil('habitacional_terreno'), superficie: t, terreno: null };
    return null;
  }
  if (d === 'W') return t ? { perfil: perfil('terreno_urbano'), superficie: t, terreno: null } : null;
  if (d === 'A' || d === 'B' || d === 'F') return t ? { perfil: perfil('rural'), superficie: t, terreno: null } : null;

  if (!c) return null;
  if (d === 'C' || d === 'O') return { perfil: perfil('comercial_oficina'), superficie: c, terreno: null };
  if (d === 'Z' || d === 'L') return { perfil: perfil('estacionamiento_bodega'), superficie: c, terreno: null };
  if (d === 'I') return { perfil: perfil('industrial'), superficie: c, terreno: null };
  return null;
}

// ── Parámetros del motor ─────────────────────────────────────────────────────

const MAX_COMPARABLES = 40;
const MIN_COMPARABLES = 3;
/** Compara entre 1/3 y 3 veces la superficie del inmueble */
export const RAZON_SUPERFICIE_MAX = 3;
const RAZON_TERRENO_MAX = 4;
const ESCALA_TIEMPO_MESES = 18;
/**
 * Peso relativo de una venta que trae sólo el año (sin escritura ni inscripción)
 * cuando hay al menos MIN_CON_FECHA ventas con fecha. Con menos, pesan igual que el resto.
 */
const FACTOR_SIN_FECHA = 0.25;
const MIN_CON_FECHA = 10;
const ESCALA_SUPERFICIE_LOG = 0.5;
const ESCALA_TERRENO_LOG = 1.0;
const Z_ATIPICO_INICIAL = 3.0;
const Z_ATIPICO_HOMOLOGADO = 2.5;
const AJUSTE_MIN = 0.6;
const AJUSTE_MAX = 1 / 0.6;
/** Edad de un inmueble "típico" de la oferta usada (años) */
const EDAD_REFERENCIA = 20;
/** Variación anual de referencia del precio en UF */
const TENDENCIA_REF = 0.02;
const MS_POR_MES = 1000 * 60 * 60 * 24 * 30.4375;

function mesesEntre(desde: Date, hasta: Date): number {
  return Math.max(0, (hasta.getTime() - desde.getTime()) / MS_POR_MES);
}

function fechaIso(f: Date | string): string {
  return new Date(f).toISOString().slice(0, 10);
}

type Fechas = Pick<ComparableEntrada, 'fechaescritura' | 'fechaInscripcion'>;

/**
 * Fecha efectiva de la venta y de dónde sale: la escritura o, si falta, la
 * inscripción en el CBR. null si no trae ninguna válida.
 */
function fechaEfectiva(c: Fechas): { fecha: Date; tipo: 'escritura' | 'inscripcion' } | null {
  for (const [valor, tipo] of [
    [c.fechaescritura, 'escritura'],
    [c.fechaInscripcion, 'inscripcion'],
  ] as const) {
    if (valor == null) continue;
    const fecha = new Date(valor);
    if (Number.isFinite(fecha.getTime())) return { fecha, tipo };
  }
  return null;
}

function tieneFecha(c: Fechas): boolean {
  return fechaEfectiva(c) != null;
}

/**
 * Fecha con la que se pondera y homologa una venta. Si sólo se conoce el año,
 * se ubica a mitad de ese año; si no se conoce ninguno de los dos, null.
 */
function fechaVenta(c: Fechas & Pick<ComparableEntrada, 'anio'>): Date | null {
  const efectiva = fechaEfectiva(c);
  if (efectiva) return efectiva.fecha;
  if (Number.isFinite(c.anio)) return new Date(Date.UTC(c.anio, 6, 1));
  return null;
}

/**
 * Fechas del comparable para el informe. `fechaescritura` nunca lleva la fecha
 * de inscripción: son dos hechos distintos. Con sólo el año se muestra el año,
 * para no inventar un día.
 */
function fechasDeSalida(
  c: Fechas & Pick<ComparableEntrada, 'anio'>
): Pick<ComparableUsado, 'fecha' | 'tipoFecha' | 'fechaescritura'> {
  const efectiva = fechaEfectiva(c);
  const anio = String(c.anio);
  if (!efectiva) return { fecha: anio, tipoFecha: 'anio', fechaescritura: anio };
  const fecha = fechaIso(efectiva.fecha);
  return {
    fecha,
    tipoFecha: efectiva.tipo,
    fechaescritura: efectiva.tipo === 'escritura' ? fecha : anio,
  };
}

/** Máscara de aceptación: false para valores cuyo z robusto (MAD) supera el umbral. */
function mascaraNoAtipicos(valores: number[], umbral: number): boolean[] {
  if (valores.length < 5) return valores.map(() => true);
  const m = mediana(valores);
  const s = 1.4826 * mad(valores);
  if (!(s > 0)) return valores.map(() => true);
  return valores.map((v) => Math.abs(v - m) / s <= umbral);
}

/** Combina el coeficiente estimado con el de referencia según cuántos datos hay. */
function encoger(estimado: number | null, referencia: number, n: number, k: number): number {
  if (estimado == null || !Number.isFinite(estimado)) return referencia;
  return (n * estimado + k * referencia) / (n + k);
}

interface Candidato {
  row: ComparableEntrada;
  sup: number;
  ter: number | null;
  montoUf: number;
  ufM2: number;
  distanciaKm: number | null;
  meses: number;
  agrupadas: number;
  /** false si la venta trae sólo el año */
  conFecha: boolean;
  peso: number;
}

export interface OpcionesCalculo {
  modo?: ModoBusqueda;
  /** Fecha de referencia (para pruebas). Por defecto, hoy. */
  hoy?: Date;
}

export function calcularTasacion(
  input: AppraisalInput,
  comparables: ComparableEntrada[],
  opciones: OpcionesCalculo = {}
): AppraisalResult | null {
  const seg = definirSegmento(input);
  if (!seg) return null;
  const { perfil: p, superficie: supSujeto, terreno: terSujeto } = seg;
  const modo: ModoBusqueda = opciones.modo ?? 'comuna';
  const hoy = opciones.hoy ?? new Date();

  const descartes = { ventasEnBloque: 0, fueraDeRango: 0, atipicos: 0, ajusteExcesivo: 0 };

  // ── 1. Ventas del mismo segmento con monto y superficie ────────────────────
  const elegibles = comparables.filter((c) => {
    if (!c.montoUf || !(c.montoUf > 0)) return false;
    if (!fechaVenta(c)) return false;
    const t = c.superficieTerreno && c.superficieTerreno > 0 ? c.superficieTerreno : null;
    const k = c.superficieConstruida && c.superficieConstruida > 0 ? c.superficieConstruida : null;
    if (p.filtro === 'casa' && !(t && k)) return false;
    if (p.filtro === 'departamento' && (t || !k)) return false;
    return p.unidad === 'terreno' ? t != null : k != null;
  });
  const candidatos = elegibles.length;

  // ── 2. Ventas en bloque: mismo día y mismo monto cuentan como una ──────────
  // Sin el día (escritura o inscripción) no se puede saber si es un bloque: cada una cuenta sola.
  const grupos = new Map<string, ComparableEntrada[]>();
  for (const c of elegibles) {
    const efectiva = fechaEfectiva(c);
    const key = efectiva
      ? `${efectiva.tipo}|${fechaIso(efectiva.fecha)}|${(c.montoUf as number).toFixed(2)}`
      : `sin-fecha|${c.id}`;
    const g = grupos.get(key);
    if (g) g.push(c);
    else grupos.set(key, [c]);
  }

  let lista: Candidato[] = [];
  for (const g of grupos.values()) {
    descartes.ventasEnBloque += g.length - 1;
    const rep = [...g].sort((a, b) => (a.distanciaKm ?? 0) - (b.distanciaKm ?? 0))[0];
    const sup = mediana(
      g.map((x) => (p.unidad === 'terreno' ? x.superficieTerreno : x.superficieConstruida) as number)
    );
    const terVals = g.map((x) => x.superficieTerreno).filter((x): x is number => x != null && x > 0);
    const ter = p.filtro === 'casa' && terVals.length ? mediana(terVals) : null;
    const montoUf = rep.montoUf as number;
    const ufM2 = montoUf / sup;
    if (!Number.isFinite(ufM2) || ufM2 <= 0) continue;
    lista.push({
      row: rep,
      sup,
      ter,
      montoUf,
      ufM2,
      distanciaKm: modo === 'radio' && rep.distanciaKm != null ? rep.distanciaKm : null,
      meses: mesesEntre(fechaVenta(rep) as Date, hoy),
      agrupadas: g.length,
      conFecha: tieneFecha(rep),
      peso: 0,
    });
  }

  // ── 3. Superficie comparable ───────────────────────────────────────────────
  lista = lista.filter((c) => {
    const r = c.sup / supSujeto;
    let ok = r >= 1 / RAZON_SUPERFICIE_MAX && r <= RAZON_SUPERFICIE_MAX;
    if (ok && terSujeto && c.ter) {
      const rt = c.ter / terSujeto;
      ok = rt >= 1 / RAZON_TERRENO_MAX && rt <= RAZON_TERRENO_MAX;
    }
    if (!ok) descartes.fueraDeRango++;
    return ok;
  });

  // ── 4. Atípicos de precio por m² (antes de homologar, umbral amplio) ───────
  {
    const mask = mascaraNoAtipicos(lista.map((c) => Math.log(c.ufM2)), Z_ATIPICO_INICIAL);
    descartes.atipicos += mask.filter((m) => !m).length;
    lista = lista.filter((_, i) => mask[i]);
  }
  if (lista.length < MIN_COMPARABLES) return null;

  // ── 5. Pesos de similitud (cercanía × actualidad × parecido) ──────────────
  //    Las ventas con sólo el año pesan menos si hay suficientes con fecha,
  //    porque su ubicación en el tiempo es aproximada.
  const conFechaSuficientes = lista.filter((c) => c.conFecha).length >= MIN_CON_FECHA;
  for (const c of lista) {
    const wDist = c.distanciaKm != null ? Math.exp(-c.distanciaKm / p.escalaDistanciaKm) : 1;
    const wTiempo = Math.exp(-c.meses / ESCALA_TIEMPO_MESES);
    const wSup = Math.exp(-((Math.log(c.sup / supSujeto) / ESCALA_SUPERFICIE_LOG) ** 2));
    const wTer =
      terSujeto && c.ter ? Math.exp(-((Math.log(c.ter / terSujeto) / ESCALA_TERRENO_LOG) ** 2)) : 1;
    const wFecha = !c.conFecha && conFechaSuficientes ? FACTOR_SIN_FECHA : 1;
    c.peso = wDist * wTiempo * wSup * wTer * wFecha;
  }
  lista.sort((a, b) => b.peso - a.peso);
  lista = lista.slice(0, MAX_COMPARABLES).filter((c) => c.peso > 1e-6);
  if (lista.length < MIN_COMPARABLES) return null;

  // ── 6. Coeficientes de homologación estimados con los datos de la zona ────
  //    log(UF) = a + b·log(sup) [+ g·log(terreno)] + r·(−años desde la venta)
  const usaTerreno = p.efectoTerrenoRef != null && terSujeto != null;
  const nEff0 = nEfectivo(lista.map((c) => c.peso));
  let beta: number[] | null = null;
  if (lista.length >= 8) {
    const X = lista.map((c) => {
      const fila = [1, Math.log(c.sup)];
      if (usaTerreno) fila.push(Math.log(c.ter as number));
      fila.push(-c.meses / 12);
      return fila;
    });
    beta = minimosCuadradosPonderados(
      X,
      lista.map((c) => Math.log(c.montoUf)),
      lista.map((c) => c.peso)
    );
  }
  const bEst = beta ? beta[1] : null;
  const gEst = beta && usaTerreno ? beta[2] : null;
  const rEst = beta ? Math.expm1(beta[beta.length - 1]) : null;

  const elasticidad = clamp(encoger(bEst, p.elasticidadRef, nEff0, 20), 0.4, 1.05);
  const efectoTerreno = usaTerreno
    ? clamp(encoger(gEst, p.efectoTerrenoRef as number, nEff0, 20), 0, 0.4)
    : null;
  const tendencia = clamp(encoger(rEst, TENDENCIA_REF, nEff0, 40), -0.05, 0.08);

  // ── 7. Homologación de cada venta a las condiciones del inmueble ──────────
  type Homologado = Candidato & { fSup: number; fTer: number; fFecha: number; ufM2Hom: number };
  let homologados: Homologado[] = [];
  for (const c of lista) {
    // Si UF ∝ sup^b, entonces UF/m² ∝ sup^(b−1)
    const fSup = Math.pow(c.sup / supSujeto, 1 - elasticidad);
    const fTer =
      efectoTerreno != null && c.ter && terSujeto
        ? Math.pow(clamp(terSujeto / c.ter, 1 / RAZON_TERRENO_MAX, RAZON_TERRENO_MAX), efectoTerreno)
        : 1;
    const fFecha = Math.pow(1 + tendencia, c.meses / 12);
    const fTotal = fSup * fTer * fFecha;
    if (fTotal < AJUSTE_MIN || fTotal > AJUSTE_MAX) {
      descartes.ajusteExcesivo++;
      continue;
    }
    homologados.push({ ...c, fSup, fTer, fFecha, ufM2Hom: c.ufM2 * fTotal });
  }

  // ── 8. Atípicos después de homologar (umbral más estricto) ─────────────────
  {
    const mask = mascaraNoAtipicos(homologados.map((c) => Math.log(c.ufM2Hom)), Z_ATIPICO_HOMOLOGADO);
    descartes.atipicos += mask.filter((m) => !m).length;
    homologados = homologados.filter((_, i) => mask[i]);
  }
  if (homologados.length < MIN_COMPARABLES) return null;

  // ── 9. Estadísticos ponderados ─────────────────────────────────────────────
  const pesos = homologados.map((c) => c.peso);
  const vals = homologados.map((c) => c.ufM2Hom);
  const medHom = cuantilPonderado(vals, pesos, 0.5);
  const p25 = Math.min(cuantilPonderado(vals, pesos, 0.25), medHom);
  const p75 = Math.max(cuantilPonderado(vals, pesos, 0.75), medHom);
  const medMercado = cuantilPonderado(homologados.map((c) => c.ufM2), pesos, 0.5);

  // ── 10. Ajustes del inmueble, relativos a uno típico de la zona ───────────
  //    Sólo afectan la parte construida del valor (el terreno no se deprecia).
  const cuota = p.cuotaConstruccion;
  let factorEdad = 1;
  if (cuota > 0 && (input.anoConstruccion || input.estadoConservacion)) {
    const edad = input.anoConstruccion
      ? Math.max(0, hoy.getFullYear() - input.anoConstruccion)
      : EDAD_REFERENCIA;
    const estado = input.estadoConservacion ?? 'STATE_2';
    const rel = calcEdadEstadoCoef(edad, estado) / calcEdadEstadoCoef(EDAD_REFERENCIA, 'STATE_2');
    factorEdad = 1 + cuota * (rel - 1);
  }
  const factorCalidad = cuota > 0 ? 1 + cuota * (getQualityCoef(input.calidad ?? null) - 1) : 1;
  const factorDisposicion =
    p.unidad === 'construida' && p.segmento !== 'casa'
      ? getDispositionCoef(input.disposicion ?? null)
      : 1;
  const factorTotal = clamp(factorEdad * factorCalidad * factorDisposicion, 0.6, 1.4);

  const sujetoUfM2 = medHom * factorTotal;
  const valorEstimadoUf = redondearUf(supSujeto * sujetoUfM2);
  const valorMinUf = redondearUf(supSujeto * p25 * factorTotal);
  const valorMaxUf = redondearUf(supSujeto * p75 * factorTotal);

  // ── 11. Confianza ──────────────────────────────────────────────────────────
  const nEff = nEfectivo(pesos);
  // Desviación relativa robusta (~ desviación estándar en log). Si hay suficientes
  // ventas con fecha, se mide sólo con ellas: las que traen sólo el año ya pesan
  // poco en el valor y no deben inflar la dispersión.
  const homConFecha = homologados.filter((c) => c.conFecha);
  const valsDispersion =
    conFechaSuficientes && homConFecha.length >= 5 ? homConFecha.map((c) => c.ufM2Hom) : vals;
  const dispersion = 1.4826 * mad(valsDispersion.map(Math.log));
  const dispersionPct = Math.round(100 * Math.expm1(dispersion));
  const distMed =
    modo === 'radio' && homologados.every((c) => c.distanciaKm != null)
      ? cuantilPonderado(homologados.map((c) => c.distanciaKm as number), pesos, 0.5)
      : null;
  const mesesMed = cuantilPonderado(homologados.map((c) => c.meses), pesos, 0.5);

  const sN = Math.min(1, nEff / 12);
  const sDisp = clamp(1 - (dispersion - 0.12) / 0.48, 0, 1);
  const sDist = distMed != null ? Math.exp(-distMed / (2 * p.escalaDistanciaKm)) : 0.45;
  const sTiempo = Math.exp(-mesesMed / 30);
  let puntaje = Math.round(100 * (0.35 * sN + 0.35 * sDisp + 0.15 * sDist + 0.15 * sTiempo));
  if (homologados.length < 5) puntaje = Math.min(puntaje, 44);
  const nivelConfianza: NivelConfianza = puntaje >= 70 ? 'alto' : puntaje >= 45 ? 'medio' : 'bajo';

  const motivos: MotivoConfianza[] = [
    nEff >= 8
      ? { tipo: 'favorable', texto: `Se usaron ${homologados.length} ventas parecidas.` }
      : {
          tipo: 'limitante',
          texto: `Hay pocas ventas parecidas (${homologados.length}), así que el valor puede moverse más de lo habitual.`,
        },
    dispersion <= 0.3
      ? {
          tipo: 'favorable',
          texto: `Los precios por m² de esas ventas son consistentes entre sí (±${dispersionPct}%).`,
        }
      : {
          tipo: 'limitante',
          texto: `Los precios por m² de esas ventas varían bastante entre sí (±${dispersionPct}%).`,
        },
    distMed != null
      ? {
          tipo: distMed <= 2 * p.escalaDistanciaKm ? 'favorable' : 'limitante',
          texto: `La mitad del peso está en ventas a menos de ${formatearKm(distMed)} del inmueble.`,
        }
      : {
          tipo: 'limitante',
          texto: 'Sin una dirección ubicable se compararon ventas de toda la comuna.',
        },
    {
      tipo: mesesMed <= 24 ? 'favorable' : 'limitante',
      texto: `La mitad del peso está en ventas de los últimos ${Math.max(1, Math.ceil(mesesMed))} meses.`,
    },
  ];

  // ── 12. Salida ─────────────────────────────────────────────────────────────
  const pesoMax = Math.max(...pesos);
  const comparablesUsados: ComparableUsado[] = [...homologados]
    .sort((a, b) => b.peso - a.peso)
    .map((c) => ({
      id: c.row.id,
      anio: c.row.anio,
      ...fechasDeSalida(c.row),
      superficieTerreno: c.row.superficieTerreno,
      superficieConstruida: c.row.superficieConstruida,
      montoUf: c.montoUf,
      ufM2: c.ufM2,
      ufM2Homologado: c.ufM2Hom,
      distanciaKm: c.distanciaKm,
      peso: Math.round((100 * c.peso) / pesoMax),
      factorSuperficie: c.fSup,
      factorTerreno: c.fTer,
      factorFecha: c.fFecha,
      ventasAgrupadas: c.agrupadas,
      predio: c.row.predio ?? undefined,
      rol: c.row.rol ?? undefined,
      fojas: c.row.fojas ?? undefined,
      numero: c.row.numero ?? undefined,
    }));

  return {
    superficieUsada: supSujeto,
    fuenteSuperficie: p.unidad,
    medianaMercadoUfM2: medMercado,
    p25UfM2: p25,
    p75UfM2: p75,
    medianaHomologadaUfM2: medHom,
    factorEdad,
    factorCalidad,
    factorDisposicion,
    factorTotal,
    sujeto_ufM2: sujetoUfM2,
    valorEstimadoUf,
    valorMinUf,
    valorMaxUf,
    nivelConfianza,
    puntajeConfianza: puntaje,
    motivosConfianza: motivos,
    metodologia: {
      version: 'v2',
      segmento: p.segmento,
      modoBusqueda: modo,
      candidatos,
      descartes,
      coeficientes: {
        elasticidadSuperficie: elasticidad,
        efectoTerreno,
        tendenciaAnualPct: tendencia * 100,
        estimadosConDatosLocales: beta != null && nEff0 >= 20,
      },
      distanciaMedianaKm: distMed,
      antiguedadMedianaMeses: mesesMed,
      dispersionPct,
      nEfectivo: nEff,
    },
    comparablesUsados: comparablesUsados.length,
    comparables: comparablesUsados,
  };
}

/** Redondeo honesto: no se informan decimales que el método no sostiene. */
function redondearUf(v: number): number {
  if (v >= 1000) return Math.round(v / 10) * 10;
  return Math.round(v);
}

function formatearKm(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return `${km.toLocaleString('es-CL', { maximumFractionDigits: 1 })} km`;
}
