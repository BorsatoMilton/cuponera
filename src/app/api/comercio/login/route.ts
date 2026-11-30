import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { COOKIE_COMERCIO, crearTokenComercio } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { email, clave, pin_caja } = await req.json();
    const emailNorm = String(email || "").trim().toLowerCase();

    if (!emailNorm || (!clave && !pin_caja)) {
      return NextResponse.json(
        { error: "Ingresá tu email y contraseña (o PIN de caja)" },
        { status: 400 }
      );
    }

    const soloCaja = Boolean(pin_caja && !clave);
    const sql = soloCaja
      ? `SELECT id, nombre, estado
         FROM comercios
         WHERE LOWER(email) = $1
           AND pin_caja_hash IS NOT NULL
           AND pin_caja_hash = crypt($2, pin_caja_hash)`
      : `SELECT id, nombre, estado
         FROM comercios
         WHERE LOWER(email) = $1
           AND clave_hash = crypt($2, clave_hash)`;

    const { rows } = await pool.query(sql, [emailNorm, soloCaja ? pin_caja : clave]);
    if (rows.length === 0) {
      return NextResponse.json(
        { error: soloCaja ? "Email o PIN de caja incorrectos" : "Email o contraseña incorrectos" },
        { status: 401 }
      );
    }

    const comercio = rows[0];
    if (comercio.estado !== "activo") {
      return NextResponse.json(
        { error: "Este comercio se encuentra suspendido" },
        { status: 403 }
      );
    }

    const token = crearTokenComercio(comercio.id, comercio.nombre, soloCaja);
    const res = NextResponse.json({
      ok: true,
      comercio: { comercio_id: comercio.id, nombre: comercio.nombre, solo_caja: soloCaja },
    });
    res.cookies.set(COOKIE_COMERCIO, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    console.error("Error login comercio:", err);
    return NextResponse.json({ error: "Error al iniciar sesión" }, { status: 500 });
  }
}
