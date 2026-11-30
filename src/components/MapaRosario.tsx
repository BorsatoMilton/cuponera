"use client";

import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import {
  CuponPublico,
  emojiPorIcono,
  formatearBeneficioCorto,
} from "@/lib/formato";

interface Props {
  cupones: CuponPublico[];
  ubicacionUsuario: { lat: number; lng: number };
  onCambiarUbicacionUsuario: (pos: { lat: number; lng: number }) => void;
  seleccionado: CuponPublico | null;
  onSeleccionar: (c: CuponPublico) => void;
}

function ControlMapa({
  seleccionado,
  ubicacionUsuario,
  centrarTrigger,
  onZoomChange,
}: {
  seleccionado: CuponPublico | null;
  ubicacionUsuario: { lat: number; lng: number };
  centrarTrigger: number;
  onZoomChange: (z: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    zoomend: () => onZoomChange(map.getZoom()),
  });

  useEffect(() => {
    if (seleccionado) {
      map.flyTo([seleccionado.latitud, seleccionado.longitud], Math.max(map.getZoom(), 15), {
        duration: 0.6,
      });
    }
  }, [seleccionado, map]);

  useEffect(() => {
    if (centrarTrigger > 0) {
      map.flyTo([ubicacionUsuario.lat, ubicacionUsuario.lng], 14, { duration: 0.6 });
    }
  }, [centrarTrigger, ubicacionUsuario, map]);

  return null;
}

const iconoUsuario = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.28);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export default function MapaRosario({
  cupones,
  ubicacionUsuario,
  onCambiarUbicacionUsuario,
  seleccionado,
  onSeleccionar,
}: Props) {
  const [zoom, setZoom] = useState(14);
  const [centrarTrigger, setCentrarTrigger] = useState(0);

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[ubicacionUsuario.lat, ubicacionUsuario.lng]}
        zoom={14}
        className="h-full w-full"
        zoomControl={false}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ControlMapa
          seleccionado={seleccionado}
          ubicacionUsuario={ubicacionUsuario}
          centrarTrigger={centrarTrigger}
          onZoomChange={setZoom}
        />

        {/* Punto del usuario arrastrable para probar distancias */}
        <Marker
          position={[ubicacionUsuario.lat, ubicacionUsuario.lng]}
          icon={iconoUsuario}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const pos = e.target.getLatLng();
              onCambiarUbicacionUsuario({ lat: pos.lat, lng: pos.lng });
            },
          }}
        />

        {/* Pines de cupones por rubro */}
        {cupones.map((c) => {
          const esSel = seleccionado?.id === c.id;
          const corto = formatearBeneficioCorto(c.tipo_beneficio, c.valor);
          const emoji = emojiPorIcono(c.rubro_icono);

          const html =
            zoom < 13
              ? `<div class="pin-cupon-icono" style="background:${c.rubro_color}">${emoji}</div>`
              : `<div class="pin-cupon ${esSel ? "seleccionado" : ""}" style="background:${c.rubro_color}"><span>${emoji}</span><span>${corto}</span></div>`;

          const icon = L.divIcon({
            className: "",
            html,
            iconSize: zoom < 13 ? [34, 34] : [88, 32],
            iconAnchor: zoom < 13 ? [17, 17] : [44, 16],
          });

          return (
            <Marker
              key={c.id}
              position={[c.latitud, c.longitud]}
              icon={icon}
              eventHandlers={{
                click: () => onSeleccionar(c),
              }}
            />
          );
        })}
      </MapContainer>

      <button
        type="button"
        onClick={() => setCentrarTrigger((n) => n + 1)}
        title="Volver a mi ubicación"
        className="absolute bottom-5 right-4 z-[400] flex h-12 w-12 items-center justify-center rounded-full bg-white text-stone-800 shadow-lg border border-stone-200 dark:bg-stone-900 dark:text-stone-100 dark:border-stone-700 active:scale-95"
      >
        📍
      </button>

      <div className="pointer-events-none absolute bottom-5 left-3 z-[400] rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-medium text-stone-700 shadow dark:bg-stone-900/90 dark:text-stone-200">
        Arrastrá el punto azul para probar distancias
      </div>
    </div>
  );
}
