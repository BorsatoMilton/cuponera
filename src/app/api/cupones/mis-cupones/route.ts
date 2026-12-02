import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionUsuario } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const sesion = await obtenerSesionUsuario();
  if (!sesion) {
    return NextResponse.json({ cupones: [] });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
        ce.id,
        ce.cupon_id,
        ce.codigo,
        ce.emitido_en,
        ce.vence_en,
        ce.estado,
        ce.canjeado_en,
        c.producto,
        c.tipo_beneficio,
        c.valor::FLOAT AS valor,
        co.nombre AS comercio_nombre,
        co.direccion AS comercio_direccion
      FROM cupones_emitidos ce
      JOIN cupones c ON c.id = ce.cupon_id
      JOIN comercios co ON co.id = c.comercio_id
      WHERE ce.usuario_id = $1
      ORDER BY ce.emitido_en DESC`,
      [sesion.usuario_id]
    );
    return NextResponse.json({ cupones: rows });
  } catch (err) {
    console.error("Error cargando mis cupones:", err);
    return NextResponse.json({ error: "Error cargando tus cupones" }, { status: 500 });
  }
}
