export const ROSARIO_CENTRO = {
  lat: -32.9468,
  lng: -60.6393,
};

export interface Rubro {
  id: number;
  nombre: string;
  icono: string;
  color: string;
}

export interface CuponPublico {
  id: number;
  comercio_id: number;
  comercio_nombre: string;
  comercio_direccion: string;
  latitud: number;
  longitud: number;
  rubro_id: number;
  rubro_nombre: string;
  rubro_icono: string;
  rubro_color: string;
  producto: string;
  tipo_beneficio: "2x1" | "precio_cerrado" | "porcentaje";
  valor: number | null;
  cupo_diario: number;
  cupos_disponibles: number;
  inicio: string;
  fin: string;
  distancia_metros: number;
}

export interface MiCupon {
  id: number;
  cupon_id: number;
  codigo: string;
  emitido_en: string;
  vence_en: string;
  estado: "emitido" | "canjeado";
  canjeado_en: string | null;
  producto: string;
  tipo_beneficio: "2x1" | "precio_cerrado" | "porcentaje";
  valor: number | null;
  comercio_nombre: string;
  comercio_direccion: string;
}

export function formatearBeneficioCorto(
  tipo: "2x1" | "precio_cerrado" | "porcentaje",
  valor: number | null
): string {
  if (tipo === "2x1") return "2x1";
  if (tipo === "porcentaje") return `${Math.round(Number(valor || 0))}% OFF`;
  const num = Number(valor || 0);
  if (num >= 1000) {
    const miles = (num / 1000)
      .toFixed(num % 1000 === 0 ? 0 : 1)
      .replace(".", ",");
    return `$${miles}k`;
  }
  return `$${Math.round(num)}`;
}

export function formatearBeneficioLargo(
  tipo: "2x1" | "precio_cerrado" | "porcentaje",
  valor: number | null
): string {
  if (tipo === "2x1") return "2x1";
  if (tipo === "porcentaje") return `${Math.round(Number(valor || 0))}% OFF`;
  return `$${Number(valor || 0).toLocaleString("es-AR")}`;
}

export function formatearDistancia(metros: number): string {
  if (metros < 1000) return `${Math.round(metros)} m`;
  return `${(metros / 1000).toFixed(1).replace(".", ",")} km`;
}

export function formatearVigencia(iso: string): string {
  const fecha = new Date(iso);
  return fecha.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function vencePronto(iso: string): boolean {
  const diffHoras = (new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60);
  return diffHoras > 0 && diffHoras <= 6;
}

export function emojiPorIcono(icono: string): string {
  switch (icono) {
    case "utensils":
      return "🍔";
    case "shirt":
      return "👕";
    case "laptop":
      return "💻";
    case "sparkles":
      return "✨";
    case "wrench":
      return "🔧";
    default:
      return "🏷️";
  }
}
