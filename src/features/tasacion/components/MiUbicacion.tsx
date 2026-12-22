'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/shared/components/ui/primitives/button';
import type { PredioCatastro } from '../lib/catastro';

const UbicacionMapa = dynamic(() => import('./UbicacionMapa'), {
  ssr: false,
  loading: () => <div className="h-[300px] rounded-md border bg-muted/40 animate-pulse" />,
});

interface Props {
  punto: { lat: number; lng: number } | null;
  predios: PredioCatastro[];
  onPunto: (p: { lat: number; lng: number } | null) => void;
}

const MENSAJES_ERROR: Record<number, string> = {
  1: 'No diste permiso para usar tu ubicación. Puedes activarlo en el navegador o escribir la dirección.',
  2: 'No pudimos obtener tu ubicación. Prueba de nuevo o escribe la dirección.',
  3: 'Tu ubicación tardó demasiado. Prueba de nuevo o escribe la dirección.',
};

/** Botón "Usar mi ubicación" y mapa con pin movible para marcar el predio a tasar. */
export function MiUbicacion({ punto, predios, onPunto }: Props) {
  const [buscando, setBuscando] = useState(false);
  const [precision, setPrecision] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ubicar = () => {
    if (!('geolocation' in navigator)) {
      setError('Este navegador no permite usar la ubicación. Escribe la dirección.');
      return;
    }
    setBuscando(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        setPrecision(pos.coords.accuracy ?? null);
        onPunto({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        setBuscando(false);
        setError(MENSAJES_ERROR[err.code] ?? MENSAJES_ERROR[2]);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={ubicar} disabled={buscando}>
          {buscando ? 'Buscando tu ubicación…' : punto ? 'Volver a mi ubicación' : 'Usar mi ubicación'}
        </Button>
        {punto && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onPunto(null)}>
            Quitar el punto
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {punto && (
        <UbicacionMapa
          lat={punto.lat}
          lng={punto.lng}
          precisionM={precision}
          predios={predios}
          onMover={(lat, lng) => {
            setPrecision(null);
            onPunto({ lat, lng });
          }}
        />
      )}
    </div>
  );
}
