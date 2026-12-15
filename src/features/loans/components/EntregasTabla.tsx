import type { CSSProperties, ReactNode } from "react"
import { useC } from "../../../theme"
import { AltaGamaBadge } from "../../inventory/components/AltaGamaBadge"
import { inicialesDe, type FichaEquipo } from "../services/bandejaVista"
import type { FilaEntrega, MarcaFila, PestanaEntregas } from "../services/entregasVista"
import { Miniatura } from "./BandejaTabla"
import { DIA_CORTO, HORA_CORTA, ICONO, Icono } from "./IconosLinea"

// Tabla del mostrador (SPEC-05 F3.3, F3.4): una fila por equipo, con la unidad que hay que
// buscar en el estante y las acciones de la pestaña. Mismo estilo que la bandeja (SPEC-10).

export interface AccionesEntrega {
  onEntregar: (f: FilaEntrega) => void
  onCancelar: (f: FilaEntrega) => void
  onDevolver: (f: FilaEntrega) => void
}

export function EntregasTabla({
  pestana,
  filas,
  fichas,
  unidades,
  ocupada,
  acciones,
}: {
  pestana: PestanaEntregas
  filas: FilaEntrega[]
  fichas: Map<number, FichaEquipo>
  unidades: Map<number, string>
  /** Línea con una acción en curso: sus botones se desactivan. */
  ocupada: number | null
  acciones: AccionesEntrega
}) {
  const C = useC()
  const columnas: [string, ReactNode][] = [
    ["Orden", ICONO.solicitud],
    ["Solicitante", ICONO.persona],
    ["Equipo", ICONO.equipamiento],
    ["Unidad", ICONO.estado],
    [pestana === "entregar" ? "Retiro" : "Devolución", pestana === "entregar" ? ICONO.retiro : ICONO.devolucion],
    ["Acciones", ICONO.acciones],
  ]
  const th: CSSProperties = {
    padding: "11px 10px",
    textAlign: "left",
    fontFamily: "'Inter',sans-serif",
    fontSize: 10.5,
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: C.textMuted,
    background: C.surface,
    borderBottom: `1px solid ${C.border}`,
    whiteSpace: "nowrap",
  }
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
        <thead>
          <tr>
            {columnas.map(([c, icono]) => (
              <th key={c} style={th}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ display: "inline-flex", color: C.textFaint }}>
                    <Icono d={icono} size={13} />
                  </span>
                  {c}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <Fila
              key={f.linea.id}
              fila={f}
              pestana={pestana}
              ficha={fichas.get(f.linea.equipamientoId)}
              unidad={f.linea.unidadId != null ? (unidades.get(f.linea.unidadId) ?? `Unidad #${f.linea.unidadId}`) : "—"}
              ocupada={ocupada === f.linea.id}
              acciones={acciones}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Fila({
  fila,
  pestana,
  ficha,
  unidad,
  ocupada,
  acciones,
}: {
  fila: FilaEntrega
  pestana: PestanaEntregas
  ficha: FichaEquipo | undefined
  unidad: string
  ocupada: boolean
  acciones: AccionesEntrega
}) {
  const C = useC()
  const { orden, linea, solicitante, marca } = fila
  const alerta = marca === "vencido" || marca === "demorado"
  const td: CSSProperties = {
    padding: "12px 10px",
    borderBottom: `1px solid ${C.border}`,
    verticalAlign: "middle",
    fontFamily: "'Inter',sans-serif",
    fontSize: 13,
    color: C.text,
    background: alerta ? `${C.occupiedBg}66` : C.card,
  }
  const tenue: CSSProperties = { fontSize: 11.5, color: C.textMuted }
  const fecha = pestana === "entregar" ? linea.retiro : linea.devolucion

  const MARCAS: Record<Exclude<MarcaFila, null>, { texto: string; color: string; bg: string }> = {
    vencido: { texto: "Retiro vencido", color: C.occupied, bg: C.occupiedBg },
    demorado: { texto: "Demorado", color: C.occupied, bg: C.occupiedBg },
    hoy: { texto: pestana === "entregar" ? "Retira hoy" : "Vuelve hoy", color: C.pending, bg: C.pendingBg },
  }
  const chip = marca && (
    <span
      style={{
        display: "inline-flex",
        padding: "2px 8px",
        borderRadius: 999,
        background: MARCAS[marca].bg,
        color: MARCAS[marca].color,
        fontSize: 10.5,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: "nowrap",
      }}
    >
      {MARCAS[marca].texto}
    </span>
  )

  const boton = (texto: string, color: string, bg: string, onClick: () => void, icono: ReactNode) => (
    <button
      type="button"
      onClick={onClick}
      disabled={ocupada}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "5px 9px",
        borderRadius: 8,
        border: `1px solid ${color}33`,
        background: bg,
        color,
        fontFamily: "'Outfit',sans-serif",
        fontSize: 12,
        fontWeight: 700,
        cursor: ocupada ? "wait" : "pointer",
        opacity: ocupada ? 0.6 : 1,
        whiteSpace: "nowrap",
      }}
    >
      <Icono d={icono} size={12} />
      {texto}
    </button>
  )

  return (
    <tr>
      <td style={{ ...td, width: 60, paddingLeft: 16, paddingRight: 18, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5, fontWeight: 700, color: C.textMuted }}>
        #{orden.id}
      </td>

      <td style={td}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span
            aria-hidden="true"
            style={{
              width: 30,
              height: 30,
              flexShrink: 0,
              borderRadius: 999,
              background: C.crimsonLight,
              color: C.crimson,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'Outfit',sans-serif",
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {inicialesDe(solicitante)}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: "'Outfit',sans-serif", fontWeight: 700, whiteSpace: "nowrap" }}>{solicitante}</div>
            <div style={{ ...tenue, whiteSpace: "nowrap" }}>{orden.sede}</div>
          </div>
        </div>
      </td>

      <td style={td}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Miniatura imagen={ficha?.imagen} codigo={ficha?.codigo} size={34} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "'Outfit',sans-serif", fontWeight: 700 }}>
              <span style={{ whiteSpace: "nowrap" }}>{ficha?.nombre ?? `Equipo #${linea.equipamientoId}`}</span>
              {ficha?.altaGama && <AltaGamaBadge />}
            </div>
            <div style={{ ...tenue, whiteSpace: "nowrap" }}>{ficha?.codigo}</div>
          </div>
        </div>
      </td>

      <td style={{ ...td, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>
        {unidad}
      </td>

      <td style={td}>
        <div style={{ display: "grid", gap: 4 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
            <span style={{ fontWeight: 600 }}>{DIA_CORTO.format(fecha)}</span>
            <span style={tenue}>{HORA_CORTA.format(fecha)}</span>
          </span>
          {chip}
        </div>
      </td>

      <td style={td}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {pestana === "entregar" ? (
            <>
              {boton("Entregar", C.available, C.availableBg, () => acciones.onEntregar(fila), ICONO.retiro)}
              {boton("Cancelación forzada", C.occupied, C.occupiedBg, () => acciones.onCancelar(fila), ICONO.rechazar)}
            </>
          ) : (
            boton("Recibir devolución", C.crimson, C.crimsonLight, () => acciones.onDevolver(fila), ICONO.devolucion)
          )}
        </div>
      </td>
    </tr>
  )
}
