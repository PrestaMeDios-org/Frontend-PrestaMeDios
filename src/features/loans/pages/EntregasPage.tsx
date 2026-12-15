import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { useConfirmar } from "../../../components/ui/Dialogo"
import { Alert, useInputStyle } from "../../../components/ui/Form"
import { mensajeDeError } from "../../../lib/api"
import { useC } from "../../../theme"
import { useSede } from "../../auth/AuthContext"
import { listarEquipamiento } from "../../inventory/services/inventoryApi"
import { DevolucionModal } from "../components/DevolucionModal"
import { EntregasTabla } from "../components/EntregasTabla"
import { MotivoModal } from "../components/MotivoModal"
import { etiquetasDelStock } from "../services/bandeja"
import { fichasDelStock, type FichaEquipo } from "../services/bandejaVista"
import {
  filasDeEntregas,
  filtrarFilas,
  LIMITE_ENTREGAS,
  mensajeDeErrorMostrador,
  PESTANA_LABEL,
  type FilaEntrega,
  type PestanaEntregas,
} from "../services/entregasVista"
import { cambiarEstadoDetalle, listarBandeja } from "../services/loansApi"
import type { Orden } from "../types"

type Accion = { tipo: "cancelar" | "devolver"; fila: FilaEntrega }

const PESTANAS: PestanaEntregas[] = ["entregar", "prestamo"]

/**
 * Gestión de Entregas, mostrador (SPEC-05 Fase 3, PRE-13, PRE-17): las órdenes aprobadas en
 * curso de la sede, por línea. En "Para entregar" se entrega o se cancela una línea con
 * motivo; en "En préstamo" se recibe la devolución, con observación y pase a mantenimiento.
 */
export function EntregasPage() {
  const C = useC()
  const confirmar = useConfirmar()
  const { sedeVista } = useSede()
  const [pestana, setPestana] = useState<PestanaEntregas>("entregar")
  const [ordenes, setOrdenes] = useState<Orden[] | null>(null)
  const [stock, setStock] = useState(() => ({ nombres: new Map<number, string>(), unidades: new Map<number, string>() }))
  const [fichas, setFichas] = useState<Map<number, FichaEquipo>>(new Map())
  const [busqueda, setBusqueda] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [accion, setAccion] = useState<Accion | null>(null)
  const [ocupada, setOcupada] = useState<number | null>(null)
  const estiloBusqueda = useInputStyle()

  const cargar = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setOrdenes(
          await listarBandeja(
            { estado: "aprobada", situacion: "en_curso", sede: sedeVista ?? undefined, limit: LIMITE_ENTREGAS },
            signal,
          ),
        )
      } catch (e) {
        if (!signal?.aborted) setError(mensajeDeError(e, "No se pudo cargar la lista del mostrador."))
      }
    },
    [sedeVista],
  )

  useEffect(() => {
    const control = new AbortController()
    setOrdenes(null)
    setError(null)
    void cargar(control.signal)
    return () => control.abort()
  }, [cargar])

  useEffect(() => {
    // Nombres de equipos y códigos de inventario de las unidades (Q1): el estante se busca por código.
    const control = new AbortController()
    listarEquipamiento({ sede: sedeVista ?? undefined }, control.signal)
      .then((equipos) => {
        setStock(etiquetasDelStock(equipos))
        setFichas(fichasDelStock(equipos))
      })
      .catch(() => {})
    return () => control.abort()
  }, [sedeVista])

  // Se recalcula al cargar; "hoy" y "vencido" se toman en ese momento.
  const filas = useMemo(() => filasDeEntregas(ordenes ?? []), [ordenes])
  const nombreEquipo = useCallback((id: number) => fichas.get(id)?.nombre ?? "", [fichas])
  const etiquetaUnidad = useCallback(
    (id: number | null) => (id != null ? (stock.unidades.get(id) ?? "") : ""),
    [stock],
  )
  const visibles = useMemo(
    () => filtrarFilas(filas[pestana], busqueda, nombreEquipo, etiquetaUnidad),
    [filas, pestana, busqueda, nombreEquipo, etiquetaUnidad],
  )

  const describir = (f: FilaEntrega) => {
    const equipo = nombreEquipo(f.linea.equipamientoId) || `Equipo #${f.linea.equipamientoId}`
    const unidad = etiquetaUnidad(f.linea.unidadId) || `unidad #${f.linea.unidadId}`
    return { equipo, unidad }
  }

  /** Tras un error de estado, la lista que se ve ya no es la real: se vuelve a pedir. */
  const recargarSiCambio = (e: unknown) => {
    const code = (e as { code?: string }).code
    if (code === "TRANSICION_INVALIDA" || code === "ORDEN_NO_ENCONTRADA") void cargar()
  }

  const terminar = (mensaje: string) => {
    setAccion(null)
    setError(null)
    setAviso(mensaje)
    void cargar()
  }

  const entregar = async (f: FilaEntrega) => {
    const { equipo, unidad } = describir(f)
    const ok = await confirmar({
      titulo: `Entregar ${equipo}`,
      mensaje: `${unidad} a ${f.solicitante} (orden #${f.orden.id}). La unidad queda prestada hasta que se registre la devolución.`,
      aceptar: "Entregar",
    })
    if (!ok) return
    setOcupada(f.linea.id)
    setAviso(null)
    try {
      await cambiarEstadoDetalle(f.orden.id, f.linea.id, { tipo: "entregar" })
      terminar(`Entregaste ${equipo} (${unidad}) a ${f.solicitante}.`)
    } catch (e) {
      setError(mensajeDeErrorMostrador(e, unidad.charAt(0).toUpperCase() + unidad.slice(1)))
      recargarSiCambio(e)
    } finally {
      setOcupada(null)
    }
  }

  const texto: CSSProperties = { fontFamily: "'Inter',sans-serif", fontSize: 12, color: C.textMuted }

  return (
    <div style={{ padding: "24px 28px", flex: 1, overflowY: "auto", display: "grid", gap: 16, alignContent: "start" }}>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, overflow: "hidden" }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            padding: "6px 14px 0",
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <div role="tablist" style={{ display: "flex", gap: 4 }}>
            {PESTANAS.map((p) => {
              const activa = pestana === p
              const n = filas[p].length
              const alertas = filas[p].filter((f) => f.marca === "vencido" || f.marca === "demorado").length
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => {
                    setPestana(p)
                    setAviso(null)
                    setError(null)
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 14px",
                    border: "none",
                    borderBottom: `2px solid ${activa ? C.crimson : "transparent"}`,
                    background: "transparent",
                    color: activa ? C.crimson : C.textMuted,
                    fontFamily: "'Outfit',sans-serif",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {PESTANA_LABEL[p]}
                  <span
                    style={{
                      background: activa ? C.crimson : C.bg,
                      color: activa ? "white" : C.textMuted,
                      borderRadius: 100,
                      padding: "0 7px",
                      fontSize: 11,
                      lineHeight: "18px",
                    }}
                  >
                    {ordenes === null ? "…" : n}
                  </span>
                  {alertas > 0 && (
                    <span
                      title={p === "entregar" ? "Con el retiro vencido" : "Demorados"}
                      style={{ background: C.occupiedBg, color: C.occupied, borderRadius: 100, padding: "0 7px", fontSize: 11, lineHeight: "18px" }}
                    >
                      {alertas} {p === "entregar" ? "vencidos" : "demorados"}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por solicitante, orden, equipo o unidad"
            aria-label="Buscar en el mostrador"
            style={{ ...estiloBusqueda, width: 300, maxWidth: "100%", marginBottom: 8 }}
          />
        </div>

        {(aviso || error || ordenes === null || visibles.length === 0) && (
          <div style={{ padding: "14px 16px", display: "grid", gap: 8 }}>
            {aviso && <Alert tipo="ok">{aviso}</Alert>}
            {error && <Alert>{error}</Alert>}
            {ordenes === null && !error && <p style={{ ...texto, margin: 0 }}>Cargando…</p>}
            {ordenes !== null && visibles.length === 0 && (
              <p style={{ ...texto, margin: 0 }}>
                {busqueda.trim()
                  ? "Ningún equipo coincide con la búsqueda."
                  : pestana === "entregar"
                    ? "No hay equipos para entregar."
                    : "No hay equipos en préstamo."}
              </p>
            )}
          </div>
        )}

        {visibles.length > 0 && (
          <EntregasTabla
            pestana={pestana}
            filas={visibles}
            fichas={fichas}
            unidades={stock.unidades}
            ocupada={ocupada}
            acciones={{
              onEntregar: (f) => void entregar(f),
              onCancelar: (fila) => setAccion({ tipo: "cancelar", fila }),
              onDevolver: (fila) => setAccion({ tipo: "devolver", fila }),
            }}
          />
        )}
        {ordenes !== null && ordenes.length >= LIMITE_ENTREGAS && (
          <p style={{ ...texto, margin: 0, padding: "10px 16px", borderTop: `1px solid ${C.border}` }}>
            Se muestran las primeras {LIMITE_ENTREGAS} órdenes aprobadas en curso.
          </p>
        )}
      </div>

      {accion?.tipo === "cancelar" && (
        <MotivoModal
          titulo={`Cancelación forzada · orden #${accion.fila.orden.id}`}
          descripcion={`Se cancela ${describir(accion.fila).equipo} (${describir(accion.fila).unidad}) de ${accion.fila.solicitante}, sin tocar el estado de la unidad. Si era el último equipo pendiente, la orden queda cancelada. El solicitante ve el motivo.`}
          accion="Cancelar equipo"
          onClose={() => setAccion(null)}
          onConfirmar={async (motivo) => {
            const { fila } = accion
            try {
              await cambiarEstadoDetalle(fila.orden.id, fila.linea.id, { tipo: "cancelar", motivo })
              terminar(`Cancelaste ${describir(fila).equipo} de la orden #${fila.orden.id}.`)
              return null
            } catch (e) {
              recargarSiCambio(e)
              return mensajeDeErrorMostrador(e)
            }
          }}
        />
      )}
      {accion?.tipo === "devolver" && (
        <DevolucionModal
          titulo={`Recibir devolución · orden #${accion.fila.orden.id}`}
          detalle={`${describir(accion.fila).equipo} (${describir(accion.fila).unidad}), de ${accion.fila.solicitante}.`}
          onClose={() => setAccion(null)}
          onConfirmar={async (observacion, aMantenimiento) => {
            const { fila } = accion
            try {
              await cambiarEstadoDetalle(fila.orden.id, fila.linea.id, { tipo: "devolver", observacion, aMantenimiento })
              terminar(
                aMantenimiento
                  ? `Recibiste ${describir(fila).equipo}; la unidad pasó a mantenimiento.`
                  : `Recibiste ${describir(fila).equipo}; la unidad vuelve al estante.`,
              )
              return null
            } catch (e) {
              recargarSiCambio(e)
              return mensajeDeErrorMostrador(e)
            }
          }}
        />
      )}
    </div>
  )
}
