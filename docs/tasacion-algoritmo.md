# Tasación referencial: algoritmo v2

Motor: `src/features/tasacion/lib/calculator.ts` (cálculo puro, con pruebas) y
`servicio.ts` (geocodificación y búsqueda). La consulta SQL vive en
`src/shared/lib/queries/referenciales.ts` (`queryComparables`) y lee el espejo
`neon_mirror` en Supabase, así que no consume transferencia de Neon.

## Qué hacía la versión anterior

- Ventas de la misma comuna y destino de los últimos 2 años, superficie ±50%,
  y un recuadro de 3 km si había dirección. Tomaba las 100 más recientes.
- Valor = mediana simple de UF/m² × superficie; rango = P25–P75.
- En habitacional mezclaba UF/m² de terreno y de construcción, y casas con
  departamentos.
- Los factores de edad, calidad y disposición se multiplicaban sobre el valor
  total (incluido el terreno), como si las ventas de la zona fueran nuevas.
- Confianza sólo por cantidad (≥20 alta, ≥5 media). Sin limpieza de atípicos,
  sin pesos, sin ajuste por tamaño ni por fecha, y las ventas en bloque de un
  mismo proyecto contaban como decenas de ventas independientes.

## Qué hace la v2 (método de comparación de mercado homologado)

1. **Segmento**: el inmueble se compara sólo con su tipo (casa = construida +
   terreno; departamento = sólo construida; sitio; terreno urbano; rural;
   comercial/oficina; estacionamiento/bodega; industrial).
2. **Búsqueda**: con dirección precisa, ventas en un radio (5 km urbano, hasta
   40 km rural) ordenadas por distancia, sin cortar en el límite comunal. Sin
   dirección o con menos de 5 resultados, toda la comuna. Ventana de 4 años.
3. **Limpieza**: ventas del mismo día y mismo monto (proyectos en bloque) se
   cuentan como una; superficie fuera de 1/3–3×; atípicos por MAD (z > 3).
4. **Pesos** por similitud: distancia, antigüedad (vida media ~12 meses) y
   diferencia de tamaño. Se usan hasta 40 comparables.
   La fecha es la de escritura y, si falta, la de inscripción en el CBR.
   Las pocas ventas que sólo traen el año pesan 25% si hay 10 o más con fecha.
5. **Coeficientes locales**: regresión ponderada log-log de UF contra
   superficie, terreno y tiempo, contraída hacia valores de referencia cuando
   hay pocos datos (elasticidad 0,8 en casas, tendencia 2%/año).
6. **Homologación**: cada venta se lleva a la superficie, terreno y fecha del
   inmueble tasado. Se descartan las que requieren ajustes de más de 40% y se
   repite la limpieza de atípicos.
7. **Valor** = mediana ponderada de los UF/m² homologados; rango probable =
   cuartiles 25–75 ponderados.
8. **Ajustes del inmueble** (edad/estado Ross-Heidecke, calidad, disposición)
   relativos a un inmueble típico de 20 años en estado normal, aplicados sólo a
   la parte construida.
9. **Confianza 0–100** que combina número efectivo de comparables (35%),
   consistencia de precios (35%), cercanía (15%) y actualidad (15%), con
   motivos en palabras. Con menos de 5 comparables nunca pasa de baja.

## Prueba con datos reales (dic-2026)

Leave-one-out con 900 ventas de casas en Valdivia (2022 en adelante), sin
fechas (todas tratadas como actuales) y sin ajustes por edad o calidad:

| | Error mediano | Dentro de ±20% | Dentro de ±30% |
|---|---|---|---|
| Versión anterior | 43,7% | 22,1% | 33,7% |
| v2 | 33,1% | 30,2% | 46,7% |

Con confianza alta (335 casos) el error mediano baja a 26,9%; con media
(564), 35,5%. El rango P25–P75 contiene el precio real en 46,7% de los casos,
así que se presenta como "rango probable", no como garantía.

## Límites conocidos

- Los datos no traen año de construcción ni calidad de las ventas, por eso el
  error sigue siendo alto en casas muy distintas entre sí.
- En comunas pequeñas o rurales hay pocas ventas: se usan coeficientes de
  referencia y la confianza baja. Con menos de 3 comparables no se tasa.
- La precisión de la ubicación depende de Nominatim.
- Por privacidad la tabla de comparables no muestra rol, predio, partes ni
  coordenadas exactas.
