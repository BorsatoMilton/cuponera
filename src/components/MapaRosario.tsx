"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Crosshair, List, Minus, Plus } from "lucide-react";
import {
  CuponPublico,
  emojiPorIcono,
  formatearBeneficioCorto,
} from "@/lib/formato";
import {
  MAP_STYLE_URL,
  OPCIONES_MAPA_2D,
  configurarWorkerMapLibre,
  ocultarEdificios,
} from "@/lib/mapa";

interface Props {
  cupones: CuponPublico[];
  ubicacionUsuario: { lat: number; lng: number };
  onCambiarUbicacionUsuario: (pos: { lat: number; lng: number }) => void;
  seleccionado: CuponPublico | null;
  onSeleccionar: (c: CuponPublico) => void;
  onIrALista: () => void;
}

export default function MapaRosario({
  cupones,
  ubicacionUsuario,
  onCambiarUbicacionUsuario,
  seleccionado,
  onSeleccionar,
  onIrALista,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const couponMarkersRef = useRef<maplibregl.Marker[]>([]);

  const onUbicRef = useRef(onCambiarUbicacionUsuario);
  onUbicRef.current = onCambiarUbicacionUsuario;

  const [zoom, setZoom] = useState(14);
  const [mapaListo, setMapaListo] = useState(false);
  const [mostrarAyuda, setMostrarAyuda] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setMostrarAyuda(false), 8000);
    return () => clearTimeout(t);
  }, []);

  // Inicialización del mapa 2D plano (una sola vez)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    configurarWorkerMapLibre();

    const map = new maplibregl.Map({
      container: el,
      style: MAP_STYLE_URL,
      center: [ubicacionUsuario.lng, ubicacionUsuario.lat],
      zoom: 14,
      ...OPCIONES_MAPA_2D,
    });

    ocultarEdificios(map);
    map.touchZoomRotate.disableRotation();
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-left"
    );

    map.on("load", () => setMapaListo(true));
    map.on("zoomend", () => setZoom(map.getZoom()));

    const userEl = document.createElement("div");
    userEl.className = "zp-user-dot";
    userEl.title = "Tu ubicación (arrastrá para probar distancias)";

    const userMarker = new maplibregl.Marker({
      element: userEl,
      draggable: true,
    })
      .setLngLat([ubicacionUsuario.lng, ubicacionUsuario.lat])
      .addTo(map);

    userMarker.on("dragstart", () => setMostrarAyuda(false));
    userMarker.on("dragend", () => {
      const pos = userMarker.getLngLat();
      onUbicRef.current({ lat: pos.lat, lng: pos.lng });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);

    mapRef.current = map;
    userMarkerRef.current = userMarker;

    return () => {
      ro.disconnect();
      couponMarkersRef.current.forEach((m) => m.remove());
      couponMarkersRef.current = [];
      userMarker.remove();
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar posición del marcador del usuario si cambia desde GPS
  useEffect(() => {
    userMarkerRef.current?.setLngLat([
      ubicacionUsuario.lng,
      ubicacionUsuario.lat,
    ]);
  }, [ubicacionUsuario]);

  // Vuelo suave al seleccionar un cupón
  useEffect(() => {
    if (seleccionado && mapRef.current) {
      const movil = window.innerWidth < 640;
      mapRef.current.flyTo({
        center: [Number(seleccionado.longitud), Number(seleccionado.latitud)],
        zoom: Math.max(mapRef.current.getZoom(), 15.2),
        offset: [0, movil ? -120 : 0],
        speed: 1.4,
        essential: true,
      });
    }
  }, [seleccionado]);

  // Renderizado de pines estilo Zonaprop (etiqueta + punto exacto)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    couponMarkersRef.current.forEach((m) => m.remove());
    couponMarkersRef.current = [];

    const modoCompacto = zoom < 13;

    cupones.forEach((c) => {
      const esSel = seleccionado?.id === c.id;
      const corto = formatearBeneficioCorto(c.tipo_beneficio, c.valor);
      const emoji = emojiPorIcono(c.rubro_icono);

      const wrapper = document.createElement("div");
      wrapper.className = `zp-pin-wrapper ${esSel ? "seleccionado" : ""}`;
      wrapper.setAttribute("role", "button");
      wrapper.setAttribute("aria-label", `${c.comercio_nombre}: ${corto}`);

      if (modoCompacto) {
        wrapper.innerHTML = `<div class="zp-pin-compacto" style="background:${c.rubro_color}">${emoji}</div>`;
      } else {
        wrapper.innerHTML = `
          <div class="zp-pin-pill" style="background:${c.rubro_color}">
            <span>${emoji}</span>
            <span>${corto}</span>
          </div>
          <div class="zp-pin-dot" style="background:${c.rubro_color}"></div>
        `;
      }

      wrapper.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSeleccionar(c);
      });

      const marker = new maplibregl.Marker({
        element: wrapper,
        anchor: modoCompacto ? "center" : "bottom",
      })
        .setLngLat([Number(c.longitud), Number(c.latitud)])
        .addTo(map);

      couponMarkersRef.current.push(marker);
    });
  }, [cupones, seleccionado, zoom, onSeleccionar]);

  function centrarEnUsuario() {
    mapRef.current?.flyTo({
      center: [ubicacionUsuario.lng, ubicacionUsuario.lat],
      zoom: 14.5,
      speed: 1.4,
    });
  }

  function cambiarZoom(delta: number) {
    if (!mapRef.current) return;
    mapRef.current.zoomTo(mapRef.current.getZoom() + delta, { duration: 250 });
  }

  return (
    <div className="mapa-vectorial-wrap relative h-full w-full bg-slate-100 dark:bg-slate-900">
      <div ref={containerRef} className="h-full w-full" />

      {!mapaListo && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-slate-100/90 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-slate-600 shadow-md dark:bg-slate-800 dark:text-slate-200">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-marca-500 border-t-transparent" />
            Cargando mapa de Rosario...
          </div>
        </div>
      )}

      {/* Píldora flotante superior central estilo Zonaprop */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-3">
        <button
          type="button"
          onClick={onIrALista}
          className="pointer-events-auto flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-800 shadow-lg shadow-slate-900/10 ring-1 ring-slate-900/5 transition hover:bg-slate-50 active:scale-95 dark:bg-slate-900 dark:text-slate-100 dark:ring-white/10"
        >
          <span className="h-2 w-2 rounded-full bg-marca-500" />
          <span>
            {cupones.length}{" "}
            {cupones.length === 1 ? "cupón activo" : "cupones activos"} cerca tuyo
          </span>
          <span className="text-marca-500 underline underline-offset-2">
            Ver listado
          </span>
        </button>
      </div>

      {/* Controles flotantes unificados inferior derecho */}
      <div className="absolute bottom-6 right-3 z-20 flex flex-col overflow-hidden rounded-2xl bg-white shadow-lg shadow-slate-900/15 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10">
        <button
          type="button"
          onClick={centrarEnUsuario}
          title="Volver a mi ubicación"
          aria-label="Volver a mi ubicación"
          className="flex h-11 w-11 items-center justify-center text-marca-500 transition hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Crosshair className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => cambiarZoom(1)}
          aria-label="Acercar mapa"
          className="flex h-10 w-11 items-center justify-center border-t border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => cambiarZoom(-1)}
          aria-label="Alejar mapa"
          className="flex h-10 w-11 items-center justify-center border-t border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onIrALista}
          title="Ver listado"
          aria-label="Ver listado"
          className="hidden h-10 w-11 items-center justify-center border-t border-slate-200 text-slate-700 hover:bg-slate-50 sm:flex dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <List className="h-4 w-4" />
        </button>
      </div>

      {/* Ayuda sutil que se desvanece sola */}
      <div
        className={`pointer-events-none absolute bottom-9 left-3 z-20 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-md ring-1 ring-slate-900/5 transition-opacity duration-500 dark:bg-slate-900/95 dark:text-slate-300 dark:ring-white/10 ${
          mostrarAyuda ? "opacity-100" : "opacity-0"
        }`}
      >
        Arrastrá el punto azul para probar distancias
      </div>
    </div>
  );
}