"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CuponPublico,
  ROSARIO_CENTRO,
  Rubro,
  emojiPorIcono,
  formatearBeneficioLargo,
  formatearDistancia,
  formatearVigencia,
} from "@/lib/formato";

const MapaRosario = dynamic(() => import("./MapaRosario"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-stone-100 text-sm text-stone-500 dark:bg-stone-900">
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

export default function VistaUsuario({ refresco }: { refresco: number }) {
  const [modo, setModo] = useState<"mapa" | "lista">("mapa");
  const [rubros, setRubros] = useState<Rubro[]>([]);
  const [rubroSel, setRubroSel] = useState<number | null>(null);
  const [distanciaKm, setDistanciaKm] = useState<number | null>(null);
  const [ubicacion, setUbicacion] = useState(ROSARIO_CENTRO);
  const [cupones, setCupones] = useState<CuponPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [seleccionado, setSeleccionado] = useState<CuponPublico | null>(null);

  // Verificación de teléfono y cupón emitido
  const [usuarioVerificado, setUsuarioVerificado] = useState(false);
  const [modalTelefono, setModalTelefono] = useState(false);
  const [pasoOtp, setPasoOtp] = useState<"tel" | "codigo">("tel");
  const [telefono, setTelefono] = useState("");
  const [codigoOtp, setCodigoOtp] = useState("");
  const [codigoDemo, setCodigoDemo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [emitido, setEmitido] = useState<CuponEmitidoActivo | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  // Reporte
  const [modalReporte, setModalReporte] = useState(false);
  const [motivoReporte, setMotivoReporte] = useState("no_respetado");
  const [detalleReporte, setDetalleReporte] = useState("");
  const [reporteOk, setReporteOk] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rubros")
      .then((r) => r.json())
      .then((d) => setRubros(d.rubros || []));

    fetch("/api/auth/yo")
      .then((r) => r.json())
      .then((d) => setUsuarioVerificado(Boolean(d.usuario)));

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
  }, []);

  const cargarCupones = useCallback(async () => {
    setCargando(true);
    try {
      const qs = new URLSearchParams({
        lat: String(ubicacion.lat),
        lng: String(ubicacion.lng),
      });
      if (rubroSel) qs.set("rubro_id", String(rubroSel));
      if (distanciaKm) qs.set("distancia_km", String(distanciaKm));

      const res = await fetch(`/api/cupones?${qs.toString()}`);
      const data = await res.json();
      setCupones(data.cupones || []);
    } finally {
      setCargando(false);
    }
  }, [ubicacion, rubroSel, distanciaKm]);

  useEffect(() => {
    cargarCupones();
  }, [cargarCupones, refresco]);

  // Cuenta regresiva del cupón emitido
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

  const hh = String(Math.floor(segundosRestantes / 3600)).padStart(2, "0");
  const mm = String(Math.floor((segundosRestantes % 3600) / 60)).padStart(2, "0");
  const ss = String(segundosRestantes % 60).padStart(2, "0");

  return (
    <div className="flex h-[calc(100dvh-56px)] flex-col">
      {/* Barra de controles: Mapa/Lista + Filtros */}
      <div className="z-20 space-y-2 border-b border-stone-200 bg-white px-3 py-2.5 dark:border-stone-800 dark:bg-stone-950">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-stone-100 p-1 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setModo("mapa")}
              className={`h-10 rounded-lg px-4 text-sm font-bold transition ${
                modo === "mapa"
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              🗺️ Mapa
            </button>
            <button
              type="button"
              onClick={() => setModo("lista")}
              className={`h-10 rounded-lg px-4 text-sm font-bold transition ${
                modo === "lista"
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              📋 Lista ({cupones.length})
            </button>
          </div>

          <select
            aria-label="Filtrar por distancia"
            value={distanciaKm ?? ""}
            onChange={(e) =>
              setDistanciaKm(e.target.value ? Number(e.target.value) : null)
            }
            className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold dark:border-stone-700 dark:bg-stone-900"
          >
            <option value="">Cualquier distancia</option>
            <option value="1">Hasta 1 km</option>
            <option value="3">Hasta 3 km</option>
            <option value="6">Hasta 6 km</option>
          </select>
        </div>

        {/* Barra horizontal deslizable de rubros */}
        <div className="scrollbar-oculta flex gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setRubroSel(null)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
              rubroSel === null
                ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                : "bg-stone-100 text-stone-700 dark:bg-stone-900 dark:text-stone-300"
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
                  ? { backgroundColor: r.color, color: "#fff" }
                  : undefined
              }
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                rubroSel === r.id
                  ? ""
                  : "bg-stone-100 text-stone-700 dark:bg-stone-900 dark:text-stone-300"
              }`}
            >
              {emojiPorIcono(r.icono)} {r.nombre}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido principal: Mapa o Lista */}
      <div className="relative flex-1 overflow-hidden">
        {modo === "mapa" ? (
          <MapaRosario
            cupones={cupones}
            ubicacionUsuario={ubicacion}
            onCambiarUbicacionUsuario={setUbicacion}
            seleccionado={seleccionado}
            onSeleccionar={(c) => {
              setErrorMsg(null);
              setSeleccionado(c);
            }}
          />
        ) : (
          <div className="h-full overflow-y-auto p-3 space-y-3">
            {cargando ? (
              <p className="py-10 text-center text-sm text-stone-500">
                Buscando cupones cerca tuyo...
              </p>
            ) : cupones.length === 0 ? (
              <p className="py-10 text-center text-sm text-stone-500">
                No hay cupones activos con estos filtros. Probá ampliar la distancia.
              </p>
            ) : (
              cupones.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSeleccionado(c);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition active:scale-[0.99] dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-stone-500">
                      <span
                        className="rounded-full px-2 py-0.5 text-white"
                        style={{ backgroundColor: c.rubro_color }}
                      >
                        {c.rubro_nombre}
                      </span>
                      <span>• {formatearDistancia(c.distancia_metros)}</span>
                    </div>
                    <h3 className="mt-1 truncate text-base font-bold">
                      {c.comercio_nombre}
                    </h3>
                    <p className="line-clamp-1 text-sm text-stone-600 dark:text-stone-300">
                      {c.producto}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Quedan {c.cupos_disponibles} de {c.cupo_diario} hoy
                    </p>
                  </div>
                  <div
                    className="shrink-0 rounded-2xl px-3.5 py-2.5 text-center text-lg font-black text-white"
                    style={{ backgroundColor: c.rubro_color }}
                  >
                    {formatearBeneficioLargo(c.tipo_beneficio, c.valor)}
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Bottom Sheet: Ficha del cupón */}
        {seleccionado && !emitido && (
          <div className="absolute inset-x-0 bottom-0 z-[500] rounded-t-3xl border-t border-stone-200 bg-white p-5 shadow-2xl dark:border-stone-800 dark:bg-stone-950">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300 dark:bg-stone-700" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                  style={{ backgroundColor: seleccionado.rubro_color }}
                >
                  {emojiPorIcono(seleccionado.rubro_icono)}{" "}
                  {seleccionado.rubro_nombre}
                </span>
                <h2 className="mt-1.5 text-xl font-extrabold">
                  {seleccionado.comercio_nombre}
                </h2>
                <p className="text-sm text-stone-500">
                  {seleccionado.comercio_direccion} ·{" "}
                  {formatearDistancia(seleccionado.distancia_metros)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeleccionado(null)}
                aria-label="Cerrar ficha"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-lg font-bold dark:bg-stone-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 rounded-2xl bg-stone-100 p-4 dark:bg-stone-900">
              <div
                className="text-3xl font-black"
                style={{ color: seleccionado.rubro_color }}
              >
                {formatearBeneficioLargo(
                  seleccionado.tipo_beneficio,
                  seleccionado.valor
                )}
              </div>
              <p className="mt-1 text-base font-semibold">
                {seleccionado.producto}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-stone-600 dark:text-stone-400">
                <span>
                  🎟️ Quedan {seleccionado.cupos_disponibles} de{" "}
                  {seleccionado.cupo_diario} hoy
                </span>
                <span>⏰ Hasta {formatearVigencia(seleccionado.fin)}</span>
              </div>
            </div>

            {errorMsg && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={seleccionado.cupos_disponibles <= 0}
              onClick={() => solicitarEmitir(seleccionado)}
              className="mt-4 h-12 w-full rounded-2xl bg-stone-900 text-base font-bold text-white transition active:scale-[0.99] disabled:opacity-45 dark:bg-white dark:text-stone-900"
            >
              {seleccionado.cupos_disponibles <= 0
                ? "Cupo agotado por hoy"
                : "Obtener cupón"}
            </button>
          </div>
        )}
      </div>

      {/* Modal: Verificación de teléfono */}
      {modalTelefono && (
        <div className="fixed inset-0 z-[700] grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-stone-900">
            <h3 className="text-lg font-extrabold">Verificá tu teléfono</h3>
            <p className="mt-1 text-sm text-stone-500">
              Solo te lo pedimos la primera vez para asegurar un cupón por
              persona.
            </p>

            {pasoOtp === "tel" ? (
              <div className="mt-4 space-y-3">
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej: 341 555 1234"
                  className="h-12 w-full rounded-xl border border-stone-300 px-3.5 text-base dark:border-stone-700 dark:bg-stone-950"
                />
                {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}
                <button
                  type="button"
                  onClick={enviarOtp}
                  className="h-12 w-full rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
                >
                  Enviar código
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {codigoDemo && (
                  <div className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Modo prueba: tu código es <span className="text-base">{codigoDemo}</span>
                  </div>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  value={codigoOtp}
                  onChange={(e) => setCodigoOtp(e.target.value)}
                  placeholder="Código de 6 dígitos"
                  className="h-12 w-full rounded-xl border border-stone-300 px-3.5 text-center text-lg font-bold tracking-widest dark:border-stone-700 dark:bg-stone-950"
                />
                {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}
                <button
                  type="button"
                  onClick={confirmarOtp}
                  className="h-12 w-full rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
                >
                  Confirmar y obtener cupón
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setModalTelefono(false)}
              className="mt-3 h-11 w-full text-sm font-semibold text-stone-500"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Modal: Cupón generado (QR + Código + Cuenta regresiva 2h) */}
      {emitido && (
        <div className="fixed inset-0 z-[700] grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-stone-900">
            <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Cupón activo
            </span>
            <h3 className="mt-2 text-xl font-extrabold">
              {emitido.comercio_nombre}
            </h3>
            <p className="text-sm text-stone-500">{emitido.producto}</p>

            <div className="my-4 inline-flex rounded-2xl bg-white p-4 shadow-inner">
              <QRCodeSVG value={emitido.codigo} size={156} />
            </div>

            <div className="rounded-2xl bg-stone-100 py-3 dark:bg-stone-950">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Decí este código en caja
              </p>
              <p className="mt-1 font-mono text-3xl font-black tracking-widest">
                {emitido.codigo}
              </p>
            </div>

            <div className="mt-3 text-sm font-bold">
              {segundosRestantes > 0 ? (
                <span className="text-amber-600 dark:text-amber-400">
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
                className="h-12 w-full rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
              >
                Volver al mapa
              </button>
              <button
                type="button"
                onClick={() => setModalReporte(true)}
                className="h-11 w-full text-sm font-semibold text-red-600 dark:text-red-400"
              >
                Reportar un problema
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reportar un problema */}
      {modalReporte && (
        <div className="fixed inset-0 z-[800] grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 dark:bg-stone-900">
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
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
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
                  className="w-full rounded-xl border border-stone-300 p-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalReporte(false)}
                    className="h-11 flex-1 rounded-xl border border-stone-300 text-sm font-semibold dark:border-stone-700"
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
