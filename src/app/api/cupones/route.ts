import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { ROSARIO_CENTRO } from "@/lib/formato";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const lat = Number(sp.get("lat") || ROSARIO_CENTRO.lat);
    const lng = Number(sp.get("lng") || ROSARIO_CENTRO.lng);
    const rubroId = sp.get("rubro_id") ? Number(sp.get("rubro_id")) : null;
    const distanciaKm = sp.get("distancia_km") ? Number(sp.get("distancia_km")) : null;
    const tipoBeneficio = sp.get("tipo_beneficio") || null;

    const params: (number | string | null)[] = [lng, lat];
    const condiciones: string[] = [
      "c.estado = 'activo'",
      "co.estado = 'activo'",
      "c.inicio <= NOW()",
      "c.fin > NOW()",
    ];

    if (rubroId) {
      params.push(rubroId);
      condiciones.push(`c.rubro_id = $${params.length}`);
    }

    if (tipoBeneficio && ["2x1", "precio_cerrado", "porcentaje"].includes(tipoBeneficio)) {
      params.push(tipoBeneficio);
      condiciones.push(`c.tipo_beneficio = $${params.length}`);
    }

    if (distanciaKm && distanciaKm > 0) {
      params.push(distanciaKm * 1000);
      condiciones.push(
        `ST_DWithin(co.ubicacion, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $${params.length})`
      );
    }

    const sql = `
      SELECT
        c.id,
        c.comercio_id,
        co.nombre AS comercio_nombre,
        co.direccion AS comercio_direccion,
        co.latitud,
        co.longitud,
        c.rubro_id,
        r.nombre AS rubro_nombre,
        r.icono AS rubro_icono,
        r.color AS rubro_color,
        c.producto,
        c.tipo_beneficio,
        c.valor::FLOAT AS valor,
        c.cupo_diario,
        cupos_disponibles(c.id) AS cupos_disponibles,
        c.inicio,
        c.fin,
        ROUND(ST_Distance(co.ubicacion, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography))::INT AS distancia_metros
      FROM cupones c
      JOIN comercios co ON co.id = c.comercio_id
      JOIN rubros r ON r.id = c.rubro_id
      WHERE ${condiciones.join(" AND ")}
      ORDER BY distancia_metros ASC, c.id DESC
    `;

    const { rows } = await pool.query(sql, params);
    return NextResponse.json({ cupones: rows });
  } catch (err) {
    console.error("Error listando cupones:", err);
    return NextResponse.json(
      { error: "No pudimos cargar los cupones cercanos" },
      { status: 500 }
    );
  }
}
