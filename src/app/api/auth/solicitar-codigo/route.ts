import { NextRequest, NextResponse } from "next/server";
import { normalizarTelefono, otpStore } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawTel = String(body.telefono || "").trim();
    if (rawTel.replace(/\D/g, "").length < 8) {
      return NextResponse.json(
        { error: "Ingresá un número de teléfono válido" },
        { status: 400 }
      );
    }

    const telefono = normalizarTelefono(rawTel);
    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(telefono, {
      codigo,
      expira: Date.now() + 1000 * 60 * 10, // 10 min
      intentos: 0,
    });

    console.log(`[Compre Local OTP] Teléfono: ${telefono} | Código: ${codigo}`);

    return NextResponse.json({
      ok: true,
      mensaje: "Te enviamos un código de 6 dígitos por WhatsApp/SMS",
      // En desarrollo devolvemos el código para poder probar sin proveedor SMS pago
      codigo_demo: process.env.NODE_ENV !== "production" ? codigo : undefined,
    });
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
}
