import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionComercio } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const sesion = await obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const { rows } = await pool.query(
    `SELECT c.id, c.rubro_id, r.nombre AS rubro_nombre, r.color AS rubro_color,
            c.producto, c.tipo_beneficio, c.valor::FLOAT AS valor,
            c.cupo_diario, cupos_disponibles(c.id) AS cupos_disponibles,
            c.inicio, c.fin, c.estado
     FROM cupones c
     JOIN rubros r ON r.id = c.rubro_id
     WHERE c.comercio_id = $1 AND c.estado <> 'eliminado'
     ORDER BY c.id DESC`,
    [sesion.comercio_id]
  );

  return NextResponse.json({ cupones: rows });
}

export async function POST(req: NextRequest) {
  const sesion = await obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const { rubro_id, producto, tipo_beneficio, valor, cupo_diario, fin } = await req.json();

    if (!producto || String(producto).trim().length < 3) {
      return NextResponse.json(
        { error: "Indicá un producto o servicio específico (mínimo 3 caracteres)" },
        { status: 400 }
      );
    }

    const valNum = tipo_beneficio === "2x1" ? null : Number(valor);
    if (tipo_beneficio === "precio_cerrado" && (!valNum || valNum <= 0)) {
      return NextResponse.json({ error: "El precio debe ser mayor a cero" }, { status: 400 });
    }
    if (tipo_beneficio === "porcentaje" && (!valNum || valNum <= 0 || valNum > 100)) {
      return NextResponse.json(
        { error: "El porcentaje debe ser mayor a 0 y hasta 100" },
        { status: 400 }
      );
    }

    const cupo = Number(cupo_diario);
    if (!cupo || cupo <= 0) {
      return NextResponse.json({ error: "El cupo diario debe ser mayor a cero" }, { status: 400 });
    }

    const fechaFin = new Date(fin);
    if (Number.isNaN(fechaFin.getTime()) || fechaFin <= new Date()) {
      return NextResponse.json(
        { error: "La fecha de vigencia debe ser futura" },
        { status: 400 }
      );
    }

    const { rows } = await pool.query(
      `INSERT INTO cupones (comercio_id, rubro_id, producto, tipo_beneficio, valor, cupo_diario, fin)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        sesion.comercio_id,
        Number(rubro_id),
        String(producto).trim(),
        tipo_beneficio,
        valNum,
        cupo,
        fechaFin.toISOString(),
      ]
    );

    return NextResponse.json({ ok: true, cupon: rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Error creando cupón:", err);
    return NextResponse.json({ error: "No pudimos crear el cupón" }, { status: 500 });
  }
}
