'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PredioCatastro } from '../lib/catastro';

const PIN_ICON = L.divIcon({
  className: '',
  html:
    '<span style="display:block;width:22px;height:22px;border-radius:50%;background:#f5b400;' +
    'border:3px solid #fff;box-shadow:0 0 0 2px #1f1f1f,0 2px 6px rgba(0,0,0,.5)"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

interface Props {
  lat: number;
  lng: number;
  /** Precisión del GPS en metros, para dibujar el círculo */
  precisionM?: number | null;
  predios?: PredioCatastro[];
  onMover: (lat: number, lng: number) => void;
}

function Recentrar({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map.getBounds().contains([lat, lng])) map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
}

function ClicMueve({ onMover }: { onMover: Props['onMover'] }) {
  useMapEvents({ click: (e) => onMover(e.latlng.lat, e.latlng.lng) });
  return null;
}

/** Mapa para marcar el predio: el pin parte en la ubicación del teléfono y se arrastra o se toca para moverlo. */
export default function UbicacionMapa({ lat, lng, precisionM, predios = [], onMover }: Props) {
  const [satelite, setSatelite] = useState(true);
  return (
    <div className="space-y-1">
      <div className="relative w-full h-[300px] rounded-md border overflow-hidden">
        <MapContainer center={[lat, lng]} zoom={18} maxZoom={19} className="h-full w-full">
          {satelite ? (
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Imágenes © Esri"
              maxZoom={19}
            />
          ) : (
            <TileLayer
              className="base-tiles"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="© OpenStreetMap"
              maxZoom={19}
            />
          )}
          {precisionM != null && precisionM > 0 && precisionM < 500 && (
            <Circle center={[lat, lng]} radius={precisionM} pathOptions={{ weight: 1, fillOpacity: 0.08 }} />
          )}
          {predios
            .filter((p) => p.lat != null && p.lng != null)
            .map((p) => (
              <Circle
                key={`${p.comuna}-${p.rol}`}
                center={[p.lat!, p.lng!]}
                radius={2}
                pathOptions={{ color: '#f5b400', weight: 2, fillOpacity: 0.9 }}
              />
            ))}
          <Marker
            position={[lat, lng]}
            icon={PIN_ICON}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const p = (e.target as L.Marker).getLatLng();
                onMover(p.lat, p.lng);
              },
            }}
          />
          <ClicMueve onMover={onMover} />
          <Recentrar lat={lat} lng={lng} />
        </MapContainer>
        <button
          type="button"
          onClick={() => setSatelite((v) => !v)}
          className="absolute right-2 top-2 z-[1000] rounded bg-background/90 px-2 py-1 text-xs shadow"
        >
          {satelite ? 'Mapa' : 'Satélite'}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Arrastra el pin (o toca el mapa) hasta tu predio. Los puntos amarillos son predios del
        catastro SII con datos.
      </p>
    </div>
  );
}
