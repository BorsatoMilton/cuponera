import { NextResponse } from "next/server";
import { COOKIE_COMERCIO } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_COMERCIO, "", { path: "/", maxAge: 0 });
  return res;
}
