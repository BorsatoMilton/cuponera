import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionComercio } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const sesion = await obtenerSesionComercio();
  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { rows } = await pool.query(
    `SELECT id, nombre, direccion, rubro_id, latitud, longitud, email,
            (pin_caja_hash IS NOT NULL) AS tiene_pin_caja, estado
     FROM comercios
     WHERE id = $1`,
    [sesion.comercio_id]
  );
  return NextResponse.json({ perfil: rows[0] });
}

export async function PUT(req: NextRequest) {
  const sesion = await obtenerSesionComercio();
  if (!sesion || sesion.solo_caja) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const { nombre, direccion, rubro_id, latitud, longitud, pin_caja } = await req.json();
    if (!nombre?.trim() || !direccion?.trim() || !rubro_id) {
      return NextResponse.json(
        { error: "Nombre, dirección y rubro son obligatorios" },
        { status: 400 }
      );
    }

    const lat = Number(latitud);
    const lng = Number(longitud);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        { error: "Seleccioná la ubicación del local en el mapa" },
        { status: 400 }
      );
    }

    const actualizarPin = typeof pin_caja === "string" && pin_caja.trim().length >= 4;

    const { rows } = await pool.query(
      actualizarPin
        ? `UPDATE comercios
           SET nombre = $1, direccion = $2, rubro_id = $3, latitud = $4, longitud = $5,
               pin_caja_hash = crypt($6, gen_salt('bf'))
           WHERE id = $7
           RETURNING id, nombre, direccion, rubro_id, latitud, longitud, email, TRUE AS tiene_pin_caja`
        : `UPDATE comercios
           SET nombre = $1, direccion = $2, rubro_id = $3, latitud = $4, longitud = $5
           WHERE id = $6
           RETURNING id, nombre, direccion, rubro_id, latitud, longitud, email, (pin_caja_hash IS NOT NULL) AS tiene_pin_caja`,
      actualizarPin
        ? [nombre.trim(), direccion.trim(), Number(rubro_id), lat, lng, pin_caja.trim(), sesion.comercio_id]
        : [nombre.trim(), direccion.trim(), Number(rubro_id), lat, lng, sesion.comercio_id]
    );

    return NextResponse.json({ ok: true, perfil: rows[0] });
  } catch (err) {
    console.error("Error actualizando perfil:", err);
    return NextResponse.json({ error: "No pudimos guardar el perfil" }, { status: 500 });
  }
}
