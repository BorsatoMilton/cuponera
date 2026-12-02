"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Crosshair,
  Flame,
  Heart,
  List,
  Map as MapIcon,
  MapPin,
  Moon,
  Navigation,
  QrCode,
  Search,
  Share2,
  SlidersHorizontal,
  Store,
  Sun,
  Ticket,
  X,
} from "lucide-react";
import {
  CuponPublico,
  MiCupon,
  ROSARIO_CENTRO,
  Rubro,
  formatearDistancia,
  formatearVigencia,
  iniciales,
  minutosCaminando,
  partesBeneficio,
  vencePronto,
} from "@/lib/formato";
import IconoRubro from "./IconoRubro";

const MapaRosario = dynamic(() => import("./MapaRosario"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-cl-surface-2 text-sm font-medium text-cl-muted">
      Cargando mapa de Rosario...
    </div>
  ),
});

export type Seccion = "explorar" | "favoritos";
type Orden = "cerca" | "ultimos" | "vence";

const CLAVE_FAVORITOS = "cl-favoritos";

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
  seccion: Seccion;
  onCambiarSeccion: (s: Seccion) => void;
  abrirMisCuponesTrigger: number;
  cantidadActivos: number;
  onActualizarCantidadActivos: (n: number) => void;
  oscuro: boolean;
  onAlternarTema: () => void;
  onIrAComercio: () => void;
}

function estadoStock(c: CuponPublico) {
  const pct =
    c.cupo_diario > 0
      ? Math.round((c.cupos_disponibles / c.cupo_diario) * 100)
      : 0;
  const agotado = c.cupos_disponibles <= 0;
  const pocos =
    !agotado &&
    (c.cupos_disponibles <= 3 || c.cupos_disponibles / c.cupo_diario < 0.35);
  const texto = agotado
    ? "Agotado por hoy"
    : pocos
    ? `¡Últimos ${c.cupos_disponibles}!`
    : `Quedan ${c.cupos_disponibles} de ${c.cupo_diario}`;
  return { pct, agotado, pocos, texto };
}

export default function VistaUsuario({
  refresco,
  seccion,
  onCambiarSeccion,
  abrirMisCuponesTrigger,
  cantidadActivos,
  onActualizarCantidadActivos,
  oscuro,
  onAlternarTema,
  onIrAComercio,
}: Props) {
  const [modo, setModo] = useState<"mapa" | "lista">("mapa");
  const [rubros, setRubros] = useState<Rubro[]>([]);
  const [rubroSel, setRubroSel] = useState<number | null>(null);
  const [distanciaKm, setDistanciaKm] = useState<number | null>(null);
  const [orden, setOrden] = useState<Orden>("cerca");
  const [busqueda, setBusqueda] = useState("");
  const [filtrosMovil, setFiltrosMovil] = useState(false);
  const [ubicacion, setUbicacion] = useState(ROSARIO_CENTRO);
  const [cupones, setCupones] = useState<CuponPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [seleccionado, setSeleccionado] = useState<CuponPublico | null>(null);
  const [favoritos, setFavoritos] = useState<number[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);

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

  const abrirMisCupones = useCallback(() => {
    cargarMisCupones();
    setModalMisCupones(true);
  }, [cargarMisCupones]);

  useEffect(() => {
    if (abrirMisCuponesTrigger > 0) abrirMisCupones();
  }, [abrirMisCuponesTrigger, abrirMisCupones]);

  // Favoritos guardados en este navegador
  useEffect(() => {
    try {
      const guardados = JSON.parse(localStorage.getItem(CLAVE_FAVORITOS) || "[]");
      if (Array.isArray(guardados)) setFavoritos(guardados.map(Number));
    } catch {
      setFavoritos([]);
    }
  }, []);

  function alternarFavorito(id: number) {
    setFavoritos((prev) => {
      const nuevos = prev.includes(id)
        ? prev.filter((f) => f !== id)
        : [...prev, id];
      try {
        localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(nuevos));
      } catch {
        /* sin almacenamiento disponible: queda solo en memoria */
      }
      return nuevos;
    });
  }

  function mostrarAviso(texto: string) {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2000);
  }

  async function compartir(c: CuponPublico) {
    const { grande, etiqueta } = partesBeneficio(c.tipo_beneficio, c.valor, true);
    const texto = `${grande} ${etiqueta} en ${c.comercio_nombre}: ${c.producto} (${c.comercio_direccion}). Cupón gratis en compreLocal.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "compreLocal", text: texto, url: location.href });
        return;
      }
      await navigator.clipboard?.writeText(`${texto} ${location.href}`);
      mostrarAviso("Copiamos el cupón para que lo compartas");
    } catch {
      /* el usuario canceló */
    }
  }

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

  // El rubro se filtra en el navegador para poder mostrar el contador de cada categoría
  const cargarCupones = useCallback(async () => {
    setCargando(true);
    try {
      const qs = new URLSearchParams({
        lat: String(ubicacion.lat),
        lng: String(ubicacion.lng),
      });
      if (distanciaKm) qs.set("distancia_km", String(distanciaKm));

      const res = await fetch(`/api/cupones?${qs.toString()}`);
      const data = await res.json();
      setCupones(data.cupones || []);
    } finally {
      setCargando(false);
    }
  }, [ubicacion, distanciaKm]);

  useEffect(() => {
    cargarCupones();
  }, [cargarCupones, refresco]);

  // Base: búsqueda + sección (todos o favoritos). Sobre esto se cuentan los rubros.
  const cuponesBase = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return cupones.filter((c) => {
      if (seccion === "favoritos" && !favoritos.includes(c.id)) return false;
      if (!q) return true;
      return (
        c.comercio_nombre.toLowerCase().includes(q) ||
        c.producto.toLowerCase().includes(q) ||
        c.comercio_direccion.toLowerCase().includes(q) ||
        c.rubro_nombre.toLowerCase().includes(q)
      );
    });
  }, [cupones, busqueda, seccion, favoritos]);

  const conteoRubros = useMemo(() => {
    const m = new Map<number, number>();
    cuponesBase.forEach((c) => m.set(c.rubro_id, (m.get(c.rubro_id) || 0) + 1));
    return m;
  }, [cuponesBase]);

  const cuponesFiltrados = useMemo(() => {
    const lista = rubroSel
      ? cuponesBase.filter((c) => c.rubro_id === rubroSel)
      : [...cuponesBase];
    if (orden === "ultimos") {
      lista.sort((a, b) => a.cupos_disponibles - b.cupos_disponibles);
    } else if (orden === "vence") {
      lista.sort((a, b) => new Date(a.fin).getTime() - new Date(b.fin).getTime());
    } else {
      lista.sort((a, b) => a.distancia_metros - b.distancia_metros);
    }
    return lista;
  }, [cuponesBase, rubroSel, orden]);

  // Si el cupón seleccionado se actualiza (p. ej. bajan los cupos), refrescamos la ficha
  useEffect(() => {
    setSeleccionado((sel) =>
      sel ? cupones.find((c) => c.id === sel.id) ?? sel : sel
    );
  }, [cupones]);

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
    setModo("mapa");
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

  const enFavoritos = seccion === "favoritos";
  const total = cuponesFiltrados.length;

  /* ---------- Piezas reutilizadas entre escritorio y móvil ---------- */

  const marcaMovil = (
    <div className="flex items-center justify-between lg:hidden">
      <div className="flex items-center gap-3">
        <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl bg-marca-500 text-cl-on-brand">
          <Ticket className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <span className="flex flex-col gap-[3px]">
          <span className="text-xl font-extrabold leading-none tracking-[-0.6px] text-cl-fg">
            compre<span className="text-marca-500">local</span>
          </span>
          <span className="text-xs font-semibold tracking-[.4px] text-cl-muted">
            Rosario · Sin comisiones
          </span>
        </span>
      </div>
      <button
        type="button"
        onClick={onAlternarTema}
        aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-cl-border bg-cl-overlay text-cl-fg"
      >
        {oscuro ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );

  const buscador = (flotante: boolean, conFiltros: boolean) => (
    <div
      className={`flex h-[52px] items-center gap-2.5 rounded-[14px] border border-cl-border px-4 ${
        flotante ? "bg-cl-overlay shadow-[0_10px_28px_rgba(0,0,0,.25)]" : "bg-cl-surface"
      }`}
    >
      <Search className="h-5 w-5 flex-none text-cl-muted" />
      <input
        id={flotante ? undefined : "cl-q"}
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        aria-label={flotante ? "Buscar comercio, producto o rubro" : undefined}
        placeholder="Comercio, producto o rubro"
        className="min-w-0 flex-1 border-none bg-transparent text-base text-cl-fg outline-none placeholder:text-cl-muted"
      />
      {busqueda && (
        <button
          type="button"
          onClick={() => setBusqueda("")}
          aria-label="Limpiar búsqueda"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-cl-muted hover:text-cl-fg"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      {conFiltros && (
        <button
          type="button"
          onClick={() => setFiltrosMovil((v) => !v)}
          aria-label="Filtros"
          aria-expanded={filtrosMovil}
          className={`-mr-2 flex h-10 w-10 flex-none items-center justify-center rounded-[10px] ${
            filtrosMovil ? "bg-marca-500 text-cl-on-brand" : "bg-cl-surface-2 text-cl-fg"
          }`}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" />
        </button>
      )}
    </div>
  );

  const chipsRubros = (enMapa: boolean) => {
    const chip = (
      activo: boolean,
      onClick: () => void,
      contenido: React.ReactNode,
      cantidad: number,
      key: string | number
    ) => (
      <button
        key={key}
        type="button"
        aria-pressed={activo}
        onClick={onClick}
        className={`flex h-11 flex-none items-center gap-2 rounded-full border px-4 text-sm transition ${
          activo
            ? "border-marca-500 bg-marca-500 font-bold text-cl-on-brand"
            : `border-cl-border font-semibold text-cl-fg hover:border-marca-500 ${
                enMapa ? "bg-cl-overlay" : "bg-cl-surface"
              }`
        }`}
      >
        {contenido}
        <span
          className={
            activo
              ? "rounded-full bg-black/15 px-2 py-0.5 text-xs font-extrabold"
              : "text-xs font-semibold text-cl-muted"
          }
        >
          {cantidad}
        </span>
      </button>
    );

    return (
      <div
        role="group"
        aria-label="Categorías"
        className={`scrollbar-oculta flex gap-2 overflow-x-auto ${
          enMapa ? "-mx-4 px-4" : "-mr-1"
        }`}
      >
        {chip(rubroSel === null, () => setRubroSel(null), "Todos", cuponesBase.length, "todos")}
        {rubros.map((r) =>
          chip(
            rubroSel === r.id,
            () => setRubroSel(rubroSel === r.id ? null : r.id),
            <>
              <IconoRubro
                icono={r.icono}
                className={rubroSel === r.id ? "" : "text-cl-muted"}
              />
              {r.nombre}
            </>,
            conteoRubros.get(r.id) || 0,
            r.id
          )
        )}
      </div>
    );
  };

  const claseSelect =
    "h-11 w-full cursor-pointer appearance-none rounded-xl border border-cl-border bg-transparent pl-9 pr-9 text-sm font-semibold text-cl-fg focus:border-marca-500 focus:outline-none [&>option]:bg-cl-surface";

  const selectores = (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Crosshair className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cl-muted" />
        <select
          aria-label="Distancia"
          value={distanciaKm ?? ""}
          onChange={(e) => setDistanciaKm(e.target.value ? Number(e.target.value) : null)}
          className={claseSelect}
        >
          <option value="">Toda la ciudad</option>
          <option value="1">Hasta 1 km</option>
          <option value="3">Hasta 3 km</option>
          <option value="6">Hasta 6 km</option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cl-muted" />
      </div>
      <div className="relative flex-1">
        <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cl-muted" />
        <select
          aria-label="Ordenar"
          value={orden}
          onChange={(e) => setOrden(e.target.value as Orden)}
          className={claseSelect}
        >
          <option value="cerca">Más cerca</option>
          <option value="ultimos">Últimos cupos</option>
          <option value="vence">Vence antes</option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cl-muted" />
      </div>
    </div>
  );

  const tarjetaLista = (c: CuponPublico) => {
    const activo = seleccionado?.id === c.id && modo === "mapa";
    const { grande, etiqueta } = partesBeneficio(c.tipo_beneficio, c.valor);
    const stock = estadoStock(c);
    const pronto = vencePronto(c.fin);
    return (
      <button
        key={c.id}
        type="button"
        onClick={() => handleSeleccionar(c)}
        aria-pressed={activo}
        className={`relative flex w-full items-stretch overflow-hidden rounded-[18px] border bg-cl-surface p-0 text-left text-cl-fg transition hover:border-marca-500/70 active:scale-[.99] ${
          activo ? "border-marca-500 ring-1 ring-marca-500" : "border-cl-border"
        }`}
      >
        <span className="flex w-[84px] flex-none flex-col items-center justify-center gap-0.5 border-r-2 border-dashed border-cl-border bg-cl-surface-2 px-1">
          <span
            className={`font-extrabold tracking-[-1px] text-marca-500 ${
              grande.length > 4 ? "text-lg" : "text-2xl"
            }`}
          >
            {grande}
          </span>
          <span className="text-xs font-bold text-cl-muted">{etiqueta}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 px-4 py-3.5">
          <span className="flex items-center justify-between gap-2 text-xs text-cl-muted">
            <span className="flex min-w-0 items-center gap-1.5 font-bold text-cl-acento">
              <IconoRubro icono={c.rubro_icono} tam={14} />
              <span className="truncate">{c.rubro_nombre}</span>
            </span>
            <span className="flex flex-none items-center gap-1.5">
              {favoritos.includes(c.id) && (
                <Heart className="h-3.5 w-3.5 fill-marca-500 text-marca-500" aria-label="En favoritos" />
              )}
              {formatearDistancia(c.distancia_metros)}
            </span>
          </span>
          <span className="line-clamp-2 text-base font-bold leading-[1.3]">{c.producto}</span>
          <span className="truncate text-[13px] text-cl-muted">
            <strong className="font-semibold text-cl-fg">{c.comercio_nombre}</strong> ·{" "}
            {c.comercio_direccion}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
            {stock.agotado ? (
              <span className="text-cl-muted">{stock.texto}</span>
            ) : stock.pocos ? (
              <span className="flex items-center gap-1 text-cl-alerta">
                <Flame className="h-[13px] w-[13px]" />
                {stock.texto}
              </span>
            ) : (
              <span className="text-cl-ok">{stock.texto}</span>
            )}
            {pronto && (
              <span className="flex items-center gap-1 text-cl-muted">
                <Clock className="h-[13px] w-[13px]" />
                Vence pronto
              </span>
            )}
          </span>
        </span>
      </button>
    );
  };

  const listaCupones = (
    <div
      className={`grid gap-2.5 ${
        modo === "lista" ? "sm:grid-cols-2 2xl:grid-cols-3" : ""
      }`}
    >
      {cargando && cupones.length === 0 ? (
        Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[118px] animate-pulse rounded-[18px] border border-cl-border bg-cl-surface"
          />
        ))
      ) : total === 0 ? (
        <div className="rounded-[18px] border border-cl-border bg-cl-surface p-6 text-center sm:col-span-full">
          <p className="text-base font-bold">
            {enFavoritos && favoritos.length === 0
              ? "Todavía no guardaste favoritos"
              : "No encontramos cupones con estos filtros"}
          </p>
          <p className="mt-1 text-sm text-cl-muted">
            {enFavoritos && favoritos.length === 0
              ? "Tocá el corazón en un cupón para tenerlo a mano acá."
              : "Probá ampliar la distancia o elegir otra categoría."}
          </p>
        </div>
      ) : (
        cuponesFiltrados.map(tarjetaLista)
      )}
    </div>
  );

  const toggleModo = (
    <div className="flex rounded-[14px] border border-cl-border bg-cl-overlay p-1">
      <button
        type="button"
        aria-pressed={modo === "mapa"}
        onClick={() => setModo("mapa")}
        className={`flex h-10 items-center gap-2 rounded-[10px] px-3.5 text-sm transition ${
          modo === "mapa" ? "bg-cl-fg font-bold text-cl-bg" : "font-semibold text-cl-fg"
        }`}
      >
        <MapIcon className="h-4 w-4" />
        Mapa
      </button>
      <button
        type="button"
        aria-pressed={modo === "lista"}
        onClick={() => setModo("lista")}
        className={`flex h-10 items-center gap-2 rounded-[10px] px-3.5 text-sm transition ${
          modo === "lista" ? "bg-cl-fg font-bold text-cl-bg" : "font-semibold text-cl-fg"
        }`}
      >
        <List className="h-4 w-4" />
        Lista
      </button>
    </div>
  );

  /* ---------- Ficha del cupón seleccionado (ticket) ---------- */

  const ticket = (c: CuponPublico) => {
    const { grande, etiqueta } = partesBeneficio(c.tipo_beneficio, c.valor, true);
    const stock = estadoStock(c);
    const fav = favoritos.includes(c.id);
    const pronto = vencePronto(c.fin);
    return (
      <article
        aria-label="Cupón seleccionado"
        className="anim-sheet flex flex-col overflow-hidden rounded-3xl bg-cl-paper text-cl-ink shadow-[0_28px_64px_rgba(0,0,0,.45)]"
      >
        <div className="relative flex items-center justify-between gap-3 bg-marca-500 p-[18px] pr-14 text-cl-on-brand lg:p-[22px] lg:pr-16">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[1px]">
              <Flame className="h-3.5 w-3.5" strokeWidth={2.2} />
              Cupón gratis
            </span>
            <span
              className={`font-extrabold leading-[.95] tracking-[-2px] ${
                grande.length > 5 ? "text-[34px] lg:text-[40px]" : "text-[40px] lg:text-[52px]"
              }`}
            >
              {grande}
              <span className="ml-1 text-lg tracking-normal lg:text-[22px]">{etiqueta}</span>
            </span>
          </div>
          <div className="flex flex-none flex-col items-end gap-0.5 text-right">
            <span className="text-xs font-bold">Estás a</span>
            <span className="text-[22px] font-extrabold tracking-[-0.5px] lg:text-[26px]">
              {formatearDistancia(c.distancia_metros)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSeleccionado(null)}
            aria-label="Cerrar cupón"
            className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-cl-on-brand transition hover:bg-black/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div aria-hidden="true" className="cl-troquel flex h-6 items-center">
          <div className="mx-[22px] flex-1 border-t-2 border-dashed border-cl-line" />
        </div>

        <div className="flex flex-col gap-4 bg-cl-paper px-[18px] pb-[18px] lg:px-[22px] lg:pb-[22px]">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] text-base font-extrabold text-white"
              style={{ backgroundColor: c.rubro_color }}
            >
              {iniciales(c.comercio_nombre)}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <h3 className="truncate text-lg font-extrabold leading-tight tracking-[-0.3px]">
                {c.comercio_nombre}
              </h3>
              <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-cl-ink-2">
                <MapPin className="h-3.5 w-3.5 flex-none text-marca-600" />
                <span className="truncate">
                  {c.comercio_direccion} · {c.rubro_nombre}
                </span>
              </span>
            </div>
          </div>

          <p className="text-base font-bold leading-[1.35]">{c.producto}</p>

          <div className="hidden grid-cols-2 gap-2 sm:grid">
            <div className="flex items-center gap-2 rounded-xl bg-[#F4F5F8] px-3 py-2.5 text-[13px] text-cl-ink-2">
              <Navigation className="h-4 w-4 flex-none" />
              <span>
                <strong className="text-cl-ink">{formatearDistancia(c.distancia_metros)}</strong> ·{" "}
                {minutosCaminando(c.distancia_metros)}
              </span>
            </div>
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] ${
                pronto ? "bg-amber-50 text-amber-800" : "bg-[#F4F5F8] text-cl-ink-2"
              }`}
            >
              <Clock className="h-4 w-4 flex-none" />
              <span>Hasta {formatearVigencia(c.fin)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-[13px] font-bold">
              <span className={stock.pocos ? "text-amber-700" : ""}>{stock.texto}</span>
              <span className="font-semibold text-cl-ink-2">{stock.pct}% disponible</span>
            </div>
            <div
              role="progressbar"
              aria-label="Cupones disponibles"
              aria-valuenow={stock.pct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-[#ECEEF2]"
            >
              <div
                className="h-full rounded-full bg-marca-500"
                style={{ width: `${stock.pct}%` }}
              />
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
              {errorMsg}
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={stock.agotado}
              onClick={() => solicitarEmitir(c)}
              className="flex min-h-14 flex-1 items-center justify-center gap-2.5 rounded-2xl bg-cl-ink text-base font-extrabold text-white transition hover:bg-black disabled:opacity-45"
            >
              <QrCode className="h-5 w-5" />
              {stock.agotado ? "Agotado por hoy" : "Obtener cupón"}
            </button>
            <button
              type="button"
              onClick={() => alternarFavorito(c.id)}
              aria-pressed={fav}
              aria-label={fav ? "Quitar de favoritos" : "Guardar en favoritos"}
              className={`flex h-14 w-14 flex-none items-center justify-center rounded-2xl border transition ${
                fav
                  ? "border-marca-500 bg-marca-50 text-marca-600"
                  : "border-cl-line bg-cl-paper text-cl-ink hover:border-cl-ink-2"
              }`}
            >
              <Heart className={`h-5 w-5 ${fav ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => compartir(c)}
              aria-label="Compartir"
              className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl border border-cl-line bg-cl-paper text-cl-ink transition hover:border-cl-ink-2"
            >
              <Share2 className="h-5 w-5" />
            </button>
          </div>

          <p className="hidden items-center gap-1.5 text-xs leading-normal text-cl-ink-2 sm:flex">
            <Check className="h-3.5 w-3.5 flex-none text-emerald-700" />
            Sin costo ni comisión. Mostrás el QR en caja y listo.
          </p>
        </div>
      </article>
    );
  };

  /* ---------- Barra inferior (móvil) ---------- */

  const claseItemNav = (activo: boolean) =>
    `relative flex min-h-12 flex-col items-center justify-center gap-0.5 text-xs ${
      activo ? "font-bold text-marca-500" : "font-semibold text-cl-muted"
    }`;

  const navMovil = (
    <nav
      aria-label="Principal"
      className="grid flex-none grid-cols-4 border-t border-cl-border bg-cl-bg px-2 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 lg:hidden"
    >
      <button
        type="button"
        onClick={() => onCambiarSeccion("explorar")}
        aria-current={!enFavoritos ? "page" : undefined}
        className={claseItemNav(!enFavoritos)}
      >
        <MapIcon className="h-[22px] w-[22px]" />
        Explorar
      </button>
      <button type="button" onClick={abrirMisCupones} className={claseItemNav(false)}>
        <Ticket className="h-[22px] w-[22px]" />
        Mis cupones
        {cantidadActivos > 0 && (
          <span className="absolute left-[calc(50%+6px)] top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-marca-500 px-1 text-xs font-extrabold text-cl-on-brand">
            {cantidadActivos}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onCambiarSeccion("favoritos")}
        aria-current={enFavoritos ? "page" : undefined}
        className={claseItemNav(enFavoritos)}
      >
        <Heart className="h-[22px] w-[22px]" />
        Favoritos
      </button>
      <button type="button" onClick={onIrAComercio} className={claseItemNav(false)}>
        <Store className="h-[22px] w-[22px]" />
        Comercio
      </button>
    </nav>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-5 lg:px-6 lg:pb-6 lg:pt-5">
        {/* Columna de cupones (en móvil es la vista "Lista") */}
        <aside
          aria-label="Cupones cercanos"
          className={`${modo === "lista" ? "flex" : "hidden lg:flex"} min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-24 [&>*]:flex-none pt-3.5 lg:px-0 lg:pb-2 lg:pt-0 ${
            modo === "mapa" ? "lg:max-w-[420px] lg:flex-[1_1_380px]" : ""
          }`}
        >
          {marcaMovil}

          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.8px] lg:text-[28px]">
                {enFavoritos ? "Tus favoritos" : "Ofertas a pasos tuyo"}
              </h1>
              <p className="flex items-center gap-2 text-sm text-cl-muted">
                <span className="cl-live h-2 w-2 flex-none rounded-full bg-emerald-400" />
                {total} {total === 1 ? "cupón activo" : "cupones activos"}{" "}
                {enFavoritos ? "guardados" : "en Rosario"}
              </p>
            </div>
            {modo === "lista" && <div className="hidden flex-none lg:block">{toggleModo}</div>}
          </div>

          <label htmlFor="cl-q" className="-mb-2 hidden text-[13px] font-bold text-cl-muted lg:block">
            Buscar
          </label>
          <div className={modo === "lista" ? "lg:max-w-xl" : ""}>{buscador(false, false)}</div>
          {chipsRubros(false)}
          <div className={modo === "lista" ? "lg:max-w-xl" : ""}>{selectores}</div>
          {listaCupones}
        </aside>

        {/* Mapa */}
        <section
          aria-label="Mapa de cupones"
          className={`${
            modo === "mapa" ? "block" : "hidden"
          } relative min-h-0 min-w-0 flex-[999_1_560px] overflow-hidden lg:rounded-[28px] lg:border lg:border-cl-border`}
        >
          <MapaRosario
            cupones={cuponesFiltrados}
            ubicacionUsuario={ubicacion}
            onCambiarUbicacionUsuario={setUbicacion}
            seleccionado={seleccionado}
            onSeleccionar={handleSeleccionar}
          />

          {/* Móvil: encabezado, búsqueda y categorías flotando sobre el mapa */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-3 px-4 pt-3.5 lg:hidden [&>*]:pointer-events-auto">
            {marcaMovil}
            {buscador(true, true)}
            {filtrosMovil && (
              <div className="rounded-[14px] border border-cl-border bg-cl-overlay p-2 shadow-lg">
                {selectores}
              </div>
            )}
            {chipsRubros(true)}
          </div>

          {/* Escritorio: alternar mapa / lista */}
          <div className="absolute left-4 top-4 z-20 hidden lg:flex">{toggleModo}</div>

          {/* Ficha del cupón */}
          {seleccionado && !emitido && (
            <div className="absolute inset-x-3 bottom-3 z-30 lg:inset-x-auto lg:bottom-auto lg:right-5 lg:top-5 lg:w-[380px] lg:max-w-[calc(100%-40px)]">
              {ticket(seleccionado)}
            </div>
          )}

          {/* Móvil: acceso a la lista cuando no hay ficha abierta */}
          {!seleccionado && (
            <button
              type="button"
              onClick={() => setModo("lista")}
              className="absolute bottom-4 left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-cl-fg px-5 text-sm font-bold text-cl-bg shadow-[0_10px_28px_rgba(0,0,0,.35)] lg:hidden"
            >
              <List className="h-4 w-4" />
              Ver lista ({total})
            </button>
          )}
        </section>

        {/* Móvil en modo lista: volver al mapa */}
        {modo === "lista" && (
          <button
            type="button"
            onClick={() => setModo("mapa")}
            className="absolute bottom-4 left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-cl-fg px-5 text-sm font-bold text-cl-bg shadow-[0_10px_28px_rgba(0,0,0,.35)] lg:hidden"
          >
            <MapIcon className="h-4 w-4" />
            Ver mapa
          </button>
        )}

        {aviso && (
          <div
            role="status"
            className="anim-sheet absolute left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-cl-fg px-4 py-2 text-sm font-bold text-cl-bg shadow-lg"
          >
            {aviso}
          </div>
        )}
      </div>

      {navMovil}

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
