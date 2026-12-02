import { NextResponse } from "next/server";
import { obtenerSesionComercio, obtenerSesionUsuario } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const [usuario, comercio] = await Promise.all([
    obtenerSesionUsuario(),
    obtenerSesionComercio(),
  ]);
  return NextResponse.json({ usuario, comercio });
}
