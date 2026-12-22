import L from 'leaflet';
import { destinoLabel } from '../destino';
import { montoCLP } from './format';
import type { PuntoTesela } from './manifest';

/**
 * Fichas de la capa de teselas. Viven en el DOM de Leaflet (fuera de React),
 * así que se arman con nodos de texto: nunca `innerHTML` con datos del tile.
 * La lista de transacciones apiladas viene de `listaApilados` del SIG
 * (sig.gabrielpantoja.cl, commit 8dee765, `src/lib/transacciones-tiles.ts`).
 */

export interface OpcionesFicha {
  /** Abre el modal de reporte. Solo se ofrece en registros curados (los del SII no son reportables acá). */
  onReport?: (p: PuntoTesela) => void;
  /** Admin/superadmin: ofrece «Ver datos completos» (`GET /api/referenciales/[id]`). */
  admin?: boolean;
}

const POR_PAGINA = 8;
const ID_CURADA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Origen y calidad del punto, con los textos del SIG. En público la fuente oficial se cita solo como «SII». */
export function lineaOrigen(p: Pick<PuntoTesela, 'fuente' | 'calidad' | 'corregida'>): string {
  const base =
    p.fuente === 'curada'
      ? 'Registro curado'
      : p.calidad === 0
        ? 'SII · precio contrastado con el avalúo fiscal'
        : 'SII · precio sin contraste con el avalúo';
  return p.corregida ? `${base} · con corrección` : base;
}

export function esIdCurada(id: string | null): id is string {
  return id != null && ID_CURADA.test(id);
}

function fechaCorta(p: PuntoTesela): string {
  const f = p.fechaEscritura ?? p.fechaInscripcion;
  return f ? `${f.slice(8, 10)}-${f.slice(5, 7)}-${f.slice(0, 4)}` : 's/f';
}

function montoCorto(p: PuntoTesela): string {
  if (p.montoUf != null) return `UF ${Math.round(p.montoUf).toLocaleString('es-CL')}`;
  if (p.monto != null) return montoCLP(p.monto);
  return 'sin monto';
}

function linea(texto: string, estilo = ''): HTMLElement {
  const d = document.createElement('div');
  d.style.cssText = estilo;
  d.textContent = texto;
  return d;
}

/** Ficha de un punto: datos, origen/calidad y acciones. */
export function fichaPunto(p: PuntoTesela, opts: OpcionesFicha, popup: L.Popup): HTMLElement {
  const raiz = document.createElement('div');
  raiz.style.cssText = 'font-size:0.8rem;line-height:1.45;min-width:210px';
  raiz.append(linea(`${p.comuna || 'Sin comuna'}${p.anio ? ` · ${p.anio}` : ''}`, 'font-weight:600;font-size:0.92rem'));
  if (p.predio) raiz.append(linea(p.predio));
  if (p.monto != null || p.montoUf != null) {
    const partes = [p.monto != null ? montoCLP(p.monto) : null, p.montoUf != null ? `${p.montoUf.toLocaleString('es-CL', { maximumFractionDigits: 2 })} UF` : null];
    raiz.append(linea(partes.filter(Boolean).join(' · '), 'color:rgb(var(--text-yellow-700, 161 98 7));font-weight:500'));
  }
  if (p.superficie != null) raiz.append(linea(`Superficie: ${p.superficie.toLocaleString('es-CL')} m²`));
  const dl = destinoLabel(p.destino);
  if (dl) raiz.append(linea(`Destino: ${dl}`));
  if (p.rol) raiz.append(linea(`ROL: ${p.rol}`, 'opacity:.8'));
  if (p.fojas || p.numero != null) raiz.append(linea(`Fojas ${p.fojas ?? '—'} · Nº ${p.numero ?? '—'} · Año ${p.anio ?? '—'}`, 'opacity:.8'));
  if (p.conservador) raiz.append(linea(`CBR: ${p.conservador}`, 'opacity:.8'));
  if (p.fechaEscritura ?? p.fechaInscripcion) raiz.append(linea(`Escritura: ${fechaCorta(p)}`, 'opacity:.8'));
  raiz.append(linea(lineaOrigen(p), 'margin-top:.35rem;font-size:0.72rem;opacity:.75;font-style:italic'));

  if (opts.admin && esIdCurada(p.id)) raiz.append(botonDatosCompletos(p.id, popup));
  if (opts.onReport && esIdCurada(p.id)) {
    const b = boton('⚠ Reportar dato dudoso', () => opts.onReport?.(p));
    b.style.cssText += ';width:100%;margin-top:.5rem;border-color:rgb(var(--border-red-200, 254 202 202));background:rgb(var(--bg-red-50, 254 242 242));color:rgb(var(--text-red-600, 220 38 38));font-weight:500';
    raiz.append(b);
  }
  return raiz;
}

function boton(texto: string, accion: () => void, deshabilitado = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.disabled = deshabilitado;
  b.style.cssText = 'border:1px solid rgb(var(--border-gray-300, 204 204 204));border-radius:4px;padding:.15rem .45rem;background:rgb(var(--card));cursor:pointer;font-size:0.75rem';
  L.DomEvent.on(b, 'click', (ev) => {
    L.DomEvent.stop(ev);
    accion();
  });
  return b;
}

interface DatosCompletos {
  comprador?: string;
  vendedor?: string;
  observaciones?: string;
}

/** Botón de admin: los datos personales se piden de a uno, nunca viajan en lote. */
function botonDatosCompletos(id: string, popup: L.Popup): HTMLElement {
  const cont = document.createElement('div');
  cont.style.marginTop = '.5rem';
  const b = boton('Ver datos completos', () => {
    b.disabled = true;
    b.textContent = 'Cargando…';
    fetch(`/api/referenciales/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((res: { data?: DatosCompletos }) => {
        const d = res.data ?? {};
        b.remove();
        cont.append(linea(`Comprador: ${d.comprador ?? '—'}`), linea(`Vendedor: ${d.vendedor ?? '—'}`));
        if (d.observaciones) cont.append(linea(`Obs.: ${d.observaciones}`, 'opacity:.8'));
        popup.update();
      })
      .catch(() => {
        b.disabled = false;
        b.textContent = 'No se pudo cargar. Reintentar';
      });
  });
  cont.append(b);
  return cont;
}

/** Abre una ficha (un punto) o la lista paginada de transacciones apiladas en el mismo punto. */
export function abrirFicha(map: L.Map, puntos: PuntoTesela[], opts: OpcionesFicha): void {
  if (puntos.length === 0) return;
  const popup = L.popup({ maxWidth: 320 }).setLatLng(L.latLng(puntos[0].lat, puntos[0].lng));
  popup.setContent(puntos.length === 1 ? fichaPunto(puntos[0], opts, popup) : listaApilados(puntos, opts, popup));
  popup.openOn(map);
}

function listaApilados(puntos: PuntoTesela[], opts: OpcionesFicha, popup: L.Popup): HTMLElement {
  const raiz = document.createElement('div');
  raiz.style.cssText = 'font-size:0.8rem;line-height:1.45;min-width:230px';
  let pagina = 0;
  const paginas = Math.ceil(puntos.length / POR_PAGINA);

  const verLista = () => {
    raiz.replaceChildren();
    raiz.append(linea(`${puntos.length} transacciones en este punto`, 'font-weight:600;font-size:0.92rem;margin-bottom:.35rem'));
    const ul = document.createElement('ul');
    ul.style.cssText = 'list-style:none;margin:0;padding:0';
    for (const p of puntos.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)) {
      const li = document.createElement('li');
      li.style.cssText = 'padding:.2rem 0;border-top:1px solid rgb(var(--border-gray-200, 238 238 238));cursor:pointer';
      li.textContent = `${fechaCorta(p)} · ${montoCorto(p)}${p.destino ? ` · ${p.destino}` : ''}${p.rol ? ` · ROL ${p.rol}` : ''}`;
      L.DomEvent.on(li, 'click', (ev) => {
        L.DomEvent.stop(ev);
        verFicha(p);
      });
      ul.append(li);
    }
    raiz.append(ul);
    if (paginas > 1) {
      const nav = document.createElement('div');
      nav.style.cssText = 'display:flex;gap:.4rem;align-items:center;margin-top:.35rem';
      const info = document.createElement('span');
      info.textContent = `${pagina + 1} / ${paginas}`;
      nav.append(
        boton('‹', () => { pagina -= 1; verLista(); }, pagina === 0),
        info,
        boton('›', () => { pagina += 1; verLista(); }, pagina >= paginas - 1),
      );
      raiz.append(nav);
    }
    popup.update();
  };

  const verFicha = (p: PuntoTesela) => {
    raiz.replaceChildren();
    raiz.append(boton('← volver', verLista));
    const f = document.createElement('div');
    f.style.marginTop = '.35rem';
    f.append(fichaPunto(p, opts, popup));
    raiz.append(f);
    popup.update();
  };

  verLista();
  return raiz;
}
