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

/** Texto corto para el pin del mapa: "35%", "2x1", "$5,8k" */
export function formatearBeneficioPin(
  tipo: "2x1" | "precio_cerrado" | "porcentaje",
  valor: number | null
): string {
  if (tipo === "porcentaje") return `${Math.round(Number(valor || 0))}%`;
  return formatearBeneficioCorto(tipo, valor);
}

/** Valor grande + etiqueta chica, para el talón del cupón */
export function partesBeneficio(
  tipo: "2x1" | "precio_cerrado" | "porcentaje",
  valor: number | null,
  largo = false
): { grande: string; etiqueta: string } {
  if (tipo === "porcentaje")
    return { grande: `${Math.round(Number(valor || 0))}%`, etiqueta: "OFF" };
  if (tipo === "2x1") return { grande: "2x1", etiqueta: "PROMO" };
  return {
    grande: largo
      ? formatearBeneficioLargo(tipo, valor)
      : formatearBeneficioCorto(tipo, valor),
    etiqueta: "FINAL",
  };
}

export function minutosCaminando(metros: number): string {
  return `${Math.max(1, Math.round(metros / 80))} min`;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter((p) => p && !["de", "del", "la", "el", "los", "las", "y"].includes(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
