# Plan: modo oscuro con preferencia guardada

**Fecha**: 2026-12-22 · **Estado**: implementado (fases 1 a 4) el 2026-12-22, ver [ADR-011](adr/ADR-011-dark-mode.md). Pendientes: fase 0 (claro más cálido) y fase 5 (sincronizar con la cuenta) · Enlazado desde [ROADMAP.md](ROADMAP.md) (ítem 19).

## Objetivo

- Un modo oscuro cálido que conserve el amarillo mostaza `#EFB810` como seña de identidad.
- Un selector **Claro / Oscuro / Sistema** que recuerde la última elección de la persona.
- Un modo claro menos blanco, porque hoy el sitio encandila.

## Diagnóstico

**Por qué se ve tan blanco.** El sistema de diseño define un fondo crema (`--background`, `#F8F2E8`), pero `AppShell.tsx` usa `bg-gray-50` y casi todas las tarjetas usan `bg-white`. La crema de la marca casi no aparece.

**Qué hay que convertir** (`src/**/*.tsx`, medido sobre `3a6ee50`):

| Clases | Usos | ¿Cambian con el tema hoy? |
|---|---|---|
| Grises fijos (`gray`, `slate`, `zinc`, `neutral`) | 1.224 | No |
| Colores de estado fijos (rojo, verde, amarillo, etc.) | 408 | No |
| `bg-white`, con o sin transparencia | unas 170 | No |
| Semánticas (`bg-card`, `text-foreground`, etc.) | unas 330 | Sí |

El intento anterior falló por esto: solo cambiaba las semánticas y dejaba campos negros sobre páginas blancas (ROADMAP, ítem 1). **No se activa el tema oscuro hasta convertir los tres primeros grupos.**

**A favor**: Tailwind ya tiene `darkMode: ['class']`, los tokens son variables CSS, `<html>` ya lleva `suppressHydrationWarning` y la CSP admite el script en línea que se necesita.

## Decisiones propuestas

### 1. Puente de grises, no 1.224 clases `dark:`

Se redefinen las escalas grises de Tailwind como variables CSS:

- **En claro** cada variable vale lo mismo que hoy, así que nada cambia.
- **En oscuro** la escala se invierte y se vuelve cálida: `text-gray-900` pasa a crema y `border-gray-200` a marrón oscuro.

Convierte la mayor parte del sitio desde dos archivos. Las clases semánticas siguen siendo la norma para el código nuevo, y los grises se migran cuando se toque cada componente.

`bg-white` se reemplaza por `bg-card`, que en claro también es `#FFFFFF`. No se redefine `white`, porque `text-white` se usa sobre botones de color.

### 2. Paleta oscura

Marrones muy oscuros en vez de negro puro o gris azulado, para que el amarillo se sienta de la misma familia.

| Token | Claro (actual) | Oscuro (propuesto) | Contraste en oscuro, sobre tarjeta |
|---|---|---|---|
| `background` | `#F8F2E8` | `#1A1712` | — |
| `card` | `#FFFFFF` | `#242019` | — |
| `popover` | `#FFFFFF` | `#2D281F` | — |
| `muted`, `accent` | `#FFE5AD` | `#332C1F` | — |
| `foreground` | `#424242` | `#EDE6D8` | 13,1 |
| `muted-foreground` | `#737373` | `#B3A995` | 7,0 |
| `primary` | `#EFB810` | `#EFB810` (igual) | 8,9 |
| `secondary` | `#FFCB2B` | `#FFCB2B` (igual) | 10,7 |
| `destructive` como texto | `#EF4444` | `#F87171` | 5,9 |
| éxito como texto | (no existe) | `#6FCF8E` | 8,5 |
| `border` | `#FFE5AD` | `#3D3628` | decorativo |
| `input` | `#FFE5AD` | `#857A62` | 3,8 |

WCAG AA pide 4,5 para texto normal y 3 para bordes de campos: la paleta cumple. El texto negro sobre amarillo da 11,5 en ambos temas.

**Tokens nuevos**: `success`, `warning` e `info` con su fondo suave; `inverse` para superficies siempre oscuras (footer, píldora activa del foro, banner); y `link`.

**`link` corrige un problema actual**: el amarillo como texto sobre blanco tiene un contraste de 1,8. En claro sería `#7A5A00` (6,4) y en oscuro el amarillo de marca. El logo no cambia.

### 3. Cómo se recuerda la elección

| Pregunta | Propuesta |
|---|---|
| ¿Qué ve quien nunca eligió? | Lo que use su sistema operativo |
| ¿Dónde se guarda? | `localStorage`, clave `inmogrid-theme`: `light`, `dark` o `system` |
| ¿Cuánto dura? | Hasta que la cambie o borre los datos del navegador |
| ¿Funciona sin cuenta? | Sí |
| ¿Se sincroniza entre equipos? | No al principio. Ver fase 5 |
| ¿Y si el almacenamiento está bloqueado? | Se usa el del sistema, sin error |

- **Sin destello blanco**: un script mínimo en `<head>` pone la clase `dark` y `color-scheme` antes de pintar. `html` y `body` necesitan fondo propio, porque `body` aparece con una animación de opacidad.
- **`localStorage` en vez de cookie**: leer una cookie en el servidor volvería dinámicas las páginas que hoy son estáticas.
- **Varias pestañas**: el evento `storage` las mantiene iguales.
- **Sin dependencia nueva**: son pocas líneas y no justifican `next-themes`.
- **Privacidad**: es una preferencia funcional que la persona pide. Se menciona en la Política de Privacidad y no depende del consentimiento de analítica.

### 4. Dónde va el selector

- **Barra superior**: botón con ícono de sol o luna, visible también sin sesión. Alterna claro y oscuro.
- **Menú de cuenta y menú móvil**: las tres opciones, incluida Sistema.
- Accesible por teclado, con `aria-label` y estado anunciado.

## Casos que no se resuelven solos

| Dónde | Qué hacer |
|---|---|
| Mapas (`ReferencialesMap`, `ReportMap`) | Filtro CSS solo en la capa base de OpenStreetMap, mediante `className` del `TileLayer`. Un filtro sobre todo el panel alteraría los colores de los puntos |
| Popups del mapa (`tiles/popup.ts`) | Tienen estilos en línea: pasarlos a variables |
| Gráficos (`ReferencialesStats`, `ReferencialesResumen`) | Grilla `#f1f5f9`, ejes y tooltip con variables |
| Informe de tasación impreso | **Siempre claro**: restablecer los tokens claros en `@media print` |
| Superficies ya oscuras (`Footer`, `ConfirmDialog`, `ThreadFeed`, `TablaContent`, `ShutdownBanner`) | Usan `bg-gray-900` con texto claro. El puente las invertiría: pasarlas antes a `inverse` |
| Notificaciones, `themeColor` y `global-error.tsx` | Tienen colores fijos. `themeColor` debe seguir la elección, no solo al sistema |
| Imágenes de foro y blog | Sin filtro. Revisar PNG transparentes con texto negro |
| Botón de Google, correos e imágenes OG | Sin cambios |

## Fases

Cada fase se publica por separado. El selector aparece recién en la fase 4.

### Fase 0 — Claro menos blanco (S)
- `AppShell`: `bg-gray-50` pasa a `bg-background` (crema). Las tarjetas siguen blancas y resaltan.
- Token `link` para el texto amarillo sobre fondo claro.
- **Listo cuando**: Gabriel aprueba capturas de antes y después.

### Fase 1 — Base sin cambio visible (M)
- Tokens nuevos y puente de grises en `globals.css` y `tailwind.config.ts`.
- `bg-white` a `bg-card`; superficies oscuras a `inverse`.
- **Listo cuando**: las capturas en claro son iguales antes y después.

### Fase 2 — Colores de estado (M)
- Los 408 usos de rojo, verde, amarillo y afines pasan a tokens de estado, empezando por `ReferencialesExplorer`, `TablaContent`, `_ContributeModal` y los formularios.
- **Listo cuando**: el claro no cambia, salvo ajustes aprobados.

### Fase 3 — Tema oscuro oculto (L)
- Bloque `.dark`, script anti-destello y casos especiales de la tabla anterior.
- Se activa solo con la clase puesta a mano, para revisar sin exponerlo.
- **Listo cuando**: pasa la verificación completa.

### Fase 4 — Selector y lanzamiento (S)
- Selector, persistencia y mención en la Política de Privacidad.
- Actualizar `design-system.md`, cuya sección de dark mode describe código que ya se eliminó, y registrar la decisión en un ADR.

### Fase 5 — Sincronizar con la cuenta (S, opcional)
- Guardar la preferencia en el perfil. Solo si alguien lo pide: necesita un cambio en la base de datos y resolver qué elección manda entre equipos.

## Verificación

- **Capturas con Playwright** en claro y oscuro, a 390 y 1280 px: `/`, un hilo, `/foro/nuevo`, `/referenciales`, `/referenciales/tabla`, `/tasacion` con resultado, `/directorio`, un post, `/encuesta`, `/login`, `/perfil`, `/cuenta` y `/admin/*`.
- **Contraste** automático (axe) en ambos temas, sin errores AA.
- **Persistencia**: elegir oscuro, recargar, cerrar y volver; abrir dos pestañas; bloquear el almacenamiento; cambiar el sistema con Sistema elegido.
- **Sin destello**: recarga con red lenta en oscuro.
- **Impresión** de una tasación desde el modo oscuro: sale en claro.
- **Regla para código nuevo**: un chequeo de lint que avise si se agregan grises fijos o `bg-white`.

## Riesgos

| Riesgo | Cómo se controla |
|---|---|
| Repetir el modo oscuro a medias | No se expone el selector hasta cerrar la fase 3 |
| Romper el modo claro | Fases 1 y 2 comparan capturas |
| Que el amarillo canse en oscuro | Reservarlo para acciones, enlaces y logo, no para fondos grandes |
| Invertir tiempo y que el sitio cierre | Las fases 0 y 1 mejoran el sitio actual aunque no se llegue al oscuro |

## Por decidir

1. **Tema inicial**: seguir el sistema (recomendado) o partir siempre en claro, como carta de presentación de la marca.
2. **Tono del oscuro**: marrón cálido (recomendado) o gris neutro.
3. **Momento**: avanzar completo ahora, o hacer las fases 0 y 1 y dejar el resto para después de la encuesta (cierra el 2027-03-25).
