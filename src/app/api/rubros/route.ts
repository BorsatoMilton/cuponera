import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const { rows } = await pool.query(
      "SELECT id, nombre, icono, color FROM rubros ORDER BY id ASC"
    );
    return NextResponse.json({ rubros: rows });
  } catch (err) {
    console.error("Error listando rubros:", err);
    return NextResponse.json(
      { error: "No pudimos cargar los rubros" },
      { status: 500 }
    );
  }
}
