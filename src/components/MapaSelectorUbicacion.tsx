"use client";

import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

interface Props {
  latitud: number;
  longitud: number;
  onCambiar: (lat: number, lng: number, direccionSugerida?: string) => void;
}

function MoverVista({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 16);
  }, [lat, lng, map]);
  return null;
}

const pinLocal = L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#e65100;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:grid;place-items:center;color:#fff;font-size:14px;">🏪</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

interface Sugerencia {
  display_name: string;
  lat: string;
  lon: string;
}

export default function MapaSelectorUbicacion({
  latitud,
  longitud,
  onCambiar,
}: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [buscando, setBuscando] = useState(false);

  async function buscarDireccion() {
    if (busqueda.trim().length < 3) return;
    setBuscando(true);
    try {
      const q = encodeURIComponent(`${busqueda.trim()}, Rosario, Santa Fe, Argentina`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${q}`
      );
      const data = (await res.json()) as Sugerencia[];
      setSugerencias(data);
    } catch {
      setSugerencias([]);
    } finally {
      setBuscando(false);
    }
  }

  function usarMiUbicacion() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      onCambiar(pos.coords.latitude, pos.coords.longitude);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar calle y altura en Rosario..."
          className="h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-900"
        />
        <button
          type="button"
          onClick={buscarDireccion}
          disabled={buscando}
          className="h-11 rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white dark:bg-stone-100 dark:text-stone-900"
        >
          {buscando ? "..." : "Buscar"}
        </button>
      </div>

      {sugerencias.length > 0 && (
        <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white text-sm dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
          {sugerencias.map((s, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onCambiar(Number(s.lat), Number(s.lon), s.display_name.split(",").slice(0, 2).join(","));
                  setSugerencias([]);
                  setBusqueda("");
                }}
                className="w-full px-3 py-2.5 text-left hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {s.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={usarMiUbicacion}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-stone-100 text-sm font-semibold text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
      >
        📍 Usar mi ubicación actual
      </button>

      <div className="h-56 w-full overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800">
        <MapContainer center={[latitud, longitud]} zoom={16} className="h-full w-full">
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MoverVista lat={latitud} lng={longitud} />
          <Marker
            position={[latitud, longitud]}
            icon={pinLocal}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const pos = e.target.getLatLng();
                onCambiar(pos.lat, pos.lng);
              },
            }}
          />
        </MapContainer>
      </div>
      <p className="text-xs text-stone-500">
        Arrastrá el pin sobre el mapa para ajustar la puerta exacta del local.
      </p>
    </div>
  );
}
