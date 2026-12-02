"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  LogOut,
  MapPin,
  Pause,
  Play,
  QrCode,
  Store,
  Tag,
  Trash2,
  XCircle,
} from "lucide-react";
import { Rubro, formatearBeneficioLargo, formatearVigencia } from "@/lib/formato";

const MapaSelectorUbicacion = dynamic(() => import("./MapaSelectorUbicacion"), {
  ssr: false,
  loading: () => (
    <div className="grid h-60 w-full place-items-center rounded-2xl bg-slate-100 text-sm text-slate-500 dark:bg-slate-800">
      Cargando mapa...
    </div>
  ),
});

interface SesionComercio {
  comercio_id: number;
  nombre: string;
  solo_caja: boolean;
}

interface CuponComercio {
  id: number;
  rubro_id: number;
  rubro_nombre: string;
  rubro_color: string;
  producto: string;
  tipo_beneficio: "2x1" | "precio_cerrado" | "porcentaje";
  valor: number | null;
  cupo_diario: number;
  cupos_disponibles: number;
  fin: string;
  estado: "activo" | "pausado";
}

interface MetricasData {
  totales: {
    generados: number;
    canjeados: number;
    porcentaje_conversion: number;
    ventas_acumuladas: number;
    clientes_nuevos: number;
  };
  por_promocion: Array<{
    cupon_id: number;
    producto: string;
    estado_cupon: string;
    generados: number;
    canjeados: number;
    porcentaje_conversion: number;
    ventas_acumuladas: number;
    clientes_nuevos: number;
  }>;
}

export default function VistaComercio({
  onCambioDatos,
}: {
  onCambioDatos: () => void;
}) {
  const [sesion, setSesion] = useState<SesionComercio | null>(null);
  const [tab, setTab] = useState<"caja" | "cupones" | "metricas" | "perfil">("caja");
  const [rubros, setRubros] = useState<Rubro[]>([]);

  const [modoPin, setModoPin] = useState(false);
  const [email, setEmail] = useState("brasa@demo.com");
  const [clave, setClave] = useState("demo1234");
  const [pinCaja, setPinCaja] = useState("");
  const [errorLogin, setErrorLogin] = useState<string | null>(null);

  const [codigoCanje, setCodigoCanje] = useState("");
  const [montoVenta, setMontoVenta] = useState("");
  const [clienteNuevo, setClienteNuevo] = useState<boolean | null>(null);
  const [resCanje, setResCanje] = useState<{
    ok: boolean;
    mensaje: string;
    producto?: string;
  } | null>(null);

  const [cupones, setCupones] = useState<CuponComercio[]>([]);
  const [editId, setEditId] = useState<number | null>(null);
  const [fRubro, setFRubro] = useState(1);
  const [fProducto, setFProducto] = useState("");
  const [fTipo, setFTipo] = useState<"2x1" | "precio_cerrado" | "porcentaje">("porcentaje");
  const [fValor, setFValor] = useState("20");
  const [fCupo, setFCupo] = useState("20");
  const [fFin, setFFin] = useState(() => {
    const d = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
    return d.toISOString().slice(0, 16);
  });
  const [msgCupon, setMsgCupon] = useState<string | null>(null);

  const [metricas, setMetricas] = useState<MetricasData | null>(null);

  const [pNombre, setPNombre] = useState("");
  const [pDireccion, setPDireccion] = useState("");
  const [pRubro, setPRubro] = useState(1);
  const [pLat, setPLat] = useState(-32.9468);
  const [pLng, setPLng] = useState(-60.6393);
  const [pPin, setPPin] = useState("");
  const [msgPerfil, setMsgPerfil] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rubros")
      .then((r) => r.json())
      .then((d) => setRubros(d.rubros || []));

    fetch("/api/auth/yo")
      .then((r) => r.json())
      .then((d) => {
        if (d.comercio) setSesion(d.comercio);
      });
  }, []);

  const cargarTodoComercio = useCallback(async () => {
    if (!sesion || sesion.solo_caja) return;
    const [rCup, rMet, rPer] = await Promise.all([
      fetch("/api/comercio/cupones").then((r) => r.json()),
      fetch("/api/comercio/metricas").then((r) => r.json()),
      fetch("/api/comercio/perfil").then((r) => r.json()),
    ]);
    setCupones(rCup.cupones || []);
    setMetricas(rMet.totales ? rMet : null);
    if (rPer.perfil) {
      setPNombre(rPer.perfil.nombre);
      setPDireccion(rPer.perfil.direccion);
      setPRubro(rPer.perfil.rubro_id);
      setPLat(rPer.perfil.latitud);
      setPLng(rPer.perfil.longitud);
      setFRubro(rPer.perfil.rubro_id);
    }
  }, [sesion]);

  useEffect(() => {
    cargarTodoComercio();
  }, [cargarTodoComercio]);

  async function iniciarSesion(e: React.FormEvent) {
    e.preventDefault();
    setErrorLogin(null);
    const res = await fetch("/api/comercio/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        modoPin ? { email, pin_caja: pinCaja } : { email, clave }
      ),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorLogin(data.error);
      return;
    }
    setSesion(data.comercio);
    setTab("caja");
  }

  async function cerrarSesion() {
    await fetch("/api/comercio/logout", { method: "POST" });
    setSesion(null);
  }

  async function canjear(e: React.FormEvent) {
    e.preventDefault();
    setResCanje(null);
    const res = await fetch("/api/comercio/canjear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        codigo: codigoCanje,
        monto_venta: montoVenta || null,
        cliente_nuevo: clienteNuevo,
      }),
    });
    const data = await res.json();
    setResCanje(data);
    if (data.ok) {
      setCodigoCanje("");
      setMontoVenta("");
      setClienteNuevo(null);
      cargarTodoComercio();
      onCambioDatos();
    }
  }

  async function guardarCupon(e: React.FormEvent) {
    e.preventDefault();
    setMsgCupon(null);
    const payload = {
      rubro_id: fRubro,
      producto: fProducto,
      tipo_beneficio: fTipo,
      valor: fTipo === "2x1" ? null : Number(fValor),
      cupo_diario: Number(fCupo),
      fin: new Date(fFin).toISOString(),
    };

    const url = editId
      ? `/api/comercio/cupones/${editId}`
      : "/api/comercio/cupones";
    const method = editId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsgCupon(data.error);
      return;
    }

    setEditId(null);
    setFProducto("");
    setMsgCupon(editId ? "Cupón actualizado" : "Cupón publicado en el mapa");
    await cargarTodoComercio();
    onCambioDatos();
  }

  async function cambiarEstado(c: CuponComercio) {
    const nuevo = c.estado === "activo" ? "pausado" : "activo";
    await fetch(`/api/comercio/cupones/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevo }),
    });
    await cargarTodoComercio();
    onCambioDatos();
  }

  async function eliminarCupon(id: number) {
    await fetch(`/api/comercio/cupones/${id}`, { method: "DELETE" });
    await cargarTodoComercio();
    onCambioDatos();
  }

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setMsgPerfil(null);
    const res = await fetch("/api/comercio/perfil", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: pNombre,
        direccion: pDireccion,
        rubro_id: pRubro,
        latitud: pLat,
        longitud: pLng,
        pin_caja: pPin || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsgPerfil(data.error);
      return;
    }
    setPPin("");
    setMsgPerfil("Perfil actualizado al instante en el mapa");
    onCambioDatos();
  }

  if (!sesion) {
    return (
      <div className="mx-auto max-w-md p-4 pt-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-marca-50 text-marca-500 dark:bg-marca-500/15">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold">Panel de Comercio</h2>
              <p className="text-xs text-slate-500">
                Validá códigos en caja o publicá tus cupones
              </p>
            </div>
          </div>

          <div className="mt-5 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setModoPin(false)}
              className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${
                !modoPin
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              Panel completo
            </button>
            <button
              type="button"
              onClick={() => setModoPin(true)}
              className={`h-10 flex-1 rounded-lg text-xs font-bold transition ${
                modoPin
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              Solo PIN de caja
            </button>
          </div>

          <form onSubmit={iniciarSesion} className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-bold uppercase text-slate-500">
                Email del comercio
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {modoPin ? (
              <div>
                <label className="text-xs font-bold uppercase text-slate-500">
                  PIN de caja
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={pinCaja}
                  onChange={(e) => setPinCaja(e.target.value)}
                  placeholder="Ej: 1234"
                  className="mt-1 h-12 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold uppercase text-slate-500">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}

            {errorLogin && (
              <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
                {errorLogin}
              </p>
            )}

            <button
              type="submit"
              className="h-12 w-full rounded-xl bg-marca-500 font-extrabold text-white shadow-md shadow-marca-500/20 transition hover:bg-marca-600"
            >
              Ingresar
            </button>
          </form>

          <div className="mt-4 rounded-xl bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
            <strong>Demo precargada:</strong> brasa@demo.com · Clave:{" "}
            <code>demo1234</code> · PIN caja: <code>1234</code>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl pb-16">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
        <div>
          <h2 className="text-base font-extrabold">{sesion.nombre}</h2>
          <p className="text-xs text-slate-500">
            {sesion.solo_caja
              ? "Modo caja (solo validación)"
              : "Extranet autogestionable"}
          </p>
        </div>
        <button
          type="button"
          onClick={cerrarSesion}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" />
          Salir
        </button>
      </div>

      {!sesion.solo_caja && (
        <div className="grid grid-cols-4 border-b border-slate-200 bg-white text-xs font-bold dark:border-slate-800 dark:bg-slate-950">
          {(
            [
              ["caja", "Caja", QrCode],
              ["cupones", "Cupones", Tag],
              ["metricas", "Métricas", BarChart3],
              ["perfil", "Perfil", MapPin],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex h-12 items-center justify-center gap-1.5 border-b-2 transition ${
                tab === id
                  ? "border-marca-500 text-marca-500"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="p-4">
        {tab === "caja" && (
          <form
            onSubmit={canjear}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <label className="text-xs font-bold uppercase text-slate-500">
                Código del cliente
              </label>
              <input
                type="text"
                required
                value={codigoCanje}
                onChange={(e) => setCodigoCanje(e.target.value.toUpperCase())}
                placeholder="CL-XXXXXX"
                className="mt-1.5 h-16 w-full rounded-2xl border-2 border-slate-300 px-4 text-center font-mono text-2xl font-black uppercase tracking-widest focus:border-marca-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500">
                  Monto venta (opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={montoVenta}
                  onChange={(e) => setMontoVenta(e.target.value)}
                  placeholder="$ Ej: 15000"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500">
                  ¿Es cliente nuevo?
                </label>
                <div className="mt-1 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setClienteNuevo(clienteNuevo === true ? null : true)
                    }
                    className={`h-11 flex-1 rounded-xl border text-sm font-bold transition ${
                      clienteNuevo === true
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setClienteNuevo(clienteNuevo === false ? null : false)
                    }
                    className={`h-11 flex-1 rounded-xl border text-sm font-bold transition ${
                      clienteNuevo === false
                        ? "border-slate-900 bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                        : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="h-14 w-full rounded-2xl bg-emerald-600 text-lg font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              Canjear
            </button>

            {resCanje && (
              <div
                className={`flex flex-col items-center rounded-2xl p-4 text-center font-bold ${
                  resCanje.ok
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                    : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"
                }`}
              >
                {resCanje.ok ? (
                  <CheckCircle2 className="mb-1 h-7 w-7 text-emerald-600" />
                ) : (
                  <XCircle className="mb-1 h-7 w-7 text-red-600" />
                )}
                <p className="text-lg">{resCanje.mensaje}</p>
                {resCanje.producto && (
                  <p className="mt-0.5 text-sm font-medium opacity-90">
                    {resCanje.producto}
                  </p>
                )}
              </div>
            )}
          </form>
        )}

        {tab === "cupones" && !sesion.solo_caja && (
          <div className="space-y-5">
            <form
              onSubmit={guardarCupon}
              className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-base font-extrabold">
                {editId ? "Editar cupón" : "Publicar nuevo cupón"}
              </h3>

              <div>
                <label className="text-xs font-bold text-slate-500">Rubro</label>
                <select
                  value={fRubro}
                  onChange={(e) => setFRubro(Number(e.target.value))}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  {rubros.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500">
                  Producto o servicio específico *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={fProducto}
                  onChange={(e) => setFProducto(e.target.value)}
                  placeholder="Ej: Hamburguesa Doble Cheddar con Papas"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500">
                    Tipo de beneficio
                  </label>
                  <select
                    value={fTipo}
                    onChange={(e) =>
                      setFTipo(
                        e.target.value as "2x1" | "precio_cerrado" | "porcentaje"
                      )
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="porcentaje">Porcentaje (%)</option>
                    <option value="precio_cerrado">Precio cerrado ($)</option>
                    <option value="2x1">2x1</option>
                  </select>
                </div>

                {fTipo !== "2x1" && (
                  <div>
                    <label className="text-xs font-bold text-slate-500">
                      {fTipo === "porcentaje"
                        ? "Porcentaje (1-100)"
                        : "Precio ($)"}
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max={fTipo === "porcentaje" ? 100 : undefined}
                      value={fValor}
                      onChange={(e) => setFValor(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500">
                    Cupo diario
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={fCupo}
                    onChange={(e) => setFCupo(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500">
                    Vigencia hasta
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={fFin}
                    onChange={(e) => setFFin(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              {msgCupon && (
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {msgCupon}
                </p>
              )}

              <div className="flex gap-2">
                {editId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(null);
                      setFProducto("");
                    }}
                    className="h-12 flex-1 rounded-xl border border-slate-300 font-bold"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="h-12 flex-1 rounded-xl bg-marca-500 font-extrabold text-white shadow-sm transition hover:bg-marca-600"
                >
                  {editId ? "Guardar cambios" : "Publicar cupón"}
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {cupones.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-500">
                        {c.rubro_nombre} ·{" "}
                        {c.estado === "activo" ? "🟢 Activo" : "⏸️ Pausado"}
                      </span>
                      <h4 className="font-bold">{c.producto}</h4>
                      <p className="text-xs text-slate-500">
                        Quedan {c.cupos_disponibles}/{c.cupo_diario} hoy · Hasta{" "}
                        {formatearVigencia(c.fin)}
                      </p>
                    </div>
                    <span
                      className="rounded-xl px-3 py-1 text-sm font-black text-white"
                      style={{ backgroundColor: c.rubro_color }}
                    >
                      {formatearBeneficioLargo(c.tipo_beneficio, c.valor)}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditId(c.id);
                        setFRubro(c.rubro_id);
                        setFProducto(c.producto);
                        setFTipo(c.tipo_beneficio);
                        setFValor(c.valor ? String(c.valor) : "");
                        setFCupo(String(c.cupo_diario));
                        setFFin(new Date(c.fin).toISOString().slice(0, 16));
                      }}
                      className="h-10 flex-1 rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarEstado(c)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                    >
                      {c.estado === "activo" ? (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Pausar
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" /> Reanudar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminarCupon(c.id)}
                      aria-label="Eliminar cupón"
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-red-200 px-3 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "metricas" && !sesion.solo_caja && metricas && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-slate-500">Generados</p>
                <p className="mt-1 text-3xl font-black">
                  {metricas.totales.generados}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-slate-500">Canjeados</p>
                <p className="mt-1 text-3xl font-black text-emerald-600">
                  {metricas.totales.canjeados}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-slate-500">Conversión</p>
                <p className="mt-1 text-2xl font-black text-marca-500">
                  {metricas.totales.porcentaje_conversion}%
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-marca-500"
                    style={{
                      width: `${Math.min(100, metricas.totales.porcentaje_conversion)}%`,
                    }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-slate-500">
                  Ventas / Nuevos
                </p>
                <p className="mt-1 text-lg font-black">
                  ${metricas.totales.ventas_acumuladas.toLocaleString("es-AR")}
                </p>
                <p className="text-xs text-slate-500">
                  {metricas.totales.clientes_nuevos} clientes nuevos
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-extrabold">Detalle por promoción</h3>
              {metricas.por_promocion.map((m) => (
                <div
                  key={m.cupon_id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex justify-between font-bold">
                    <span>{m.producto}</span>
                    <span className="text-xs uppercase text-slate-500">
                      {m.estado_cupon}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>Gen: {m.generados}</span>
                    <span>Canj: {m.canjeados}</span>
                    <span>Conv: {m.porcentaje_conversion}%</span>
                    <span>
                      Ventas: ${Number(m.ventas_acumuladas).toLocaleString("es-AR")}
                    </span>
                    <span>Nuevos: {m.clientes_nuevos}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "perfil" && !sesion.solo_caja && (
          <form
            onSubmit={guardarPerfil}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <label className="text-xs font-bold text-slate-500">
                Nombre del local *
              </label>
              <input
                type="text"
                required
                value={pNombre}
                onChange={(e) => setPNombre(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500">
                Dirección exacta *
              </label>
              <input
                type="text"
                required
                value={pDireccion}
                onChange={(e) => setPDireccion(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500">Rubro</label>
              <select
                value={pRubro}
                onChange={(e) => setPRubro(Number(e.target.value))}
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {rubros.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-500">
                Ubicación exacta en el mapa
              </label>
              <MapaSelectorUbicacion
                latitud={pLat}
                longitud={pLng}
                onCambiar={(lat, lng, dir) => {
                  setPLat(lat);
                  setPLng(lng);
                  if (dir && !pDireccion) setPDireccion(dir);
                }}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500">
                Cambiar PIN de caja (opcional, mín. 4 dígitos)
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pPin}
                onChange={(e) => setPPin(e.target.value)}
                placeholder="Dejar vacío para mantener el actual"
                className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {msgPerfil && (
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {msgPerfil}
              </p>
            )}

            <button
              type="submit"
              className="h-12 w-full rounded-xl bg-marca-500 font-extrabold text-white shadow-sm transition hover:bg-marca-600"
            >
              Guardar perfil
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
