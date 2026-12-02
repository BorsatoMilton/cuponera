"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  Ticket,
  X,
} from "lucide-react";
import {
  CuponPublico,
  MiCupon,
  ROSARIO_CENTRO,
  Rubro,
  emojiPorIcono,
  formatearBeneficioLargo,
  formatearDistancia,
  formatearVigencia,
  vencePronto,
} from "@/lib/formato";

const MapaRosario = dynamic(() => import("./MapaRosario"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-slate-100 text-sm font-medium text-slate-500 dark:bg-slate-900">
      Cargando mapa de Rosario...
    </div>
  ),
});

interface CuponEmitidoActivo {
  cupon_emitido_id: number;
  codigo: string;
  emitido_en: string;
  vence_en: string;
  comercio_nombre: string;
  producto: string;
}

interface Props {
  refresco: number;
  abrirMisCuponesTrigger: number;
  onActualizarCantidadActivos: (n: number) => void;
}

export default function VistaUsuario({
  refresco,
  abrirMisCuponesTrigger,
  onActualizarCantidadActivos,
}: Props) {
  const [modo, setModo] = useState<"mapa" | "lista">("mapa");
  const [rubros, setRubros] = useState<Rubro[]>([]);
  const [rubroSel, setRubroSel] = useState<number | null>(null);
  const [distanciaKm, setDistanciaKm] = useState<number | null>(null);
  const [tipoSel, setTipoSel] = useState<string>("");
  const [busqueda, setBusqueda] = useState("");
  const [ubicacion, setUbicacion] = useState(ROSARIO_CENTRO);
  const [cupones, setCupones] = useState<CuponPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [seleccionado, setSeleccionado] = useState<CuponPublico | null>(null);

  const [usuarioVerificado, setUsuarioVerificado] = useState(false);
  const [modalTelefono, setModalTelefono] = useState(false);
  const [pasoOtp, setPasoOtp] = useState<"tel" | "codigo">("tel");
  const [telefono, setTelefono] = useState("");
  const [codigoOtp, setCodigoOtp] = useState("");
  const [codigoDemo, setCodigoDemo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [emitido, setEmitido] = useState<CuponEmitidoActivo | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  const [modalMisCupones, setModalMisCupones] = useState(false);
  const [misCupones, setMisCupones] = useState<MiCupon[]>([]);

  const [modalReporte, setModalReporte] = useState(false);
  const [motivoReporte, setMotivoReporte] = useState("no_respetado");
  const [detalleReporte, setDetalleReporte] = useState("");
  const [reporteOk, setReporteOk] = useState<string | null>(null);

  const cargarMisCupones = useCallback(async () => {
    try {
      const res = await fetch("/api/cupones/mis-cupones");
      const data = await res.json();
      const lista = (data.cupones || []) as MiCupon[];
      setMisCupones(lista);
      const activos = lista.filter(
        (c) => c.estado === "emitido" && new Date(c.vence_en).getTime() > Date.now()
      ).length;
      onActualizarCantidadActivos(activos);
    } catch {
      setMisCupones([]);
    }
  }, [onActualizarCantidadActivos]);

  useEffect(() => {
    if (abrirMisCuponesTrigger > 0) {
      cargarMisCupones();
      setModalMisCupones(true);
    }
  }, [abrirMisCuponesTrigger, cargarMisCupones]);

  useEffect(() => {
    fetch("/api/rubros")
      .then((r) => r.json())
      .then((d) => setRubros(d.rubros || []));

    fetch("/api/auth/yo")
      .then((r) => r.json())
      .then((d) => {
        const ok = Boolean(d.usuario);
        setUsuarioVerificado(ok);
        if (ok) cargarMisCupones();
      });

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          setUbicacion(ROSARIO_CENTRO);
        },
        { timeout: 4000 }
      );
    }
  }, [cargarMisCupones]);

  const cargarCupones = useCallback(async () => {
    setCargando(true);
    try {
      const qs = new URLSearchParams({
        lat: String(ubicacion.lat),
        lng: String(ubicacion.lng),
      });
      if (rubroSel) qs.set("rubro_id", String(rubroSel));
      if (distanciaKm) qs.set("distancia_km", String(distanciaKm));
      if (tipoSel) qs.set("tipo_beneficio", tipoSel);

      const res = await fetch(`/api/cupones?${qs.toString()}`);
      const data = await res.json();
      setCupones(data.cupones || []);
    } finally {
      setCargando(false);
    }
  }, [ubicacion, rubroSel, distanciaKm, tipoSel]);

  useEffect(() => {
    cargarCupones();
  }, [cargarCupones, refresco]);

  const cuponesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return cupones;
    return cupones.filter(
      (c) =>
        c.comercio_nombre.toLowerCase().includes(q) ||
        c.producto.toLowerCase().includes(q) ||
        c.comercio_direccion.toLowerCase().includes(q) ||
        c.rubro_nombre.toLowerCase().includes(q)
    );
  }, [cupones, busqueda]);

  useEffect(() => {
    if (!emitido) return;
    const actualizar = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(emitido.vence_en).getTime() - Date.now()) / 1000)
      );
      setSegundosRestantes(diff);
    };
    actualizar();
    const timer = setInterval(actualizar, 1000);
    return () => clearInterval(timer);
  }, [emitido]);

  const handleSeleccionar = useCallback((c: CuponPublico) => {
    setErrorMsg(null);
    setSeleccionado(c);
  }, []);

  const handleIrALista = useCallback(() => {
    setModo("lista");
  }, []);

  async function solicitarEmitir(cupon: CuponPublico) {
    setErrorMsg(null);
    if (!usuarioVerificado) {
      setModalTelefono(true);
      setPasoOtp("tel");
      return;
    }

    const res = await fetch("/api/cupones/emitir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cupon_id: cupon.id }),
    });
    const data = await res.json();

    if (res.status === 401 && data.requiere_telefono) {
      setUsuarioVerificado(false);
      setModalTelefono(true);
      return;
    }

    if (!res.ok) {
      setErrorMsg(data.error || "No pudimos generar tu cupón");
      return;
    }

    setEmitido({
      cupon_emitido_id: data.emitido.cupon_emitido_id,
      codigo: data.emitido.codigo,
      emitido_en: data.emitido.emitido_en,
      vence_en: data.emitido.vence_en,
      comercio_nombre: cupon.comercio_nombre,
      producto: cupon.producto,
    });
    cargarCupones();
    cargarMisCupones();
  }

  async function enviarOtp() {
    setErrorMsg(null);
    const res = await fetch("/api/auth/solicitar-codigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telefono }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error);
      return;
    }
    setCodigoDemo(data.codigo_demo || null);
    setPasoOtp("codigo");
  }

  async function confirmarOtp() {
    setErrorMsg(null);
    const res = await fetch("/api/auth/verificar-codigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telefono, codigo: codigoOtp }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error);
      return;
    }
    setUsuarioVerificado(true);
    setModalTelefono(false);
    cargarMisCupones();
    if (seleccionado) {
      solicitarEmitir(seleccionado);
    }
  }

  async function enviarReporte() {
    if (!emitido) return;
    const res = await fetch("/api/reportes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cupon_emitido_id: emitido.cupon_emitido_id,
        motivo: motivoReporte,
        detalle: detalleReporte,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setReporteOk(data.mensaje);
      setDetalleReporte("");
      setTimeout(() => {
        setModalReporte(false);
        setReporteOk(null);
      }, 1500);
    }
  }

  function copiarCodigo(cod: string) {
    navigator.clipboard?.writeText(cod);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  }

  const hh = String(Math.floor(segundosRestantes / 3600)).padStart(2, "0");
  const mm = String(Math.floor((segundosRestantes % 3600) / 60)).padStart(2, "0");
  const ss = String(segundosRestantes % 60).padStart(2, "0");

  return (
    <div className="flex h-[calc(100dvh-60px)] flex-col">
      {/* Barra de filtros estilo Zonaprop */}
      <div className="z-20 space-y-2.5 border-b border-slate-200 bg-white px-3 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar comercio o producto..."
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-8 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:border-marca-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrar por distancia"
            value={distanciaKm ?? ""}
            onChange={(e) =>
              setDistanciaKm(e.target.value ? Number(e.target.value) : null)
            }
            className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 focus:border-marca-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">Cualquier distancia</option>
            <option value="1">Hasta 1 km</option>
            <option value="3">Hasta 3 km</option>
            <option value="6">Hasta 6 km</option>
          </select>

          <select
            aria-label="Filtrar por tipo de beneficio"
            value={tipoSel}
            onChange={(e) => setTipoSel(e.target.value)}
            className="hidden h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 focus:border-marca-500 focus:outline-none sm:block dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">Todos los beneficios</option>
            <option value="2x1">2x1</option>
            <option value="porcentaje">% Descuento</option>
            <option value="precio_cerrado">Precio cerrado</option>
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setModo("mapa")}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                modo === "mapa"
                  ? "bg-marca-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <MapIcon className="h-4 w-4" />
              <span>Mapa</span>
            </button>
            <button
              type="button"
              onClick={() => setModo("lista")}
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${
                modo === "lista"
                  ? "bg-marca-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <List className="h-4 w-4" />
              <span>Lista ({cuponesFiltrados.length})</span>
            </button>
          </div>
        </div>

        {/* Barra horizontal deslizable de rubros */}
        <div className="scrollbar-oculta flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setRubroSel(null)}
            className={`h-9 shrink-0 rounded-full border px-3.5 text-xs font-bold transition ${
              rubroSel === null
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            Todos
          </button>
          {rubros.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRubroSel(rubroSel === r.id ? null : r.id)}
              style={
                rubroSel === r.id
                  ? { backgroundColor: r.color, borderColor: r.color, color: "#fff" }
                  : undefined
              }
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                rubroSel === r.id
                  ? "shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span>{emojiPorIcono(r.icono)}</span>
              <span>{r.nombre}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Área principal: Mapa o Lista */}
      <div className="relative flex-1 overflow-hidden">
        {modo === "mapa" ? (
          <MapaRosario
            cupones={cuponesFiltrados}
            ubicacionUsuario={ubicacion}
            onCambiarUbicacionUsuario={setUbicacion}
            seleccionado={seleccionado}
            onSeleccionar={handleSeleccionar}
            onIrALista={handleIrALista}
          />
        ) : (
          <div className="h-full overflow-y-auto bg-slate-50 p-3 dark:bg-slate-950">
            <div className="mx-auto max-w-2xl space-y-3 pb-10">
              {cargando ? (
                <p className="py-12 text-center text-sm font-medium text-slate-500">
                  Buscando cupones cerca tuyo...
                </p>
              ) : cuponesFiltrados.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-base font-bold">
                    No encontramos cupones con estos filtros
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Probá ampliar la distancia o elegir otro rubro.
                  </p>
                </div>
              ) : (
                cuponesFiltrados.map((c) => {
                  const pocos = c.cupos_disponibles > 0 && c.cupos_disponibles <= 3;
                  const pronto = vencePronto(c.fin);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSeleccionar(c)}
                      className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-marca-500/60 hover:shadow-md active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                          <span
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-white"
                            style={{ backgroundColor: c.rubro_color }}
                          >
                            {emojiPorIcono(c.rubro_icono)} {c.rubro_nombre}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-slate-500">
                            <MapPin className="h-3.5 w-3.5" />
                            {formatearDistancia(c.distancia_metros)}
                          </span>
                          {pocos && (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              ¡Últimos {c.cupos_disponibles}!
                            </span>
                          )}
                          {pronto && (
                            <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] text-red-700 dark:bg-red-950 dark:text-red-300">
                              Vence pronto
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 truncate text-base font-extrabold text-slate-900 group-hover:text-marca-500 dark:text-white">
                          {c.comercio_nombre}
                        </h3>
                        <p className="line-clamp-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                          {c.producto}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-500">
                          {c.comercio_direccion} · Quedan {c.cupos_disponibles} de{" "}
                          {c.cupo_diario} hoy
                        </p>
                      </div>
                      <div
                        className="shrink-0 rounded-xl px-3.5 py-2.5 text-center text-base font-black text-white shadow-sm sm:text-lg"
                        style={{ backgroundColor: c.rubro_color }}
                      >
                        {formatearBeneficioLargo(c.tipo_beneficio, c.valor)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Bottom Sheet: Ficha del cupón */}
        {seleccionado && !emitido && (
          <div className="anim-sheet absolute inset-x-0 bottom-0 z-30 mx-auto max-w-lg rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-2xl sm:bottom-4 sm:rounded-3xl sm:border dark:border-slate-800 dark:bg-slate-950">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold text-white"
                    style={{ backgroundColor: seleccionado.rubro_color }}
                  >
                    {emojiPorIcono(seleccionado.rubro_icono)}{" "}
                    {seleccionado.rubro_nombre}
                  </span>
                  {seleccionado.cupos_disponibles > 0 &&
                    seleccionado.cupos_disponibles <= 3 && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        ¡Últimos cupos!
                      </span>
                    )}
                </div>
                <h2 className="mt-1.5 text-xl font-extrabold">
                  {seleccionado.comercio_nombre}
                </h2>
                <p className="flex items-center gap-1 text-sm text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-marca-500" />
                  <span>
                    {seleccionado.comercio_direccion} ·{" "}
                    {formatearDistancia(seleccionado.distancia_metros)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeleccionado(null)}
                aria-label="Cerrar ficha"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <div
                className="text-3xl font-black tracking-tight"
                style={{ color: seleccionado.rubro_color }}
              >
                {formatearBeneficioLargo(
                  seleccionado.tipo_beneficio,
                  seleccionado.valor
                )}
              </div>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                {seleccionado.producto}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Ticket className="h-3.5 w-3.5 text-marca-500" />
                  Quedan {seleccionado.cupos_disponibles} de{" "}
                  {seleccionado.cupo_diario} hoy
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-marca-500" />
                  Hasta {formatearVigencia(seleccionado.fin)}
                </span>
              </div>
            </div>

            {errorMsg && (
              <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={seleccionado.cupos_disponibles <= 0}
              onClick={() => solicitarEmitir(seleccionado)}
              className="mt-4 h-12 w-full rounded-xl bg-marca-500 text-base font-extrabold text-white shadow-md shadow-marca-500/25 transition hover:bg-marca-600 active:scale-[0.99] disabled:opacity-45"
            >
              {seleccionado.cupos_disponibles <= 0
                ? "Cupo agotado por hoy"
                : "Obtener cupón gratis"}
            </button>
          </div>
        )}
      </div>

      {/* Modal: Verificación de teléfono */}
      {modalTelefono && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="anim-sheet w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <h3 className="text-xl font-extrabold">Verificá tu teléfono</h3>
            <p className="mt-1 text-sm text-slate-500">
              Solo te lo pedimos la primera vez para asegurar un cupón por
              persona. Sin contraseñas ni datos extra.
            </p>

            {pasoOtp === "tel" ? (
              <div className="mt-4 space-y-3">
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej: 341 555 1234"
                  className="h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base font-medium focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                {errorMsg && (
                  <p className="text-sm font-semibold text-red-600">{errorMsg}</p>
                )}
                <button
                  type="button"
                  onClick={enviarOtp}
                  className="h-12 w-full rounded-xl bg-marca-500 font-bold text-white transition hover:bg-marca-600"
                >
                  Enviar código
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {codigoDemo && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Modo prueba: tu código es{" "}
                    <span className="font-mono text-base font-black">
                      {codigoDemo}
                    </span>
                  </div>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  value={codigoOtp}
                  onChange={(e) => setCodigoOtp(e.target.value)}
                  placeholder="Código de 6 dígitos"
                  className="h-12 w-full rounded-xl border border-slate-300 px-3.5 text-center font-mono text-lg font-extrabold tracking-widest focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                {errorMsg && (
                  <p className="text-sm font-semibold text-red-600">{errorMsg}</p>
                )}
                <button
                  type="button"
                  onClick={confirmarOtp}
                  className="h-12 w-full rounded-xl bg-marca-500 font-bold text-white transition hover:bg-marca-600"
                >
                  Confirmar y obtener cupón
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setModalTelefono(false)}
              className="mt-2 h-11 w-full text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Modal: Cupón generado */}
      {emitido && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="anim-sheet w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-slate-900">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Cupón listo para usar
            </span>
            <h3 className="mt-2.5 text-xl font-extrabold">
              {emitido.comercio_nombre}
            </h3>
            <p className="text-sm font-medium text-slate-500">{emitido.producto}</p>

            <div className="my-4 inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <QRCodeSVG value={emitido.codigo} size={156} />
            </div>

            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Decí este código en caja
              </p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <p className="font-mono text-3xl font-black tracking-widest text-slate-900 dark:text-white">
                  {emitido.codigo}
                </p>
                <button
                  type="button"
                  onClick={() => copiarCodigo(emitido.codigo)}
                  aria-label="Copiar código"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200/80 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiado ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-3 text-sm font-extrabold">
              {segundosRestantes > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-marca-500">
                  <Clock className="h-4 w-4" />
                  Vence en {hh}:{mm}:{ss}
                </span>
              ) : (
                <span className="text-red-600">Cupón vencido</span>
              )}
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setEmitido(null);
                  setSeleccionado(null);
                }}
                className="h-12 w-full rounded-xl bg-slate-900 font-bold text-white dark:bg-white dark:text-slate-900"
              >
                Volver al mapa
              </button>
              <button
                type="button"
                onClick={() => setModalReporte(true)}
                className="inline-flex h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-red-600 hover:underline dark:text-red-400"
              >
                <AlertTriangle className="h-4 w-4" />
                Reportar un problema
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Mis Cupones */}
      {modalMisCupones && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="anim-sheet flex max-h-[85dvh] w-full max-w-md flex-col rounded-3xl bg-white p-5 shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-lg font-extrabold">Mis cupones</h3>
              <button
                type="button"
                onClick={() => setModalMisCupones(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto">
              {misCupones.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Todavía no generaste cupones. Elegí un local en el mapa para empezar.
                </p>
              ) : (
                misCupones.map((mc) => {
                  const vencido =
                    mc.estado === "emitido" &&
                    new Date(mc.vence_en).getTime() <= Date.now();
                  return (
                    <button
                      key={mc.id}
                      type="button"
                      disabled={mc.estado === "canjeado" || vencido}
                      onClick={() => {
                        setModalMisCupones(false);
                        setEmitido({
                          cupon_emitido_id: mc.id,
                          codigo: mc.codigo,
                          emitido_en: mc.emitido_en,
                          vence_en: mc.vence_en,
                          comercio_nombre: mc.comercio_nombre,
                          producto: mc.producto,
                        });
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-marca-500 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold">
                          {mc.comercio_nombre}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {mc.producto}
                        </p>
                        <p className="mt-1 font-mono text-xs font-bold text-marca-500">
                          {mc.codigo}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          mc.estado === "canjeado"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : vencido
                            ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            : "bg-marca-100 text-marca-700 dark:bg-marca-500/20 dark:text-marca-100"
                        }`}
                      >
                        {mc.estado === "canjeado"
                          ? "Canjeado"
                          : vencido
                          ? "Vencido"
                          : "Ver QR"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reportar un problema */}
      {modalReporte && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="anim-sheet w-full max-w-sm rounded-3xl bg-white p-6 dark:bg-slate-900">
            <h3 className="text-lg font-extrabold">Reportar un problema</h3>
            {reporteOk ? (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                {reporteOk}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <select
                  value={motivoReporte}
                  onChange={(e) => setMotivoReporte(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="no_respetado">El local no respetó el cupón</option>
                  <option value="precio_distinto">El precio era distinto</option>
                  <option value="cerrado">El local estaba cerrado</option>
                  <option value="otro">Otro motivo</option>
                </select>
                <textarea
                  rows={3}
                  value={detalleReporte}
                  onChange={(e) => setDetalleReporte(e.target.value)}
                  placeholder="Contanos brevemente qué pasó (opcional)"
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalReporte(false)}
                    className="h-11 flex-1 rounded-xl border border-slate-300 text-sm font-bold dark:border-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={enviarReporte}
                    className="h-11 flex-1 rounded-xl bg-red-600 text-sm font-bold text-white"
                  >
                    Enviar reporte
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
