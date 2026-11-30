import { NextResponse } from "next/server";
import { obtenerSesionComercio, obtenerSesionUsuario } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    usuario: obtenerSesionUsuario(),
    comercio: obtenerSesionComercio(),
  });
}
