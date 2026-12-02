import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionComercio } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const sesion = await obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { rows } = await pool.query(
    `SELECT * FROM metricas_comercio
     WHERE comercio_id = $1
     ORDER BY cupon_id DESC`,
    [sesion.comercio_id]
  );

  const totales = rows.reduce(
    (acc, r) => {
      acc.generados += Number(r.generados);
      acc.canjeados += Number(r.canjeados);
      acc.ventas_acumuladas += Number(r.ventas_acumuladas);
      acc.clientes_nuevos += Number(r.clientes_nuevos);
      return acc;
    },
    { generados: 0, canjeados: 0, ventas_acumuladas: 0, clientes_nuevos: 0 }
  );

  const porcentaje_conversion =
    totales.generados === 0
      ? 0
      : Number(((totales.canjeados / totales.generados) * 100).toFixed(1));

  return NextResponse.json({
    totales: { ...totales, porcentaje_conversion },
    por_promocion: rows,
  });
}
