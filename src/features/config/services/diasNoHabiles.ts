// ─── Días no hábiles (SPEC-15 §6): reglas que se prueban sin navegador ────────
import { formatoCorto } from "../../../components/ui/calendario/mes"
import type { Sede } from "../../auth/types"
import type { RegistroDTO, TipoDiaNoHabil } from "../types"

export const TIPO_LABEL: Record<TipoDiaNoHabil, string> = {
  FERIADO: "Feriado",
  ASUETO: "Asueto",
  CIERRE: "Cierre",
}

/** Topes del backend (RN-141, RN-143). */
export const MAX_DIAS = 60
export const MAX_LINEAS = 60
export const MAX_MOTIVO = 200

export const sedeLegible = (sede: Sede | null) => sede ?? "Las dos sedes"

export const rangoLegible = (r: { desde: string; hasta: string }) =>
  r.desde === r.hasta ? formatoCorto(r.desde) : `${formatoCorto(r.desde)} al ${formatoCorto(r.hasta)}`

export interface DiaLeido {
  fecha: string // "AAAA-MM-DD"
  motivo: string
}
export interface ErrorDeLinea {
  linea: number // desde 1, como la ve quien pega la lista
  mensaje: string
}

/**
 * Lee la lista de la carga anual: un día por línea, `dd/mm motivo`. Las líneas vacías no
 * cuentan. Con algún error no se debe enviar nada: la carga es todo o nada (RN-143).
 */
export function leerCargaAnual(texto: string, anio: number): { dias: DiaLeido[]; errores: ErrorDeLinea[] } {
  const dias: DiaLeido[] = []
  const errores: ErrorDeLinea[] = []
  const vistas = new Map<string, number>()
  texto.split(/\r?\n/).forEach((cruda, i) => {
    const linea = i + 1
    const contenido = cruda.trim()
    if (!contenido) return
    const error = (mensaje: string) => errores.push({ linea, mensaje })

    const partes = /^(\d{1,2})\/(\d{1,2})(?:\s+(.*))?$/.exec(contenido)
    if (!partes) return error("Tiene que empezar con la fecha: dd/mm motivo.")
    const [dia, mes] = [Number(partes[1]), Number(partes[2])]
    const real = new Date(anio, mes - 1, dia)
    if (real.getMonth() !== mes - 1 || real.getDate() !== dia)
      return error(`${partes[1]}/${partes[2]} no existe en ${anio}.`)
    const motivo = partes[3]?.trim() ?? ""
    if (!motivo) return error("Falta el motivo.")
    if (motivo.length > MAX_MOTIVO) return error(`El motivo tiene más de ${MAX_MOTIVO} caracteres.`)

    const fecha = `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`
    const anterior = vistas.get(fecha)
    if (anterior !== undefined) return error(`Repite la fecha de la línea ${anterior}.`)
    vistas.set(fecha, linea)
    if (dias.length === MAX_LINEAS) return error(`Se pueden cargar hasta ${MAX_LINEAS} días por vez.`)
    dias.push({ fecha, motivo })
  })
  return { dias, errores }
}

/** El `ADMIN_LOCAL` anula sólo los de su sede; el `SUPERADMIN`, todos (RN-142). */
export const puedeAnular = (r: Pick<RegistroDTO, "sede" | "anulado_en">, sedePropia: Sede | null) =>
  r.anulado_en === null && (sedePropia === null || r.sede === sedePropia)

/** Con una sede elegida se ven los suyos y los de las dos. */
export const visiblesPara = (registros: RegistroDTO[], sede: Sede | null) =>
  sede === null ? registros : registros.filter((r) => r.sede === null || r.sede === sede)

export function resumenCarga(creados: number, omitidos: number): string {
  if (creados === 0)
    return omitidos === 1
      ? "No se cargó ningún día: ya estaba cargado."
      : `No se cargó ningún día: los ${omitidos} ya estaban cargados.`
  const nuevos = creados === 1 ? "Se cargó 1 día." : `Se cargaron ${creados} días.`
  if (omitidos === 0) return nuevos
  return `${nuevos} ${omitidos === 1 ? "1 ya estaba cargado y no se repitió." : `${omitidos} ya estaban cargados y no se repitieron.`}`
}
