'use client';

import { useEffect, useRef } from 'react';
import { Input } from '@/shared/components/ui/primitives/input';
import { Label } from '@/shared/components/ui/primitives/label';
import ComunaAutocomplete from '@/shared/components/ui/forms/ComunaAutocomplete';
import { normalizarRol, type PredioCatastro } from '../lib/catastro';
import type { AppraisalInput } from '../lib/types';
import { useCatastro } from '../hooks/useCatastro';
import { CatastroAviso } from './CatastroAviso';
import { MiUbicacion } from './MiUbicacion';

type Punto = { lat: number; lng: number };

interface Props {
  form: Partial<AppraisalInput>;
  set: <K extends keyof AppraisalInput>(k: K, v: AppraisalInput[K] | undefined) => void;
  predioSii: PredioCatastro | null;
  setPredioSii: (p: PredioCatastro | null) => void;
  punto: Punto | null;
  setPunto: (p: Punto | null) => void;
}

/** "LYNCH 940 DPTO D 32" → "Lynch 940 Dpto D 32" */
function titulo(s: string): string {
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

/** Comuna, dirección, rol y "mi ubicación", con la búsqueda del predio en el catastro SII. */
export function PredioSection({ form, set, predioSii, setPredioSii, punto, setPunto }: Props) {
  const { busqueda, cargando, buscar, limpiar } = useCatastro();
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current); }, []);

  const elegir = (p: PredioCatastro, desdeUbicacion = false) => {
    setPredioSii(p);
    set('rol', p.rol);
    if (!form.comuna || desdeUbicacion) set('comuna', p.comuna);
    if (!form.direccion || desdeUbicacion) set('direccion', titulo(p.direccion));
  };

  const buscarPorTexto = async (cambio: { direccion?: string; rol?: string }) => {
    const comuna = form.comuna;
    if (!comuna || punto) return;
    const rol = normalizarRol(cambio.rol ?? form.rol);
    const direccion = cambio.direccion ?? form.direccion;
    if (!rol && (!direccion || direccion.length < 4)) return;
    setPredioSii(null);
    const r = await buscar(rol ? { comuna, rol } : { comuna, direccion });
    if (r?.estado === 'unico' && r.predio) elegir(r.predio);
  };

  const moverPunto = (p: Punto | null) => {
    setPunto(p);
    set('lat', p?.lat);
    set('lng', p?.lng);
    setPredioSii(null);
    if (espera.current) clearTimeout(espera.current);
    if (!p) { limpiar(); return; }
    espera.current = setTimeout(async () => {
      const r = await buscar({ lat: p.lat, lng: p.lng });
      if (!r) return;
      if (r.estado === 'unico' && r.predio) elegir(r.predio, true);
      else if (r.comunaSugerida) set('comuna', r.comunaSugerida);
    }, 350);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Label>¿Dónde está la propiedad?</Label>
        <MiUbicacion punto={punto} predios={busqueda?.via === 'ubicacion' ? busqueda.candidatos : []} onPunto={moverPunto} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comuna">Comuna</Label>
        <ComunaAutocomplete
          value={form.comuna ?? ''}
          onChange={(v) => {
            set('comuna', v);
            if (predioSii && predioSii.comuna.toLowerCase() !== (v ?? '').toLowerCase()) setPredioSii(null);
          }}
          placeholder="Ej: Talca, Santiago, Viña del Mar..."
        />
      </div>

      {!punto && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="direccion">
              Dirección
              <span className="ml-1 text-muted-foreground">(opcional — calle y número)</span>
            </Label>
            <Input
              id="direccion"
              type="text"
              placeholder="Ej: Av. Providencia 1234, depto 501"
              value={form.direccion ?? ''}
              onChange={(e) => set('direccion', e.target.value || undefined)}
              onBlur={(e) => buscarPorTexto({ direccion: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rol">
              Rol SII <span className="text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="rol"
              type="text"
              inputMode="numeric"
              placeholder="Ej: 970-18"
              value={form.rol ?? ''}
              onChange={(e) => set('rol', e.target.value || undefined)}
              onBlur={(e) => buscarPorTexto({ rol: e.target.value })}
            />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            Con una dirección exacta se comparan las ventas más cercanas (hasta 5 km) y, si el predio
            está en el catastro del SII, se completan las superficies que dejes en blanco.
          </p>
        </div>
      )}

      <CatastroAviso
        busqueda={busqueda}
        cargando={cargando}
        elegido={predioSii}
        destinoFormulario={form.destino ?? 'H'}
        onElegir={(p) => elegir(p, busqueda?.via === 'ubicacion')}
        onCambiar={() => setPredioSii(null)}
        onUsarDestino={(d) => set('destino', d)}
      />
    </div>
  );
}
