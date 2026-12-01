// ─── Gestión de Entregas, mostrador (SPEC-05 F3.2, F3.4; plan §9.6) ──────────
// Lógica pura: de las órdenes aprobadas en curso a filas por línea, repartidas en las
// pestañas "Para entregar" y "En préstamo", y los mensajes de error del mostrador. El
// backend sigue siendo la garantía (P2.2): acá sólo se ordena y se marca para mostrar.

import { ApiError } from "../../../lib/api"
import { ZONA_LAB } from "../../../lib/fechas"
import type { LineaOrden, Orden } from "../types"

/** Cuántas órdenes trae la lista del mostrador (la API no devuelve un total). */
export const LIMITE_ENTREGAS = 100

export type PestanaEntregas = "entregar" | "prestamo"

export const PESTANA_LABEL: Record<PestanaEntregas, string> = {
  entregar: "Para entregar",
  prestamo: "En préstamo",
}

/**
 * Marca de la fila:
 * - "Para entregar": `vencido` si el retiro ya pasó (el no retiro lo resuelve la Fase 4),
 *   `hoy` si se retira hoy.
 * - "En préstamo": `demorado` si la devolución ya pasó (RN-L21), `hoy` si vuelve hoy.
 */
export type MarcaFila = "vencido" | "demorado" | "hoy" | null

export interface FilaEntrega {
  orden: Orden
  linea: LineaOrden
  solicitante: string
  marca: MarcaFila
}

export interface FilasEntregas {
  entregar: FilaEntrega[]
  prestamo: FilaEntrega[]
}

const DIA_ISO = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_LAB,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Mismo día calendario en la zona del laboratorio. */
export const mismoDiaLab = (a: Date, b: Date) => DIA_ISO.format(a) === DIA_ISO.format(b)

const nombreDe = (o: Orden) => o.solicitante?.nombreCompleto ?? `Usuario #${o.solicitanteId}`

function marcaEntrega(linea: LineaOrden, ahora: Date): MarcaFila {
  if (linea.retiro <= ahora) return "vencido"
  return mismoDiaLab(linea.retiro, ahora) ? "hoy" : null
}

function marcaPrestamo(linea: LineaOrden, ahora: Date): MarcaFila {
  if (linea.devolucion < ahora) return "demorado"
  return mismoDiaLab(linea.devolucion, ahora) ? "hoy" : null
}

const porFecha = (clave: (f: FilaEntrega) => Date) => (a: FilaEntrega, b: FilaEntrega) =>
  clave(a).getTime() - clave(b).getTime() || a.orden.id - b.orden.id || a.linea.id - b.linea.id

/**
 * Filas por línea de las órdenes `aprobada`:
 * - "Para entregar": líneas `reservado`, por retiro ascendente (las vencidas quedan arriba).
 * - "En préstamo": líneas `entregado`, primero las demoradas y después por devolución.
 * Las demás líneas (devueltas, canceladas) no se muestran.
 */
export function filasDeEntregas(ordenes: Orden[], ahora: Date = new Date()): FilasEntregas {
  const entregar: FilaEntrega[] = []
  const prestamo: FilaEntrega[] = []
  for (const orden of ordenes) {
    if (orden.estado !== "aprobada") continue
    const solicitante = nombreDe(orden)
    for (const linea of orden.lineas) {
      if (linea.estado === "reservado")
        entregar.push({ orden, linea, solicitante, marca: marcaEntrega(linea, ahora) })
      else if (linea.estado === "entregado")
        prestamo.push({ orden, linea, solicitante, marca: marcaPrestamo(linea, ahora) })
    }
  }
  entregar.sort(porFecha((f) => f.linea.retiro))
  const demoradoPrimero = (f: FilaEntrega) => (f.marca === "demorado" ? 0 : 1)
  prestamo.sort((a, b) => demoradoPrimero(a) - demoradoPrimero(b) || porFecha((f) => f.linea.devolucion)(a, b))
  return { entregar, prestamo }
}

/** Busca por solicitante, número de orden o equipo (lo que se escribe en el mostrador). */
export function filtrarFilas(
  filas: FilaEntrega[],
  texto: string,
  nombreEquipo: (equipamientoId: number) => string = () => "",
  etiquetaUnidad: (unidadId: number | null) => string = () => "",
): FilaEntrega[] {
  const q = normalizar(texto.trim())
  if (!q) return filas
  return filas.filter((f) =>
    [f.solicitante, `#${f.orden.id}`, String(f.orden.id), nombreEquipo(f.linea.equipamientoId), etiquetaUnidad(f.linea.unidadId)]
      .some((campo) => normalizar(campo).includes(q)),
  )
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Errores del mostrador en palabras del administrador (EC-L06, EC-L07). */
export function mensajeDeErrorMostrador(e: unknown, unidad = "La unidad"): string {
  if (!(e instanceof ApiError)) return "No se pudo completar la acción. Revisá tu conexión e intentá de nuevo."
  switch (e.code) {
    case "TRANSICION_ESTADO_INVALIDA":
      return `${unidad} no está en el estante: sigue prestada por otra orden o está en mantenimiento. Esperá la devolución o hacé una cancelación forzada de esta línea.`
    case "TRANSICION_INVALIDA":
      return `Esta línea ya está ${e.extra.estado_actual ?? "resuelta"}: alguien la gestionó mientras la mirabas. La lista se actualizó.`
    case "MOTIVO_REQUERIDO":
      return "Indicá el motivo de la cancelación: el solicitante lo va a ver."
    case "ORDEN_NO_ENCONTRADA":
      return "La orden ya no existe o no es de tu sede. La lista se actualizó."
    default:
      return e.message || "No se pudo completar la acción."
  }
}
