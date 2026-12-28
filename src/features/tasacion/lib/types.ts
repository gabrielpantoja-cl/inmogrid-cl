import type { ConservationStateType, QualityType, DispositionType } from './coeficientes';

export interface AppraisalInput {
  comuna: string;
  destino: string;
  direccion?: string;
  /** Rol SII (manzana-predio), si la persona lo conoce o lo eligió del catastro */
  rol?: string;
  /** Punto marcado en el mapa ("mi ubicación"); si viene, reemplaza la geocodificación de la dirección */
  lat?: number;
  lng?: number;
  superficieTerreno?: number;
  superficieConstruida?: number;
  anoConstruccion?: number;
  estadoConservacion?: ConservationStateType;
  calidad?: QualityType;
  disposicion?: DispositionType;
}

export interface ComparableUsado {
  id?: string;
  anio: number;
  /** Fecha con la que se comparó la venta (AAAA-MM-DD), o sólo el año si no hay otra */
  fecha: string;
  /** De dónde sale `fecha` */
  tipoFecha: 'escritura' | 'inscripcion' | 'anio';
  /** Fecha de escritura; sólo el año si no se conoce */
  fechaescritura: string;
  superficieTerreno: number | null;
  superficieConstruida: number | null;
  montoUf: number;
  /** UF/m² tal como se vendió (sin ajustes) */
  ufM2: number;
  /** UF/m² llevado a las condiciones del inmueble tasado (superficie, terreno, fecha) */
  ufM2Homologado: number;
  /** Distancia al inmueble tasado en km (null si se buscó en toda la comuna) */
  distanciaKm: number | null;
  /** Peso relativo en la estimación, 0–100 (el más parecido = 100) */
  peso: number;
  factorSuperficie: number;
  factorTerreno: number;
  factorFecha: number;
  /** Unidades vendidas el mismo día al mismo precio que se cuentan como una sola venta */
  ventasAgrupadas: number;
  predio?: string;
  rol?: string;
  fojas?: string;
  numero?: number;
}

export type NivelConfianza = 'bajo' | 'medio' | 'alto';

export type SegmentoTasacion =
  | 'casa'
  | 'departamento'
  | 'habitacional_terreno'
  | 'terreno_urbano'
  | 'rural'
  | 'comercial_oficina'
  | 'estacionamiento_bodega'
  | 'industrial';

export interface MotivoConfianza {
  tipo: 'favorable' | 'limitante';
  texto: string;
}

export interface MetodologiaTasacion {
  version: 'v2';
  segmento: SegmentoTasacion;
  modoBusqueda: 'radio' | 'comuna';
  /** Ventas que entregó la búsqueda antes de limpiar */
  candidatos: number;
  descartes: {
    /** Unidades repetidas (mismo día y mismo monto) que se contaron como una sola venta */
    ventasEnBloque: number;
    /** Superficie muy distinta a la del inmueble tasado */
    fueraDeRango: number;
    /** Precio por m² muy alejado del resto (posible error de registro, venta entre parientes, derechos) */
    atipicos: number;
    /** Requerían un ajuste mayor al 40% para ser comparables */
    ajusteExcesivo: number;
  };
  coeficientes: {
    /** Elasticidad precio-superficie (1 = el precio crece igual que los m²) */
    elasticidadSuperficie: number;
    /** Efecto del tamaño del terreno en casas (0 = no influye) */
    efectoTerreno: number | null;
    /** Variación anual estimada del precio en UF (%) */
    tendenciaAnualPct: number;
    /** true si los coeficientes se estimaron con los datos de la zona; false si se usaron valores de referencia */
    estimadosConDatosLocales: boolean;
  };
  /** Distancia mediana ponderada de los comparables usados (km) */
  distanciaMedianaKm: number | null;
  /** Antigüedad mediana ponderada de las ventas usadas (meses) */
  antiguedadMedianaMeses: number;
  /** Dispersión de los UF/m² homologados (±% en torno a la mediana) */
  dispersionPct: number;
  /** Número efectivo de comparables (suma de pesos normalizada) */
  nEfectivo: number;
}

export interface AppraisalResult {
  // Superficie usada en el cálculo
  superficieUsada: number;
  fuenteSuperficie: 'terreno' | 'construida';

  // Estadísticos del mercado (UF/m²)
  /** Mediana ponderada de los UF/m² sin homologar */
  medianaMercadoUfM2: number;
  /** Cuartiles de los UF/m² homologados */
  p25UfM2: number;
  p75UfM2: number;
  /** Mediana ponderada de los UF/m² homologados (antes de ajustes del inmueble) */
  medianaHomologadaUfM2: number;

  // Factores de ajuste aplicados al sujeto (relativos a un inmueble típico de la zona)
  factorEdad: number;
  factorCalidad: number;
  factorDisposicion: number;
  factorTotal: number;

  // UF/m² ajustado del sujeto
  sujeto_ufM2: number;

  // Valores finales en UF
  valorEstimadoUf: number;
  valorMinUf: number;
  valorMaxUf: number;

  nivelConfianza: NivelConfianza;
  /** Puntaje 0–100 que combina cantidad, consistencia, cercanía y actualidad de los comparables */
  puntajeConfianza: number;
  motivosConfianza: MotivoConfianza[];
  metodologia: MetodologiaTasacion;

  comparablesUsados: number;
  comparables: ComparableUsado[];
}
