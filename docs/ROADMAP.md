# Roadmap de producto — UX/UI

**Fecha del diagnóstico**: 2026-12-04
**Contexto**: el dominio vence el 2027-04-09 y la encuesta `/encuesta` (cierra 2027-03-25) decide si se renueva. Este roadmap lista lo más débil y lo más feo del sitio hoy, ordenado por prioridad, para saber por dónde partir si la comunidad vota por continuar.

**Método**: recorrido del sitio en producción (`www.inmogrid.cl`) con Playwright en desktop (1280 px) y móvil (390 px), en modo claro y oscuro, como visitante anónimo. Páginas revisadas: `/` (foro), `/foro/[slug]`, `/tasacion`, `/referenciales`, `/directorio`, `/eventos`. Cada punto incluye la evidencia, dónde está en el código y una propuesta de solución.

Esfuerzo: **S** = menos de 2 h · **M** = medio día a 1 día · **L** = varios días.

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

### 10. Directorio desprolijo · S
- **Evidencia**: nombres en mayúsculas ("NOMBRE APELLIDO"), tarjetas de altura dispareja (algunas sin profesión ni descripción) y una sección "Publicaciones del blog" que no pertenece a un directorio.
- **Propuesta**: normalizar a capitalización de título solo para mostrar, tarjetas de altura fija con un placeholder ("Profesión no indicada") y sacar el blog de esta página.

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

---

## P3 — Más adelante

- **Modo oscuro completo** (si se quiere): tokens dark para todos los colores, toggle manual y `darkMode: 'class'` aplicado. Reemplaza el arreglo del punto 1.
- **Sofia** (ADR-006, pausada): retomarla solo si los comentarios de la encuesta la piden.

---

## Orden sugerido si la encuesta dice "Sí"

1. **Semana 1 (P0 completo + 6, 7)**: todo es esfuerzo S y elimina lo que hoy se ve roto o abandonado.
2. **Semana 2 (8, 9, 10, 11, 12)**: pulido de mapa, directorio y feed.
3. **Después**: P2 guiado por Search Console y los comentarios de la encuesta.
