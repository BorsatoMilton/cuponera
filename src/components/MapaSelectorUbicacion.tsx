"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Crosshair, Search } from "lucide-react";
import {
  MAP_STYLE_URL,
  OPCIONES_MAPA_2D,
  configurarWorkerMapLibre,
  ocultarEdificios,
} from "@/lib/mapa";

interface Props {
  latitud: number;
  longitud: number;
  onCambiar: (lat: number, lng: number, direccionSugerida?: string) => void;
}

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onCambiarRef = useRef(onCambiar);
  onCambiarRef.current = onCambiar;

  const [busqueda, setBusqueda] = useState("");
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    configurarWorkerMapLibre();

    const map = new maplibregl.Map({
      container: el,
      style: MAP_STYLE_URL,
      center: [longitud, latitud],
      zoom: 15.8,
      ...OPCIONES_MAPA_2D,
    });

    ocultarEdificios(map);
    map.touchZoomRotate.disableRotation();

    const pinEl = document.createElement("div");
    pinEl.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:grab;">
        <div style="width:36px;height:36px;border-radius:12px;background:#FF5500;border:2.5px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,0.32);display:grid;place-items:center;font-size:17px;">🏪</div>
        <div style="width:10px;height:10px;border-radius:9999px;background:#FF5500;border:2px solid #fff;margin-top:3px;"></div>
      </div>
    `;

    const marker = new maplibregl.Marker({
      element: pinEl,
      draggable: true,
      anchor: "bottom",
    })
      .setLngLat([longitud, latitud])
      .addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLngLat();
      onCambiarRef.current(pos.lat, pos.lng);
    });

    map.on("click", (ev) => {
      marker.setLngLat(ev.lngLat);
      onCambiarRef.current(ev.lngLat.lat, ev.lngLat.lng);
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      ro.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLngLat([longitud, latitud]);
      mapRef.current.flyTo({ center: [longitud, latitud], zoom: 16, speed: 1.5 });
    }
  }, [latitud, longitud]);

  async function buscarDireccion() {
    if (busqueda.trim().length < 3) return;
    setBuscando(true);
    try {
      const q = encodeURIComponent(
        `${busqueda.trim()}, Rosario, Santa Fe, Argentina`
      );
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
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                buscarDireccion();
              }
            }}
            placeholder="Buscar calle y altura en Rosario..."
            className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={buscarDireccion}
          disabled={buscando}
          className="h-11 rounded-xl bg-marca-500 px-4 text-sm font-bold text-white transition hover:bg-marca-600 disabled:opacity-50"
        >
          {buscando ? "..." : "Buscar"}
        </button>
      </div>

      {sugerencias.length > 0 && (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {sugerencias.map((s, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onCambiar(
                    Number(s.lat),
                    Number(s.lon),
                    s.display_name.split(",").slice(0, 2).join(",")
                  );
                  setSugerencias([]);
                  setBusqueda("");
                }}
                className="w-full px-3.5 py-2.5 text-left text-xs font-medium hover:bg-marca-50 dark:hover:bg-slate-800"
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
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-100 text-sm font-bold text-slate-800 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      >
        <Crosshair className="h-4 w-4 text-marca-500" />
        Usar mi ubicación actual
      </button>

      <div className="mapa-vectorial-wrap h-60 w-full overflow-hidden rounded-2xl border border-slate-200 shadow-inner dark:border-slate-800">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      <p className="text-xs text-slate-500">
        Tocá el mapa o arrastrá el pin naranja hasta la puerta exacta del local.
      </p>
    </div>
  );
}