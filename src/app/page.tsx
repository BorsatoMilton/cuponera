"use client";

import { useEffect, useState } from "react";
import VistaUsuario from "@/components/VistaUsuario";
import VistaComercio from "@/components/VistaComercio";

export default function HomePage() {
  const [vista, setVista] = useState<"usuario" | "comercio">("usuario");
  const [oscuro, setOscuro] = useState(false);
  const [refresco, setRefresco] = useState(0);

  useEffect(() => {
    const prefiereOscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setOscuro(prefiereOscuro);
    document.documentElement.classList.toggle("dark", prefiereOscuro);
  }, []);

  function alternarTema() {
    const nuevo = !oscuro;
    setOscuro(nuevo);
    document.documentElement.classList.toggle("dark", nuevo);
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white/95 px-3 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-sm font-black text-white">
            CL
          </span>
          <span className="text-base font-black tracking-tight">Compre Local</span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-stone-100 p-0.5 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setVista("usuario")}
              className={`h-9 rounded-lg px-2.5 text-xs font-bold ${
                vista === "usuario"
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              Vista Usuario
            </button>
            <button
              type="button"
              onClick={() => setVista("comercio")}
              className={`h-9 rounded-lg px-2.5 text-xs font-bold ${
                vista === "comercio"
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              Vista Comercio
            </button>
          </div>

          <button
            type="button"
            onClick={alternarTema}
            aria-label="Cambiar modo claro u oscuro"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 text-sm dark:border-stone-700"
          >
            {oscuro ? "☀️" : "🌙"}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {vista === "usuario" ? (
          <VistaUsuario refresco={refresco} />
        ) : (
          <VistaComercio onCambioDatos={() => setRefresco((n) => n + 1)} />
        )}
      </main>
    </div>
  );
}
