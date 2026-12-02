"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Crosshair, Minus, Plus } from "lucide-react";
import { CuponPublico, formatearBeneficioPin } from "@/lib/formato";
import { svgRubro } from "@/lib/iconos";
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
}

export default function MapaRosario({
  cupones,
  ubicacionUsuario,
  onCambiarUbicacionUsuario,
  seleccionado,
  onSeleccionar,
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
      "bottom-right"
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
      // Dejamos el pin a la vista: en escritorio la ficha ocupa la derecha,
      // en móvil ocupa la parte de abajo.
      const escritorio = window.innerWidth >= 1024;
      mapRef.current.flyTo({
        center: [Number(seleccionado.longitud), Number(seleccionado.latitud)],
        zoom: Math.max(mapRef.current.getZoom(), 15.2),
        offset: escritorio ? [-190, 40] : [0, -170],
        speed: 1.4,
        essential: true,
      });
    }
  }, [seleccionado]);

  // Pines: pastilla blanca con ícono de rubro + beneficio; la seleccionada en color de marca
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    couponMarkersRef.current.forEach((m) => m.remove());
    couponMarkersRef.current = [];

    const modoCompacto = zoom < 13;

    cupones.forEach((c) => {
      const esSel = seleccionado?.id === c.id;
      const corto = formatearBeneficioPin(c.tipo_beneficio, c.valor);
      const icono = svgRubro(c.rubro_icono, esSel ? 16 : 14);

      const wrapper = document.createElement("div");
      wrapper.className = `cl-pin ${esSel ? "sel" : ""}`;
      wrapper.setAttribute("role", "button");
      wrapper.setAttribute("tabindex", "0");
      wrapper.setAttribute(
        "aria-label",
        `${c.comercio_nombre}, ${corto}${esSel ? ", seleccionado" : ""}`
      );

      if (modoCompacto) {
        wrapper.innerHTML = `<div class="cl-pin-compacto">${icono}</div>`;
      } else {
        const texto = document.createElement("span");
        texto.textContent = corto;
        wrapper.innerHTML = `<div class="cl-pin-pill"><span class="cl-pin-ico">${icono}</span></div><div class="cl-pin-tip"></div>`;
        wrapper.firstElementChild?.appendChild(texto);
      }

      wrapper.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          onSeleccionar(c);
        }
      });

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
    <div className="mapa-vectorial-wrap relative h-full w-full bg-cl-surface-2">
      <div ref={containerRef} className="h-full w-full" />

      {!mapaListo && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-slate-100/90 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-slate-600 shadow-md dark:bg-slate-800 dark:text-slate-200">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-marca-500 border-t-transparent" />
            Cargando mapa de Rosario...
          </div>
        </div>
      )}

      {/* Controles: escritorio abajo a la izquierda (como el diseño) */}
      <div className="absolute bottom-4 left-4 z-20 hidden flex-col overflow-hidden rounded-[14px] border border-cl-border bg-cl-overlay lg:flex">
        <button
          type="button"
          onClick={centrarEnUsuario}
          aria-label="Centrar en mi ubicación"
          className="flex h-12 w-12 items-center justify-center border-b border-cl-border text-cl-info transition hover:bg-cl-surface-2"
        >
          <Crosshair className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => cambiarZoom(1)}
          aria-label="Acercar"
          className="flex h-12 w-12 items-center justify-center border-b border-cl-border text-cl-fg transition hover:bg-cl-surface-2"
        >
          <Plus className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => cambiarZoom(-1)}
          aria-label="Alejar"
          className="flex h-12 w-12 items-center justify-center text-cl-fg transition hover:bg-cl-surface-2"
        >
          <Minus className="h-5 w-5" />
        </button>
      </div>

      {/* Móvil: solo "centrar en mí", debajo de la barra de búsqueda flotante */}
      <button
        type="button"
        onClick={centrarEnUsuario}
        aria-label="Centrar en mi ubicación"
        className="absolute right-3 top-[196px] z-20 flex h-12 w-12 items-center justify-center rounded-[14px] border border-cl-border bg-cl-overlay text-cl-info shadow-lg lg:hidden"
      >
        <Crosshair className="h-5 w-5" />
      </button>

      {/* Ayuda sutil que se desvanece sola */}
      <div
        className={`pointer-events-none absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 rounded-full border border-cl-border bg-cl-overlay px-3.5 py-1.5 text-xs font-semibold text-cl-muted transition-opacity duration-500 lg:block ${
          mostrarAyuda ? "opacity-100" : "opacity-0"
        }`}
      >
        Arrastrá el punto azul para probar distancias
      </div>
    </div>
  );
}