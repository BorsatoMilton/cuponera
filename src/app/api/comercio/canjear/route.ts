import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { obtenerSesionComercio, rateLimitCanje } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const sesion = obtenerSesionComercio();
  if (!sesion) {
    return NextResponse.json({ error: "Iniciá sesión en el comercio" }, { status: 401 });
  }

  // Protección básica contra intentos repetidos de adivinar códigos
  const claveLimite = String(sesion.comercio_id);
  const ahora = Date.now();
  const registro = rateLimitCanje.get(claveLimite);
  if (registro && registro.reset > ahora && registro.intentos >= 20) {
    return NextResponse.json(
      { ok: false, mensaje: "Demasiados intentos. Esperá un minuto." },
      { status: 429 }
    );
  }

  try {
    const { codigo, monto_venta, cliente_nuevo } = await req.json();
    if (!codigo || !String(codigo).trim()) {
      return NextResponse.json({ ok: false, mensaje: "Ingresá un código" }, { status: 400 });
    }

    const monto =
      monto_venta !== undefined && monto_venta !== null && monto_venta !== ""
        ? Number(monto_venta)
        : null;

    const { rows } = await pool.query(
      "SELECT * FROM canjear_cupon($1, $2, $3, $4)",
      [
        String(codigo).trim().toUpperCase(),
        sesion.comercio_id,
        monto,
        typeof cliente_nuevo === "boolean" ? cliente_nuevo : null,
      ]
    );

    const resultado = rows[0];
    if (!resultado.ok) {
      const actual = registro && registro.reset > ahora ? registro : { intentos: 0, reset: ahora + 60_000 };
      actual.intentos += 1;
      rateLimitCanje.set(claveLimite, actual);
    }

    return NextResponse.json(resultado);
  } catch (err) {
    console.error("Error canjeando cupón:", err);
    return NextResponse.json(
      { ok: false, mensaje: "No pudimos validar el código" },
      { status: 500 }
    );
  }
}
