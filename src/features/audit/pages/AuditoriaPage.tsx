import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { Button } from "../../../components/ui/Button"
import { DatePicker } from "../../../components/ui/DatePicker"
import { Alert, Card } from "../../../components/ui/Form"
import { SearchInput } from "../../../components/ui/Input"
import { mensajeDeError } from "../../../lib/api"
import { useC } from "../../../theme"
import { useSede } from "../../auth/AuthContext"
import { listarUsuarios } from "../../users/services/usersApi"
import { exportarMovimientos, listarMovimientos } from "../services/auditApi"
import {
  avisoFuentes,
  fechaLegible,
  nombreActor,
  nombreArchivo,
  rangoInvertido,
  rangoPorDefecto,
  TIPO_LABEL,
  tiposVisibles,
} from "../services/auditoria"
import type { FiltrosAuditoria, MovimientoDTO, TipoMovimiento } from "../types"

interface Persona {
  id: number
  nombre: string
}

/** Auditoría: movimientos del sistema (USR-08, SPEC-14 §6.4). La sede es la elegida en la barra. */
export function AuditoriaPage({ onAbrirUsuario }: { onAbrirUsuario: (id: number) => void }) {
  const C = useC()
  const { sedeVista } = useSede()
  const [rango, setRango] = useState(rangoPorDefecto)
  const [elegidos, setElegidos] = useState<TipoMovimiento[]>([])
  const [persona, setPersona] = useState<Persona | null>(null)
  const [items, setItems] = useState<MovimientoDTO[]>([])
  const [siguiente, setSiguiente] = useState<string | null>(null)
  const [pendientes, setPendientes] = useState<string[]>([])
  const [cargando, setCargando] = useState(true)
  const [exportando, setExportando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const visibles = useMemo(() => tiposVisibles(sedeVista), [sedeVista])
  const filtros = useMemo<FiltrosAuditoria>(
    () => ({
      ...rango,
      sede: sedeVista,
      // Un tipo elegido que la sede nueva no puede mostrar deja de filtrar.
      tipos: elegidos.filter((t) => visibles.includes(t)),
      personaId: persona?.id ?? null,
    }),
    [rango, sedeVista, elegidos, visibles, persona],
  )
  // "Cargar más" de un filtro anterior no se agrega a la lista del nuevo.
  const vigentes = useRef(filtros)
  vigentes.current = filtros
  const invertido = rangoInvertido(rango)

  useEffect(() => {
    setItems([])
    setSiguiente(null)
    setError(null)
    if (invertido) {
      setCargando(false)
      return
    }
    const ac = new AbortController()
    setCargando(true)
    listarMovimientos(filtros, null, ac.signal)
      .then((p) => {
        setItems(p.items)
        setSiguiente(p.siguiente)
        setPendientes(p.fuentes_pendientes)
      })
      .catch((e) => !ac.signal.aborted && setError(mensajeDeError(e)))
      .finally(() => !ac.signal.aborted && setCargando(false))
    return () => ac.abort()
  }, [filtros, invertido])

  const cargarMas = async () => {
    setCargando(true)
    try {
      const p = await listarMovimientos(filtros, siguiente)
      if (vigentes.current !== filtros) return
      setItems((actuales) => [...actuales, ...p.items])
      setSiguiente(p.siguiente)
    } catch (e) {
      if (vigentes.current === filtros) setError(mensajeDeError(e))
    } finally {
      if (vigentes.current === filtros) setCargando(false)
    }
  }

  const exportar = async () => {
    setExportando(true)
    setError(null)
    try {
      const url = URL.createObjectURL(await exportarMovimientos(filtros))
      const enlace = document.createElement("a")
      enlace.href = url
      enlace.download = nombreArchivo(filtros)
      enlace.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setExportando(false)
    }
  }

  const alternar = (t: TipoMovimiento) =>
    setElegidos((actuales) => (actuales.includes(t) ? actuales.filter((x) => x !== t) : [...actuales, t]))

  const texto: CSSProperties = { fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.textMuted }
  const chip = (activo: boolean): CSSProperties => ({
    padding: "6px 13px",
    borderRadius: 100,
    border: `1.5px solid ${activo ? C.crimson : C.border}`,
    background: activo ? C.crimson : C.card,
    color: activo ? "white" : C.textMuted,
    fontFamily: "'Outfit',sans-serif",
    fontSize: 12.5,
    cursor: "pointer",
  })
  const celda: CSSProperties = { padding: "9px 10px", textAlign: "left", verticalAlign: "top" }
  const aviso = avisoFuentes(pendientes)

  return (
    <div
      style={{
        padding: "24px 28px",
        flex: 1,
        overflowY: "auto",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)", // la tabla se desplaza sola, no la página
        gap: 16,
        alignContent: "start",
      }}
    >
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ width: 160 }}>
          <DatePicker
            ariaLabel="Desde"
            value={rango.desde}
            max={rangoPorDefecto().hasta}
            onChange={(desde) => setRango((r) => ({ ...r, desde }))}
          />
        </div>
        <span style={texto}>a</span>
        <div style={{ width: 160 }}>
          <DatePicker
            ariaLabel="Hasta"
            value={rango.hasta}
            max={rangoPorDefecto().hasta}
            onChange={(hasta) => setRango((r) => ({ ...r, hasta }))}
          />
        </div>
        <BuscadorPersona elegida={persona} onElegir={setPersona} />
        <span style={{ marginLeft: "auto" }}>
          <Button
            variant="ghost"
            onClick={exportar}
            disabled={exportando || invertido || items.length === 0}
            title="Con estos filtros, hasta 10 000 filas"
          >
            {exportando ? "Exportando…" : "Exportar CSV"}
          </Button>
        </span>
      </div>

      <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
        <button type="button" aria-pressed={filtros.tipos.length === 0} onClick={() => setElegidos([])} style={chip(filtros.tipos.length === 0)}>
          Todos
        </button>
        {visibles.map((t) => (
          <button key={t} type="button" aria-pressed={elegidos.includes(t)} onClick={() => alternar(t)} style={chip(elegidos.includes(t))}>
            {TIPO_LABEL[t]}
          </button>
        ))}
      </div>

      {invertido && <Alert>La fecha “desde” tiene que ser anterior o igual a “hasta”.</Alert>}
      {error && <Alert>{error}</Alert>}
      {aviso && <Alert tipo="info">{aviso}</Alert>}

      {!invertido && !(error && items.length === 0) && (
        <Card>
          {items.length === 0 ? (
            <span style={texto}>{cargando ? "Cargando movimientos…" : "No hay movimientos para estos filtros."}</span>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text }}>
                <thead>
                  <tr style={{ color: C.textMuted, fontSize: 12 }}>
                    {["Fecha", "Tipo", "Sede", "Quién", "Sobre", "Qué pasó"].map((h) => (
                      <th key={h} scope="col" style={{ ...celda, fontWeight: 600 }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((m, i) => {
                    const ref = m.referencia
                    return (
                      // La lista sólo crece por el final y se vacía al cambiar un filtro.
                      <tr key={i} style={{ borderTop: `1px solid ${C.border}` }}>
                        <td style={{ ...celda, whiteSpace: "nowrap" }}>{fechaLegible(m.fecha)}</td>
                        <td style={{ ...celda, whiteSpace: "nowrap" }}>{TIPO_LABEL[m.tipo] ?? m.tipo}</td>
                        <td style={{ ...celda, whiteSpace: "nowrap" }}>{m.sede ?? "—"}</td>
                        <td style={celda}>{nombreActor(m)}</td>
                        <td style={celda}>
                          {ref?.modulo === "users" ? (
                            <button
                              type="button"
                              title="Abrir la ficha"
                              onClick={() => onAbrirUsuario(ref.id)}
                              style={{ border: "none", background: "none", padding: 0, font: "inherit", textAlign: "left", color: C.crimson, cursor: "pointer" }}
                            >
                              {m.afectado}
                            </button>
                          ) : (
                            m.afectado
                          )}
                        </td>
                        <td style={{ ...celda, minWidth: 260, overflowWrap: "break-word" }}>{m.resumen}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {siguiente && (
            <div>
              <Button variant="ghost" onClick={cargarMas} disabled={cargando}>
                {cargando ? "Cargando…" : "Cargar más"}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}

/** Busca en el directorio de la sede vista: quien hizo el movimiento o a quien afectó. */
function BuscadorPersona({ elegida, onElegir }: { elegida: Persona | null; onElegir: (p: Persona | null) => void }) {
  const C = useC()
  const { sedeVista } = useSede()
  const [q, setQ] = useState("")
  const [opciones, setOpciones] = useState<Persona[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busqueda = q.trim()

  useEffect(() => {
    setOpciones(null)
    setError(null)
    if (busqueda.length < 2) return
    const ac = new AbortController()
    listarUsuarios({ q: busqueda, sede: sedeVista, limit: 8 }, ac.signal)
      .then((p) => setOpciones(p.items.map((u) => ({ id: u.id, nombre: `${u.nombre} ${u.apellido}` }))))
      .catch((e) => !ac.signal.aborted && setError(mensajeDeError(e)))
    return () => ac.abort()
  }, [busqueda, sedeVista])

  if (elegida)
    return (
      <Button variant="ghost" onClick={() => onElegir(null)} title="Quitar el filtro por persona">
        {elegida.nombre} ✕
      </Button>
    )

  const opcion: CSSProperties = {
    display: "block",
    width: "100%",
    padding: "8px 12px",
    border: "none",
    background: "none",
    textAlign: "left",
    fontFamily: "'Inter',sans-serif",
    fontSize: 13,
    color: C.text,
  }
  return (
    <div style={{ position: "relative", flex: "1 1 220px", maxWidth: 320, display: "flex" }}>
      <SearchInput value={q} onChange={setQ} placeholder="Filtrar por persona…" />
      {(opciones || error) && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            zIndex: 60,
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 11,
            boxShadow: "0 12px 32px rgba(0,0,0,0.18)",
            padding: "4px 0",
          }}
        >
          {opciones?.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onElegir(p)
                setQ("")
              }}
              style={{ ...opcion, cursor: "pointer" }}
            >
              {p.nombre}
            </button>
          ))}
          {opciones?.length === 0 && <span style={{ ...opcion, color: C.textMuted }}>Sin resultados.</span>}
          {error && <span style={{ ...opcion, color: C.occupied }}>{error}</span>}
        </div>
      )}
    </div>
  )
}
