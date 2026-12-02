import crypto from "crypto";
import { cookies } from "next/headers";

const SECRET =
  process.env.SESSION_SECRET || "compre_local_secreto_desarrollo_cambiar_en_prod";

export interface SesionUsuario {
  usuario_id: number;
  telefono: string;
  nombre: string | null;
  exp: number;
}

export interface SesionComercio {
  comercio_id: number;
  nombre: string;
  solo_caja: boolean;
  exp: number;
}

function firmar(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verificar<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 2) return null;
  const [data, sig] = partes;
  const esperada = crypto
    .createHmac("sha256", SECRET)
    .update(data)
    .digest("base64url");
  if (sig.length !== esperada.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperada))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const COOKIE_USUARIO = "cl_usuario";
export const COOKIE_COMERCIO = "cl_comercio";

export function crearTokenUsuario(
  usuario_id: number,
  telefono: string,
  nombre: string | null
) {
  return firmar({
    usuario_id,
    telefono,
    nombre,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  });
}

export function crearTokenComercio(
  comercio_id: number,
  nombre: string,
  solo_caja: boolean
) {
  return firmar({
    comercio_id,
    nombre,
    solo_caja,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });
}

export async function obtenerSesionUsuario(): Promise<SesionUsuario | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_USUARIO)?.value;
  return verificar<SesionUsuario>(token);
}

export async function obtenerSesionComercio(): Promise<SesionComercio | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_COMERCIO)?.value;
  return verificar<SesionComercio>(token);
}

type RegistroOtp = { codigo: string; expira: number; intentos: number };
const globalOtp = globalThis as unknown as {
  otpStore?: Map<string, RegistroOtp>;
  rateLimitCanje?: Map<string, { intentos: number; reset: number }>;
};

export const otpStore = globalOtp.otpStore ?? new Map<string, RegistroOtp>();
export const rateLimitCanje =
  globalOtp.rateLimitCanje ?? new Map<string, { intentos: number; reset: number }>();

if (process.env.NODE_ENV !== "production") {
  globalOtp.otpStore = otpStore;
  globalOtp.rateLimitCanje = rateLimitCanje;
}

export function normalizarTelefono(tel: string): string {
  const limpio = tel.replace(/[^\d+]/g, "");
  if (limpio.startsWith("+")) return limpio;
  return `+549${limpio.replace(/^0+/, "")}`;
}
