# ADR-011: Modo oscuro con preferencia guardada

**Date**: 2026-12-22
**Status**: Accepted
**Deciders**: equipo de inmogrid.cl

## Contexto

El sitio solo tenía modo claro. Un intento anterior cambiaba solo los tokens semánticos y dejaba campos negros sobre páginas blancas, porque unas 1.800 clases usaban colores fijos (`text-gray-700`, `bg-red-50`, `bg-white`). El análisis está en [plan-modo-oscuro.md](../plan-modo-oscuro.md).

## Decisión

1. **Puente de paletas** (`tailwind.dark-bridge.ts`). Cada tono se resuelve como `rgb(var(--rol-familia-tono, <valor original>))`. Las variables solo existen bajo `.dark`, así que en claro rige el valor original.
2. **Un valor por rol** (texto, fondo, borde). `text-red-600` debe aclararse, pero `bg-red-600` con texto blanco no. Por eso no hicieron falta los tokens `success`, `warning`, `info` e `inverse` del plan.
3. **`neutral` queda fuera del puente**: se usa en superficies siempre oscuras (login, encuesta, cookies).
4. **`bg-white` pasa a `bg-card`**.
5. **Preferencia** Claro / Oscuro / Sistema en `localStorage` (`inmogrid-theme`). Quien no elige sigue a su sistema. No se usa cookie, porque volvería dinámicas las páginas estáticas.
6. **Script en línea en `<head>`** que pone la clase antes de pintar. Un test comprueba que resuelve igual que `resolveIsDark`.
7. **Todo lo oscuro va en `@media screen`**: el informe de tasación se imprime en claro.
8. **Mapas**: el filtro CSS se aplica solo a la capa base (`.base-tiles`), para no alterar el color de los puntos.

## Consecuencias

- Los componentes existentes se oscurecen sin clases `dark:`.
- `text-gray-900` sobre amarillo queda ilegible en oscuro: usar `text-primary-foreground`.
- Una familia de color nueva debe agregarse a `STATUS` en el puente.
- Los correos, las imágenes OG y `global-error.tsx` siguen siempre en claro.
