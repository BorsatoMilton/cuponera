import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionComercio } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const sesion = obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const id = Number(params.id);
    const body = await req.json();

    if (body.estado && ["activo", "pausado"].includes(body.estado) && Object.keys(body).length === 1) {
      const { rows } = await pool.query(
        `UPDATE cupones SET estado = $1
         WHERE id = $2 AND comercio_id = $3 AND estado <> 'eliminado'
         RETURNING *`,
        [body.estado, id, sesion.comercio_id]
      );
      if (rows.length === 0) {
        return NextResponse.json({ error: "Cupón no encontrado" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, cupon: rows[0] });
    }

    const { rubro_id, producto, tipo_beneficio, valor, cupo_diario, fin } = body;
    if (!producto || String(producto).trim().length < 3) {
      return NextResponse.json(
        { error: "Indicá un producto o servicio específico (mínimo 3 caracteres)" },
        { status: 400 }
      );
    }

    const valNum = tipo_beneficio === "2x1" ? null : Number(valor);
    const { rows } = await pool.query(
      `UPDATE cupones
       SET rubro_id = $1, producto = $2, tipo_beneficio = $3, valor = $4,
           cupo_diario = $5, fin = $6
       WHERE id = $7 AND comercio_id = $8 AND estado <> 'eliminado'
       RETURNING *`,
      [
        Number(rubro_id),
        String(producto).trim(),
        tipo_beneficio,
        valNum,
        Number(cupo_diario),
        new Date(fin).toISOString(),
        id,
        sesion.comercio_id,
      ]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Cupón no encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, cupon: rows[0] });
  } catch (err) {
    console.error("Error editando cupón:", err);
    return NextResponse.json({ error: "No pudimos actualizar el cupón" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const sesion = obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  // Baja lógica obligatoria (no borra para preservar métricas)
  const { rows } = await pool.query(
    `UPDATE cupones SET estado = 'eliminado'
     WHERE id = $1 AND comercio_id = $2
     RETURNING id`,
    [Number(params.id), sesion.comercio_id]
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: "Cupón no encontrado" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
