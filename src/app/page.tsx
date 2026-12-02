"use client";

import { useEffect, useState } from "react";
import { Heart, Map as MapIcon, Moon, Store, Sun, Ticket } from "lucide-react";
import VistaUsuario, { type Seccion } from "@/components/VistaUsuario";
import VistaComercio from "@/components/VistaComercio";

export default function HomePage() {
  const [vista, setVista] = useState<"usuario" | "comercio">("usuario");
  const [seccion, setSeccion] = useState<Seccion>("explorar");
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

  function irA(s: Seccion) {
    setVista("usuario");
    setSeccion(s);
  }

  function abrirMisCupones() {
    setVista("usuario");
    setMisCuponesTrigger((n) => n + 1);
  }

  const enExplorar = vista === "usuario" && seccion === "explorar";
  const enFavoritos = vista === "usuario" && seccion === "favoritos";

  const claseNav = (activo: boolean) =>
    `flex h-11 items-center gap-2 rounded-xl px-3 text-sm transition sm:px-3.5 ${
      activo
        ? "bg-cl-surface-2 font-bold text-cl-fg"
        : "font-semibold text-cl-muted hover:text-cl-fg"
    }`;

  return (
    <div className="flex h-dvh flex-col">
      {/* En móvil, la vista de usuario trae su propio encabezado flotante y barra inferior */}
      <header
        className={`${
          vista === "usuario" ? "hidden lg:flex" : "flex"
        } flex-none flex-wrap items-center gap-x-6 gap-y-2 border-b border-cl-border bg-cl-bg px-3 py-3 sm:px-6`}
      >
        <button
          type="button"
          onClick={() => irA("explorar")}
          aria-label="compreLocal, inicio"
          className="flex items-center gap-3 text-left"
        >
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-marca-500 text-cl-on-brand">
            <Ticket className="h-[22px] w-[22px]" strokeWidth={2.2} />
          </span>
          <span className="hidden flex-col gap-[3px] sm:flex">
            <span className="text-[22px] font-extrabold leading-none tracking-[-0.6px] text-cl-fg">
              compre<span className="text-marca-500">local</span>
            </span>
            <span className="text-xs font-semibold tracking-[.4px] text-cl-muted">
              Rosario · Sin comisiones
            </span>
          </span>
        </button>

        <nav aria-label="Principal" className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => irA("explorar")}
            aria-current={enExplorar ? "page" : undefined}
            className={claseNav(enExplorar)}
          >
            <MapIcon className="h-[17px] w-[17px]" />
            <span className="hidden sm:inline">Explorar</span>
          </button>
          <button
            type="button"
            onClick={abrirMisCupones}
            className={claseNav(false)}
          >
            <Ticket className="h-[17px] w-[17px]" />
            <span className="hidden sm:inline">Mis cupones</span>
            {cuponesActivos > 0 && (
              <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-marca-500 px-1.5 text-xs font-extrabold text-cl-on-brand">
                {cuponesActivos}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => irA("favoritos")}
            aria-current={enFavoritos ? "page" : undefined}
            className={claseNav(enFavoritos)}
          >
            <Heart className="h-[17px] w-[17px]" />
            <span className="hidden sm:inline">Favoritos</span>
          </button>
        </nav>

        <div className="flex-1" />

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setVista("comercio")}
            aria-current={vista === "comercio" ? "page" : undefined}
            className={`flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${
              vista === "comercio"
                ? "border-marca-500 bg-marca-500 text-cl-on-brand"
                : "border-cl-border text-cl-fg hover:border-marca-500"
            }`}
          >
            <Store
              className={`h-[17px] w-[17px] ${
                vista === "comercio" ? "" : "text-cl-acento"
              }`}
            />
            Soy comercio
          </button>
          <button
            type="button"
            onClick={alternarTema}
            aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-cl-border bg-cl-surface text-cl-fg transition hover:border-marca-500"
          >
            {oscuro ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </header>

      <main
        className={`min-h-0 flex-1 ${
          vista === "comercio" ? "overflow-y-auto" : "overflow-hidden"
        }`}
      >
        {vista === "usuario" ? (
          <VistaUsuario
            refresco={refresco}
            seccion={seccion}
            onCambiarSeccion={setSeccion}
            abrirMisCuponesTrigger={misCuponesTrigger}
            cantidadActivos={cuponesActivos}
            onActualizarCantidadActivos={setCuponesActivos}
            oscuro={oscuro}
            onAlternarTema={alternarTema}
            onIrAComercio={() => setVista("comercio")}
          />
        ) : (
          <VistaComercio onCambioDatos={() => setRefresco((n) => n + 1)} />
        )}
      </main>
    </div>
  );
}
