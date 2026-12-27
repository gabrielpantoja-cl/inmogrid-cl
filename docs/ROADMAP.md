# Roadmap de producto — inmogrid.cl

**Diagnóstico original**: 2026-12-04 · **Última revisión**: 2026-12-22, contra el código (`3a6ee50`)
**Contexto**: el dominio vence el 2027-04-09 y la encuesta `/encuesta` (cierra 2027-03-25) decide si se renueva. Este roadmap lista lo más débil y lo más feo del sitio hoy, ordenado por prioridad, para saber por dónde partir si la comunidad vota por continuar.

**Método**: recorrido del sitio en producción (`www.inmogrid.cl`) con Playwright en desktop (1280 px) y móvil (390 px), en modo claro y oscuro, como visitante anónimo. Páginas revisadas: `/` (foro), `/foro/[slug]`, `/tasacion`, `/referenciales`, `/directorio`, `/eventos`. Cada punto incluye la evidencia, dónde está en el código y una propuesta de solución.

**Plan 2027**: el orden de trabajo para enero a diciembre de 2027 está en [plan-trabajo-2027.md](plan-trabajo-2027.md) (2026-12-25).

Esfuerzo: **S** = cambio acotado a pocos archivos · **M** = una sección o varias pantallas · **L** = atraviesa el sitio o agrega una función nueva.

---

## Estado al 2026-12-22

| # | Ítem | Prioridad | Esfuerzo | Estado |
|---|---|---|---|---|
| 1, 2, 3, 5 | Errores visibles y promesas rotas | P0 | S | ✅ Hecho 2026-12-04 |
| 4 | Contenido de prueba publicado | P0 | S | ⏸ Descartado |
| — | Dependencias vulnerables y endurecimiento de la API | P0 | M | ✅ Hecho 2026-12-22: 0 avisos en producción |
| 6 | Widget UF: número que "corre" | P1 | S | 🟡 Parcial: ya no mueve el buscador, pero sigue animando desde 0 |
| 7 | Títulos duplicados o genéricos | P1 | S | ⬜ Pendiente |
| 8 | Vista inicial del mapa | P1 | M | 🟡 Abre en Chile y con teselas; falta revisar los filtros en móvil |
| 9 | Estadísticas que confunden | P1 | S | 🟡 El resumen del mapa ya usa medianas; revisar las vistas restantes |
| 10 | Directorio desprolijo | P1 | S | ✅ 2026-12-22 |
| 11 | Imágenes grandes en el feed | P1 | S | 🟡 Tope de 420 px; evaluar en pantalla |
| 12 | Búsqueda en móvil | P1 | S | 🟡 Existe dentro del menú; falta el acceso directo |
| 18 | Mapa sobre las teselas del SIG | P1 | L | ✅ Hecho 2026-12-14 |
| **19** | **Modo oscuro con preferencia guardada** | **P1** | **L** | ✅ 2026-12-22 ([ADR-011](adr/ADR-011-dark-mode.md)) |
| 20 | Texto amarillo ilegible sobre blanco | P1 | S | ⬜ Pendiente en modo claro; en oscuro ya se lee |
| 21 | Formato perdido en el foro y el blog | P1 | S | ⬜ Por confirmar en pantalla |
| 13 | Portada que explique el sitio | P2 | M | ⬜ Pendiente |
| 14 | Búsqueda global | P2 | M | ⬜ Pendiente |
| 15 | Ritmo de contenido | P2 | continuo | 🟡 Un hilo nuevo el 2026-12-06 |
| 16 | Medir antes de invertir | P2 | S | ⬜ Pendiente |
| 17 | Páginas de referenciales por comuna | P2 | L | ⬜ Pendiente |
| 22 | Red de seguridad: CI y pruebas | P2 | M | ⬜ Pendiente |
| 23 | Datos estructurados del foro sin `comment` (aviso de Search Console) | P2 | S | ⬜ Pendiente |
| 24 | Tasación sin dirección no da resultado (ventas sin fecha primero en la búsqueda por comuna; ver [plan-trabajo-2027.md](plan-trabajo-2027.md) §2) | P0 | S | ✅ Hecho 2026-12-27 (`88e604b`) |

El detalle original de cada ítem sigue abajo, con la evidencia del 2026-12-04.

---

## P0 — Errores visibles y promesas rotas (hacer primero)

### 1. Modo oscuro a medias: formularios con fondo negro y etiquetas invisibles · S · ✅ hecho 2026-12-04
- **Evidencia**: en `/tasacion`, con el sistema en modo oscuro (el caso de Gabriel en Brave), los inputs y selects quedan con fondo casi negro y las etiquetas ("Comuna", "Tipo de propiedad", "Superficie terreno"…) en un color crema casi blanco sobre la página blanca, así que **no se leen**. El campo "Comuna" sí queda claro, lo que agrega una inconsistencia.
- **Causa**: `src/app/globals.css` tiene un bloque `@media (prefers-color-scheme: dark)` que solo cambia `--background`, `--foreground`, `--card` y `--card-foreground`. El resto del sitio usa fondos claros fijos (`bg-white`, `bg-gray-50`), así que todo componente que use `bg-background` o `text-foreground` queda en "modo oscuro" dentro de una página clara. Hay **8 archivos `.tsx`** con esas clases. `tailwind.config` declara `darkMode: ['class']`, pero nunca se activa la clase `dark`.
- **Propuesta**: eliminar el bloque `prefers-color-scheme: dark` y declarar `color-scheme: light` en `:root`. El sitio fue diseñado en claro. Un modo oscuro real sería un proyecto aparte (P3), con todos los tokens y un toggle.
- **Verificación**: Playwright con `emulateMedia({ colorScheme: 'dark' })` sobre `/tasacion`, `/perfil` y `/foro/nuevo`.

### 2. El formulario "Avísame" de Eventos no guarda nada · S · ✅ hecho 2026-12-04 (formulario eliminado)
- **Evidencia**: `/eventos` muestra "Avísame cuando esté listo" y, al enviar, el toast "Te avisaremos cuando esté listo". Pero `src/shared/components/layout/public/ComingSoon.tsx` solo valida el email y cambia un estado local: **no hay `fetch` ni persistencia**. Es una promesa que el sitio no puede cumplir.
- **Propuesta**: quitar el formulario (lo honesto y rápido) o guardarlo de verdad, por ejemplo en una tabla `waitlist` siguiendo el patrón de `site_poll_votes`.

### 3. "Eventos · PRONTO" en la navegación principal · S · ✅ hecho 2026-12-04 (fuera del menú y del sitemap, `noindex`)
- **Evidencia**: el ítem lleva meses en el sidebar con el badge "PRONTO" y lleva a una página vacía. Un acceso principal que no tiene nada transmite abandono.
- **Propuesta**: sacarlo del sidebar hasta que exista contenido. La ruta se puede mantener.

### 4. Contenido de prueba publicado · S · ⏸ descartado 2026-12-04
- **Evidencia**: el feed público muestra "Este es un post de prueba" (autor "usuario de prueba", 29 abr).
- **Propuesta**: borrarlo u ocultarlo desde la moderación. Conviene revisar si hay más perfiles o hilos de prueba.
- **Decisión (2026-12-04)**: se deja publicado; tiene 4 comentarios y 1 like.

### 5. Profesiones mostradas como código interno · S · ✅ hecho 2026-12-04 (`src/shared/constants/professions.ts`)
- **Evidencia**: en `/directorio` se lee `TASADOR_PERITO`, `CORREDOR_PROPIEDADES` y `PERITO_JUDICIAL` en mayúsculas y con guiones bajos.
- **Causa**: `src/app/(public)/directorio/page.tsx:194` imprime `{profile.profession}` directo.
- **Propuesta**: usar el mapa de etiquetas que ya existe en `src/features/profiles/lib/constants.ts` ("Tasador / Perito"…). Revisar si otras vistas de perfil hacen lo mismo.

---

## P1 — Pulido visual y coherencia

### 6. Widget UF: bloque gris vacío y número que "corre" · S
- **Evidencia**: en varias cargas, junto a "Iniciar sesión" aparece una pastilla gris vacía (skeleton) durante segundos. Cuando carga, `useCountUp` anima el valor desde 0 en **cada navegación**, así que capturas de páginas distintas mostraron $11.237, $11.688, $12.602 y $41.467 para el mismo día. Un indicador financiero no debería mostrar valores intermedios falsos.
- **Dónde**: `src/shared/components/layout/common/UfWidget.tsx`.
- **Propuesta**: mostrar el valor directo, sin count-up, y cachearlo (es un dato diario). Así la pastilla gris dura lo mínimo.

### 7. Títulos de pestaña duplicados o genéricos (SEO) · S
- **Evidencia**: `/foro` → "Foro inmobiliario · inmogrid.cl | inmogrid.cl". Hilo → "… · inmogrid | inmogrid.cl". `/tasacion` → el título genérico del sitio, porque la página es `'use client'` y no exporta `metadata`.
- **Propuesta**: quitar el sufijo manual cuando el `template` del layout ya agrega `| inmogrid.cl`. En `/tasacion`, mover el `'use client'` a un componente hijo y exportar `metadata` desde el `page.tsx` (es de las páginas que más tráfico de Google puede atraer).

### 8. Mapa: vista inicial poco útil · M
- **Evidencia**: el mapa abre mostrando media Sudamérica (Bolivia, Paraguay y Brasil en primer plano) y Chile como una franja al borde. A ese zoom no se ve ningún punto. Los datos de la muestra están en el sur (Valdivia, Mariquina, Aysén, Lanco…), fuera del foco. En móvil, los filtros y el aviso de login empujan el mapa por debajo del primer pantallazo.
- **Propuesta**: `fitBounds` sobre los datos cargados (o sobre Chile si no hay datos). En móvil, colapsar los filtros en un botón "Filtros" y subir el mapa.
- **Por verificar**: que los clusters aparezcan sin hacer zoom (en la prueba, `.leaflet-marker-pane` quedó con 0 hijos a zoom inicial).

### 9. Mapa: estadísticas que confunden · S
- **Evidencia**: "Sup. terreno prom. **30203 m²**" sin separador de miles y distorsionado por predios agrícolas. "Comunas con datos: **8**" sobre una muestra de 20.000 de 215.402 registros, sin explicar que la muestra no representa al país.
- **Propuesta**: formatear con `toLocaleString('es-CL')`, mostrar la **mediana** de superficie (como ya se hace con el monto) y agregar una línea de cobertura honesta ("La muestra cubre principalmente Los Ríos y Aysén").

### 10. Directorio desprolijo · S · ✅ hecho 2026-12-22
- **Evidencia**: nombres en mayúsculas ("NOMBRE APELLIDO"), tarjetas de altura dispareja (algunas sin profesión ni descripción) y una sección "Publicaciones del blog" que no pertenece a un directorio.
- **Propuesta**: normalizar a capitalización de título solo para mostrar, tarjetas de altura fija con un placeholder ("Profesión no indicada") y sacar el blog de esta página.
- **Hecho**: buscador y filtro por profesión, los perfiles más completos primero, sin blog. Cada persona puede ocultar su perfil y decidir si muestra su contacto (`/perfil`, sección Privacidad).

### 11. Imágenes del feed demasiado grandes · S
- **Evidencia**: la imagen del primer hilo ocupa más de una pantalla en desktop dentro del feed, y el resto de los hilos queda fuera de vista.
- **Propuesta**: limitar la proporción en `ThreadCard` (por ejemplo `aspect-[16/9]` con `object-cover`) y dejar la imagen completa para el detalle del hilo. La imagen debe seguir viéndose inline en el feed (decisión previa), solo que más contenida.

### 12. Sin búsqueda en móvil · S
- **Evidencia**: en 390 px, el header muestra solo el menú, el logo e "Iniciar sesión". La barra "Buscar hilos del foro…" desaparece.
- **Propuesta**: un ícono de lupa en el header móvil que abra la búsqueda.

### 18. Mapa de referenciales sobre las teselas del SIG · M–L
- **Evidencia (2026-12-14)**: la base principal tiene 462.093 transacciones (215.402 curadas + 246.691 SII). inmogrid lee solo las curadas desde el espejo de Supabase, sin aplicar las correcciones, y el mapa público baja una muestra de 20.000 filas en JSON.
- **Propuesta**: consumir el `.pmtiles` que ya publica el SIG en R2, con un filtro de Fuente, y dejar la API solo para la tabla, la ficha del admin y la tasación. Absorbe los puntos 8 y 9.
- **Plan completo**: [plan-mapa-referenciales.md](plan-mapa-referenciales.md).

### 19. Modo oscuro con preferencia guardada · L · ✅ hecho 2026-12-22
- **Pedido (2026-12-22)**: el sitio se siente demasiado blanco. Se quiere un modo oscuro que respete el amarillo de la marca y recuerde la última elección.
- **Hallazgo**: la crema de la marca casi no se usa, porque `AppShell` pinta `bg-gray-50` y las tarjetas `bg-white`. Aclarar esto mejora el modo claro sin esperar al oscuro.
- **Propuesta**: selector Claro / Oscuro / Sistema guardado en el navegador, paleta de marrones cálidos y despliegue en fases, para no repetir el modo a medias del ítem 1.
- **Plan completo**: [plan-modo-oscuro.md](plan-modo-oscuro.md).

### 20. Texto amarillo ilegible sobre blanco · S
- **Evidencia**: `text-primary` (`#EFB810`) sobre blanco tiene un contraste de 1,8; WCAG AA pide 4,5. Afecta enlaces y menciones.
- **Propuesta**: un token `link` más oscuro en modo claro (`#7A5A00`, contraste 6,4). El logo y los botones no cambian.

### 21. Formato perdido en el foro y el blog · S
- **Evidencia**: varios componentes usan `prose`, pero `@tailwindcss/typography` no está en `package.json` ni en `tailwind.config.ts`, así que esas clases no hacen nada. El blog se salva con `.markdown-content`; en el foro y el editor, las listas y títulos probablemente salen sin formato.
- **Propuesta**: confirmarlo en pantalla y luego instalar el plugin o usar estilos propios. Conviene resolverlo antes del modo oscuro.

---

## P2 — Producto: que el sitio se explique solo

### 13. La portada no le dice al visitante nuevo qué es inmogrid · M
- **Evidencia**: `/` abre directo en el feed del foro (4 hilos, el más reciente del **1 de mayo de 2026**). La columna derecha dice "La comunidad recién se está activando. Tu hilo puede ser la chispa." Siete meses después, ese mensaje confirma que el sitio está quieto.
- **Hecho clave**: lo que trae tráfico de Google (40 clics en 28 días) probablemente son las **herramientas** (mapa de referenciales, tasación gratuita, directorio de CBR), no el foro. Hay que confirmarlo en Search Console.
- **Propuesta**: para visitantes anónimos, un bloque de bienvenida breve arriba del feed con los tres accesos (Mapa · Tasación · Directorio CBR) y la propuesta de valor del [manifiesto](manifesto.md). Quitar el empty-state de "la comunidad recién se está activando".

### 14. Búsqueda global en vez de "Buscar hilos del foro" · M
- **Evidencia**: la única búsqueda del sitio solo busca hilos, que es la parte con menos contenido.
- **Propuesta**: búsqueda unificada (hilos, perfiles, comunas para el mapa, conservadores).

### 15. Ritmo de contenido · continuo
- El foro es el corazón del producto (decisión previa), pero sin publicaciones el feed se ve abandonado. Si la encuesta sale favorable: una cadencia mínima sostenible (por ejemplo 1 hilo cada 2 semanas) o invitar directamente a los perfiles del directorio a publicar un caso.

### 16. Medir antes de invertir · S
- Google Analytics arranca con consentimiento denegado, así que hay pocos datos de uso. Hasta el cierre de la encuesta, las fuentes confiables son **Search Console** (qué páginas traen clics) y los **comentarios de `/admin/encuesta`**. Revisar ambas antes de priorizar P2.

### 17. Páginas automáticas de referenciales por comuna (SEO programático) · L
- **Idea (2026-12-04)**: una página indexable por comuna, por ejemplo `/referenciales/valdivia` o `/referenciales/puerto-montt`, generada sola desde los datos de Neon. Hoy el mapa es una sola URL que carga los datos en el navegador, así que Google no ve nada por comuna.
- **Por qué**: son más de 215 mil transacciones reales del Conservador, algo que casi nadie publica en Chile. Hay búsquedas con demanda como "precio m² Valdivia", "valor terreno Coyhaique" o "cuánto vale una casa en Mariquina". Además, no requiere mantención: se construye una vez y se actualiza sola con cada ingesta. Es la mejora que más encaja con un sitio mantenido por una sola persona.
- **Contenido de cada página**:
  - número de transacciones y rango de años
  - mediana de UF/m² por destino, usando `getSuperficieRelevante` / `valorUnitario` de `src/features/referenciales/lib/`
  - tendencia por año
  - un mapa chico de la comuna
  - CBR que la cubre, enlazando al directorio
  - enlaces a `/tasacion` (con la comuna precargada) y al mapa completo filtrado
- **Reglas**:
  - Publicar solo comunas con suficientes datos, por ejemplo **30 o más transacciones con superficie split**. El resto queda en `noindex` o no se genera, para evitar páginas pobres (*thin content*) que Google castiga.
  - Mostrar **solo datos agregados**: nunca `comprador`, `vendedor` ni registros individuales identificables (Ley 19.628).
  - Usar medianas, no promedios: los predios agrícolas distorsionan los promedios (ver punto 9).
- **Implementación sugerida**:
  - Ruta `src/app/(public)/referenciales/[comuna]/page.tsx` con ISR (`revalidate` de 1 día) y `generateStaticParams` solo para las comunas que cumplen el umbral.
  - Una query agregada nueva en `src/shared/lib/queries/referenciales.ts`, que sea **una consulta por comuna**, no traer filas al servidor.
  - `metadata` propia por comuna (title y description con la cifra principal), JSON-LD tipo `Dataset` y entrada en `sitemap.ts`.
  - Slug de la comuna normalizado, sin tildes y en minúsculas.
- **Antes de construir**: revisar en Search Console qué búsquedas traen tráfico hoy (punto 16) para confirmar la demanda.

### 22. Red de seguridad: CI y pruebas · M
- **Evidencia**: el repo no tiene CI, Dependabot está desactivado y 3 pruebas de `__tests__/deployment/` fallan porque revisan un despliegue con Docker que ya no se usa.
- **Propuesta**: borrar o actualizar esas pruebas, correr tipos, lint y pruebas en cada push, y activar Dependabot. Sumar capturas con Playwright, que además necesita el modo oscuro.

### 23. Datos estructurados del foro sin `comment` · S
- **Evidencia (2026-12-23)**: Search Console avisó por correo un problema **no crítico** en los datos estructurados de "Foro de debate": falta el campo `comment`. No impide que las páginas aparezcan en Google, pero el aviso advierte que estos problemas podrían pasar a graves.
- **Causa**: `discussionForumPostingJsonLd` (`src/shared/lib/seo/jsonld.ts`) solo declara la cantidad de comentarios en `interactionStatistic`, no los comentarios. `src/app/(public)/foro/[slug]/page.tsx` ya los carga con `listCommentsByThread`, pero no se los pasa.
- **Propuesta**: agregar `comment` con un `Comment` por comentario visible (texto plano, `datePublished` y `author` con nombre y URL), y omitir el campo si el hilo no tiene comentarios.
- **Por revisar**: qué URL marca Search Console. Si es un hilo sin comentarios, el aviso puede seguir ahí y no hay nada que corregir.
- **Verificación**: Prueba de resultados enriquecidos de Google sobre un hilo con comentarios y luego "Validar corrección" en Search Console.

---

## P3 — Más adelante

- **Sofia** (ADR-006, pausada): retomarla solo si los comentarios de la encuesta la piden.

---

## Orden sugerido

### Antes de que cierre la encuesta (2027-03-25)
Lo que mejora el sitio para quien vota, sin apostar a que continúe:

1. **Rápidos**: 7, 20, 21, 6 y 12.
2. **Modo claro más cálido**: fase 0 del 19.
3. **Medir** (16): Search Console y comentarios de la encuesta, para decidir con datos.
4. ~~Base del modo oscuro~~: hecha el 2026-12-22.
5. ~~Modo oscuro completo~~: hecho el 2026-12-22.

### Si la encuesta dice "Sí"
1. Renovar el dominio antes del **2027-04-09**.
2. Terminar el 19 si quedó pendiente, y cerrar 8, 9, 10 y 11.
3. 22, para sostener el sitio con poco esfuerzo.
4. 13 y 17: la portada y las páginas por comuna son la mayor apuesta de tráfico.
5. 14 y 15, según lo que muestren los datos.

### Si dice "No"
1. No empezar nada de tamaño M o L.
2. Avisar en el sitio con fecha clara y permitir que cada usuario se lleve su contenido.
3. Decidir el destino de las herramientas con más visitas: el mapa y los datos ya viven en el SIG.
