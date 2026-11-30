"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { Rubro, formatearBeneficioLargo, formatearVigencia } from "@/lib/formato";

const MapaSelectorUbicacion = dynamic(() => import("./MapaSelectorUbicacion"), {
  ssr: false,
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

export default function VistaComercio({ onCambioDatos }: { onCambioDatos: () => void }) {
  const [sesion, setSesion] = useState<SesionComercio | null>(null);
  const [tab, setTab] = useState<"caja" | "cupones" | "metricas" | "perfil">("caja");
  const [rubros, setRubros] = useState<Rubro[]>([]);

  // Login
  const [modoPin, setModoPin] = useState(false);
  const [email, setEmail] = useState("brasa@demo.com");
  const [clave, setClave] = useState("demo1234");
  const [pinCaja, setPinCaja] = useState("");
  const [errorLogin, setErrorLogin] = useState<string | null>(null);

  // Caja
  const [codigoCanje, setCodigoCanje] = useState("");
  const [montoVenta, setMontoVenta] = useState("");
  const [clienteNuevo, setClienteNuevo] = useState<boolean | null>(null);
  const [resCanje, setResCanje] = useState<{ ok: boolean; mensaje: string; producto?: string } | null>(null);

  // Cupones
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

  // Métricas
  const [metricas, setMetricas] = useState<MetricasData | null>(null);

  // Perfil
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

    const url = editId ? `/api/comercio/cupones/${editId}` : "/api/comercio/cupones";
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
    setMsgPerfil("Perfil actualizado en el mapa");
    onCambioDatos();
  }

  if (!sesion) {
    return (
      <div className="mx-auto max-w-md p-4 pt-8">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-2xl font-extrabold">Panel de Comercio</h2>
          <p className="mt-1 text-sm text-stone-500">
            Ingresá para validar cupones en caja o gestionar tus promociones.
          </p>

          <div className="mt-4 flex rounded-xl bg-stone-100 p-1 dark:bg-stone-950">
            <button
              type="button"
              onClick={() => setModoPin(false)}
              className={`h-10 flex-1 rounded-lg text-sm font-bold ${
                !modoPin
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-500"
              }`}
            >
              Panel completo
            </button>
            <button
              type="button"
              onClick={() => setModoPin(true)}
              className={`h-10 flex-1 rounded-lg text-sm font-bold ${
                modoPin
                  ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                  : "text-stone-500"
              }`}
            >
              Solo PIN de caja
            </button>
          </div>

          <form onSubmit={iniciarSesion} className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-bold uppercase text-stone-500">
                Email del comercio
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-12 w-full rounded-xl border border-stone-300 px-3.5 dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            {modoPin ? (
              <div>
                <label className="text-xs font-bold uppercase text-stone-500">
                  PIN de caja
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  value={pinCaja}
                  onChange={(e) => setPinCaja(e.target.value)}
                  placeholder="Ej: 1234"
                  className="mt-1 h-12 w-full rounded-xl border border-stone-300 px-3.5 dark:border-stone-700 dark:bg-stone-950"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold uppercase text-stone-500">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  className="mt-1 h-12 w-full rounded-xl border border-stone-300 px-3.5 dark:border-stone-700 dark:bg-stone-950"
                />
              </div>
            )}

            {errorLogin && (
              <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
                {errorLogin}
              </p>
            )}

            <button
              type="submit"
              className="h-12 w-full rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
            >
              Ingresar
            </button>
          </form>

          <div className="mt-4 rounded-xl bg-stone-100 p-3 text-xs text-stone-600 dark:bg-stone-950 dark:text-stone-400">
            <strong>Demo precargada:</strong> brasa@demo.com · Clave:{" "}
            <code>demo1234</code> · PIN caja: <code>1234</code>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl pb-16">
      {/* Cabecera comercio */}
      <div className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-950">
        <div>
          <h2 className="text-base font-extrabold">{sesion.nombre}</h2>
          <p className="text-xs text-stone-500">
            {sesion.solo_caja ? "Modo caja (solo validación)" : "Extranet autogestionable"}
          </p>
        </div>
        <button
          type="button"
          onClick={cerrarSesion}
          className="h-10 rounded-xl border border-stone-300 px-3 text-xs font-bold dark:border-stone-700"
        >
          Salir
        </button>
      </div>

      {/* Pestañas */}
      {!sesion.solo_caja && (
        <div className="grid grid-cols-4 border-b border-stone-200 bg-white text-xs font-bold dark:border-stone-800 dark:bg-stone-950">
          {(
            [
              ["caja", "Caja"],
              ["cupones", "Cupones"],
              ["metricas", "Métricas"],
              ["perfil", "Perfil"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-12 border-b-2 transition ${
                tab === id
                  ? "border-stone-900 text-stone-900 dark:border-white dark:text-white"
                  : "border-transparent text-stone-500"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="p-4">
        {/* TAB 1: VALIDACIÓN EN CAJA */}
        {tab === "caja" && (
          <form
            onSubmit={canjear}
            className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div>
              <label className="text-xs font-bold uppercase text-stone-500">
                Código del cliente
              </label>
              <input
                type="text"
                required
                value={codigoCanje}
                onChange={(e) => setCodigoCanje(e.target.value.toUpperCase())}
                placeholder="CL-XXXXXX"
                className="mt-1.5 h-16 w-full rounded-2xl border-2 border-stone-300 px-4 text-center font-mono text-2xl font-black tracking-widest uppercase focus:border-stone-900 focus:outline-none dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-stone-500">
                  Monto venta (opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={montoVenta}
                  onChange={(e) => setMontoVenta(e.target.value)}
                  placeholder="$ Ej: 15000"
                  className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-500">
                  ¿Es cliente nuevo?
                </label>
                <div className="mt-1 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClienteNuevo(clienteNuevo === true ? null : true)}
                    className={`h-11 flex-1 rounded-xl text-sm font-bold border ${
                      clienteNuevo === true
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-stone-300 dark:border-stone-700"
                    }`}
                  >
                    Sí
                  </button>
                  <button
                    type="button"
                    onClick={() => setClienteNuevo(clienteNuevo === false ? null : false)}
                    className={`h-11 flex-1 rounded-xl text-sm font-bold border ${
                      clienteNuevo === false
                        ? "border-stone-900 bg-stone-900 text-white dark:bg-white dark:text-stone-900"
                        : "border-stone-300 dark:border-stone-700"
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="h-14 w-full rounded-2xl bg-emerald-600 text-lg font-extrabold text-white active:scale-[0.99]"
            >
              Canjear
            </button>

            {resCanje && (
              <div
                className={`rounded-2xl p-4 text-center font-bold ${
                  resCanje.ok
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                    : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"
                }`}
              >
                <p className="text-lg">{resCanje.mensaje}</p>
                {resCanje.producto && (
                  <p className="mt-1 text-sm font-medium opacity-90">
                    {resCanje.producto}
                  </p>
                )}
              </div>
            )}
          </form>
        )}

        {/* TAB 2: GESTOR DE CUPONES */}
        {tab === "cupones" && !sesion.solo_caja && (
          <div className="space-y-5">
            <form
              onSubmit={guardarCupon}
              className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
            >
              <h3 className="text-base font-extrabold">
                {editId ? "Editar cupón" : "Nuevo cupón"}
              </h3>

              <div>
                <label className="text-xs font-bold text-stone-500">Rubro</label>
                <select
                  value={fRubro}
                  onChange={(e) => setFRubro(Number(e.target.value))}
                  className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                >
                  {rubros.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-500">
                  Producto o servicio específico *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={fProducto}
                  onChange={(e) => setFProducto(e.target.value)}
                  placeholder="Ej: Hamburguesa Doble Cheddar con Papas"
                  className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-500">
                    Tipo de beneficio
                  </label>
                  <select
                    value={fTipo}
                    onChange={(e) =>
                      setFTipo(e.target.value as "2x1" | "precio_cerrado" | "porcentaje")
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                  >
                    <option value="porcentaje">Porcentaje (%)</option>
                    <option value="precio_cerrado">Precio cerrado ($)</option>
                    <option value="2x1">2x1</option>
                  </select>
                </div>

                {fTipo !== "2x1" && (
                  <div>
                    <label className="text-xs font-bold text-stone-500">
                      {fTipo === "porcentaje" ? "Porcentaje (1-100)" : "Precio ($)"}
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max={fTipo === "porcentaje" ? 100 : undefined}
                      value={fValor}
                      onChange={(e) => setFValor(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-500">
                    Cupo diario
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={fCupo}
                    onChange={(e) => setFCupo(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-500">
                    Vigencia hasta
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={fFin}
                    onChange={(e) => setFFin(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-2 text-sm dark:border-stone-700 dark:bg-stone-950"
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
                    className="h-12 flex-1 rounded-xl border border-stone-300 font-bold"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="h-12 flex-1 rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
                >
                  {editId ? "Guardar cambios" : "Publicar cupón"}
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {cupones.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-stone-500">
                        {c.rubro_nombre} ·{" "}
                        {c.estado === "activo" ? "🟢 Activo" : "⏸️ Pausado"}
                      </span>
                      <h4 className="font-bold">{c.producto}</h4>
                      <p className="text-xs text-stone-500">
                        Quedan {c.cupos_disponibles}/{c.cupo_diario} hoy · Hasta{" "}
                        {formatearVigencia(c.fin)}
                      </p>
                    </div>
                    <span className="rounded-xl bg-stone-900 px-3 py-1 text-sm font-black text-white dark:bg-white dark:text-stone-900">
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
                      className="h-10 flex-1 rounded-xl border border-stone-300 text-xs font-bold dark:border-stone-700"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarEstado(c)}
                      className="h-10 flex-1 rounded-xl border border-stone-300 text-xs font-bold dark:border-stone-700"
                    >
                      {c.estado === "activo" ? "Pausar" : "Reanudar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminarCupon(c.id)}
                      className="h-10 rounded-xl border border-red-200 px-3 text-xs font-bold text-red-600 dark:border-red-900"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: MÉTRICAS */}
        {tab === "metricas" && !sesion.solo_caja && metricas && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <p className="text-xs font-semibold text-stone-500">Generados</p>
                <p className="mt-1 text-3xl font-black">{metricas.totales.generados}</p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <p className="text-xs font-semibold text-stone-500">Canjeados</p>
                <p className="mt-1 text-3xl font-black text-emerald-600">
                  {metricas.totales.canjeados}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <p className="text-xs font-semibold text-stone-500">Conversión</p>
                <p className="mt-1 text-2xl font-black">
                  {metricas.totales.porcentaje_conversion}%
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <p className="text-xs font-semibold text-stone-500">
                  Ventas / Nuevos
                </p>
                <p className="mt-1 text-lg font-black">
                  ${metricas.totales.ventas_acumuladas.toLocaleString("es-AR")}
                </p>
                <p className="text-xs text-stone-500">
                  {metricas.totales.clientes_nuevos} clientes nuevos
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-extrabold">Por promoción</h3>
              {metricas.por_promocion.map((m) => (
                <div
                  key={m.cupon_id}
                  className="rounded-2xl border border-stone-200 bg-white p-4 text-sm dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex justify-between font-bold">
                    <span>{m.producto}</span>
                    <span className="text-xs uppercase text-stone-500">
                      {m.estado_cupon}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-stone-600 dark:text-stone-400">
                    <span>Gen: {m.generados}</span>
                    <span>Canj: {m.canjeados}</span>
                    <span>Conv: {m.porcentaje_conversion}%</span>
                    <span>Ventas: ${Number(m.ventas_acumuladas).toLocaleString("es-AR")}</span>
                    <span>Nuevos: {m.clientes_nuevos}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: PERFIL DEL LOCAL */}
        {tab === "perfil" && !sesion.solo_caja && (
          <form
            onSubmit={guardarPerfil}
            className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div>
              <label className="text-xs font-bold text-stone-500">
                Nombre del local *
              </label>
              <input
                type="text"
                required
                value={pNombre}
                onChange={(e) => setPNombre(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-500">
                Dirección exacta *
              </label>
              <input
                type="text"
                required
                value={pDireccion}
                onChange={(e) => setPDireccion(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-500">Rubro</label>
              <select
                value={pRubro}
                onChange={(e) => setPRubro(Number(e.target.value))}
                className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
              >
                {rubros.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-500">
                Ubicación en el mapa (sin coordenadas manuales)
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
              <label className="text-xs font-bold text-stone-500">
                Cambiar PIN de caja (opcional, mín. 4 dígitos)
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pPin}
                onChange={(e) => setPPin(e.target.value)}
                placeholder="Dejar vacío para mantener el actual"
                className="mt-1 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            {msgPerfil && (
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {msgPerfil}
              </p>
            )}

            <button
              type="submit"
              className="h-12 w-full rounded-xl bg-stone-900 font-bold text-white dark:bg-white dark:text-stone-900"
            >
              Guardar perfil
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
