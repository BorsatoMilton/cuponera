import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionUsuario } from "@/lib/auth";

const MOTIVOS = new Set(["no_respetado", "precio_distinto", "cerrado", "otro"]);

export async function POST(req: NextRequest) {
  const sesion = await obtenerSesionUsuario();
  if (!sesion) {
    return NextResponse.json({ error: "Tenés que estar identificado" }, { status: 401 });
  }

  try {
    const { cupon_emitido_id, motivo, detalle } = await req.json();
    if (!cupon_emitido_id || !MOTIVOS.has(motivo)) {
      return NextResponse.json({ error: "Datos de reporte inválidos" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO reportes (cupon_emitido_id, usuario_id, motivo, detalle)
       SELECT id, $2, $3, $4
       FROM cupones_emitidos
       WHERE id = $1 AND usuario_id = $2
       RETURNING id`,
      [Number(cupon_emitido_id), sesion.usuario_id, motivo, detalle || null]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Cupón no encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      mensaje: "Gracias por avisarnos. Vamos a revisar tu reporte.",
    });
  } catch (err) {
    console.error("Error guardando reporte:", err);
    return NextResponse.json({ error: "No pudimos enviar el reporte" }, { status: 500 });
  }
}
