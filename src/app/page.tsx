"use client";

import { useEffect, useState } from "react";
import { Moon, Store, Sun, Ticket, User } from "lucide-react";
import VistaUsuario from "@/components/VistaUsuario";
import VistaComercio from "@/components/VistaComercio";

export default function HomePage() {
  const [vista, setVista] = useState<"usuario" | "comercio">("usuario");
  const [oscuro, setOscuro] = useState(false);
  const [refresco, setRefresco] = useState(0);
  const [misCuponesTrigger, setMisCuponesTrigger] = useState(0);
  const [cuponesActivos, setCuponesActivos] = useState(0);

  useEffect(() => {
    const prefiereOscuro = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    setOscuro(prefiereOscuro);
    document.documentElement.classList.toggle("dark", prefiereOscuro);
  }, []);

  function alternarTema() {
    const nuevo = !oscuro;
    setOscuro(nuevo);
    document.documentElement.classList.toggle("dark", nuevo);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-slate-200 bg-white px-3 sm:px-4 dark:border-slate-800 dark:bg-slate-950">
        <button
          type="button"
          onClick={() => setVista("usuario")}
          className="flex items-center gap-2 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-marca-500 text-sm font-black text-white shadow-sm shadow-marca-500/30">
            CL
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              compre<span className="text-marca-500">local</span>
            </span>
            <span className="hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:block">
              Rosario · Sin comisiones
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {vista === "usuario" && (
            <button
              type="button"
              onClick={() => setMisCuponesTrigger((n) => n + 1)}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition hover:border-marca-500 hover:text-marca-500 sm:px-3 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Ticket className="h-4 w-4 text-marca-500" />
              <span className="hidden sm:inline">Mis cupones</span>
              {cuponesActivos > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-marca-500 px-1 text-[10px] font-black text-white">
                  {cuponesActivos}
                </span>
              )}
            </button>
          )}

          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setVista("usuario")}
              className={`inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition ${
                vista === "usuario"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Usuario</span>
            </button>
            <button
              type="button"
              onClick={() => setVista("comercio")}
              className={`inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition ${
                vista === "comercio"
                  ? "bg-marca-500 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>Comercio</span>
            </button>
          </div>

          <button
            type="button"
            onClick={alternarTema}
            aria-label="Cambiar modo claro u oscuro"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
          >
            {oscuro ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {vista === "usuario" ? (
          <VistaUsuario
            refresco={refresco}
            abrirMisCuponesTrigger={misCuponesTrigger}
            onActualizarCantidadActivos={setCuponesActivos}
          />
        ) : (
          <VistaComercio onCambioDatos={() => setRefresco((n) => n + 1)} />
        )}
      </main>
    </div>
  );
}
