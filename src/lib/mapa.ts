import * as maplibregl from "maplibre-gl";

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

let workerConfigurado = false;

export function configurarWorkerMapLibre() {
  if (workerConfigurado || typeof window === "undefined") return;
  maplibregl.setWorkerUrl("/maplibre-gl-csp-worker.js");
  workerConfigurado = true;
}

export const OPCIONES_MAPA_2D = {
  maxPitch: 0,
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: false as const,
};

/** Oculta edificios y deja todas las calles con grosor y color uniformes */
export function ocultarEdificios(map: maplibregl.Map) {
  const unificar = () => {
    const capas = map.getStyle()?.layers ?? [];
    for (const capa of capas) {
      const id = capa.id.toLowerCase();

      // 1. Ocultar contornos internos de manzanas
      if (id.includes("building")) {
        map.setLayoutProperty(capa.id, "visibility", "none");
        continue;
      }

      // 2. Igualar color, borde y ancho en todas las calles (sin saltos por jerarquía)
      if (
        capa.type === "line" &&
        (id.includes("road") ||
          id.includes("highway") ||
          id.includes("street") ||
          id.includes("bridge") ||
          id.includes("tunnel"))
      ) {
        if (id.includes("casing")) {
          map.setPaintProperty(capa.id, "line-color", "#d5dbe3");
          map.setPaintProperty(capa.id, "line-width", [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            2,
            15,
            8,
          ]);
        } else {
          map.setPaintProperty(capa.id, "line-color", "#ffffff");
          map.setPaintProperty(capa.id, "line-width", [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            1.2,
            15,
            6.5,
          ]);
        }
      }
    }
  };

  if (map.isStyleLoaded()) unificar();
  map.on("styledata", unificar);
}