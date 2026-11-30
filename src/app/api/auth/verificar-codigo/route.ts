import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import {
  COOKIE_USUARIO,
  crearTokenUsuario,
  normalizarTelefono,
  otpStore,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const telefono = normalizarTelefono(String(body.telefono || ""));
    const codigo = String(body.codigo || "").trim();
    const nombre = body.nombre ? String(body.nombre).trim().slice(0, 100) : null;

    const registro = otpStore.get(telefono);
    if (!registro || Date.now() > registro.expira) {
      return NextResponse.json(
        { error: "El código venció o no existe. Pedí uno nuevo." },
        { status: 400 }
      );
    }

    if (registro.intentos >= 5) {
      otpStore.delete(telefono);
      return NextResponse.json(
        { error: "Demasiados intentos. Pedí un código nuevo." },
        { status: 429 }
      );
    }

    if (registro.codigo !== codigo) {
      registro.intentos += 1;
      return NextResponse.json({ error: "Código incorrecto" }, { status: 400 });
    }

    otpStore.delete(telefono);

    const { rows } = await pool.query(
      `INSERT INTO usuarios (telefono, nombre)
       VALUES ($1, $2)
       ON CONFLICT (telefono) DO UPDATE SET nombre = COALESCE(EXCLUDED.nombre, usuarios.nombre)
       RETURNING id, telefono, nombre`,
      [telefono, nombre]
    );

    const usuario = rows[0];
    const token = crearTokenUsuario(usuario.id, usuario.telefono, usuario.nombre);
    const res = NextResponse.json({ ok: true, usuario });
    res.cookies.set(COOKIE_USUARIO, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("Error verificando OTP:", err);
    return NextResponse.json(
      { error: "No pudimos verificar tu teléfono" },
      { status: 500 }
    );
  }
}
