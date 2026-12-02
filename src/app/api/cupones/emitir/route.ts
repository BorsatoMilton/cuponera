import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionUsuario } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const sesion = await obtenerSesionUsuario();
  if (!sesion) {
    return NextResponse.json(
      { error: "Primero verificá tu teléfono para generar un cupón", requiere_telefono: true },
      { status: 401 }
    );
  }

  try {
    const { cupon_id } = await req.json();
    if (!cupon_id) {
      return NextResponse.json({ error: "Falta el cupón" }, { status: 400 });
    }

    const { rows } = await pool.query(
      "SELECT * FROM emitir_cupon($1, $2)",
      [Number(cupon_id), sesion.usuario_id]
    );

    return NextResponse.json({ ok: true, emitido: rows[0] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "No pudimos generar el cupón";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
