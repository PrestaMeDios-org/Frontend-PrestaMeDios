// ─── Auditoría (USR-08, SPEC-14 Fase C): reglas que se prueban sin navegador ──
import { isoDe, sumarDias } from "../../../components/ui/calendario/mes"
import { DESFASE_LAB, hoyLab, ZONA_LAB } from "../../../lib/fechas"
import type { FiltrosAuditoria, MovimientoDTO, TipoMovimiento } from "../types"

export const TIPO_LABEL: Record<TipoMovimiento, string> = {
  CUENTA_ESTADO: "Estado de cuenta",
  CUENTA_EDICION: "Edición de cuenta",
  SANCION: "Sanción",
  DELEGACION: "Delegación",
  PARAMETRO: "Parámetro",
  ORDEN: "Orden",
  ENTREGA: "Entrega",
  RESERVA: "Reserva",
  BLOQUEO: "Bloqueo",
}

/** Movimientos sin sede: sólo los ve quien mira las dos sedes (RN-130). */
const SIN_SEDE: TipoMovimiento[] = ["DELEGACION", "PARAMETRO"]

/** Tipos que pueden traer algo con la sede elegida (`null`: Superadministrador, ambas). */
export function tiposVisibles(sede: FiltrosAuditoria["sede"]): TipoMovimiento[] {
  const todos = Object.keys(TIPO_LABEL) as TipoMovimiento[]
  return sede === null ? todos : todos.filter((t) => !SIN_SEDE.includes(t))
}

/** Los últimos 7 días del laboratorio, con hoy incluido (spec §6.4). */
export function rangoPorDefecto(ahora?: Date): { desde: string; hasta: string } {
  const hasta = isoDe(hoyLab(ahora))
  return { desde: sumarDias(hasta, -6), hasta }
}

/** El tope de días es un parámetro del backend (`auditoria.max_dias_consulta`): lo valida él. */
export const rangoInvertido = (f: Pick<FiltrosAuditoria, "desde" | "hasta">) => f.hasta < f.desde

/** Query de la lista y del CSV: `hasta` es el comienzo del día siguiente (el backend lo excluye). */
export function parametros(f: FiltrosAuditoria, cursor?: string | null): URLSearchParams {
  const p = new URLSearchParams({
    desde: `${f.desde}T00:00:00${DESFASE_LAB}`,
    hasta: `${sumarDias(f.hasta, 1)}T00:00:00${DESFASE_LAB}`,
  })
  if (f.sede) p.set("sede", f.sede)
  for (const t of f.tipos) p.append("tipo", t)
  if (f.personaId !== null) p.set("persona_id", String(f.personaId))
  if (cursor) p.set("antes_de", cursor)
  return p
}

const NOMBRE_FUENTE: Record<string, string> = { loans: "préstamos", spaces: "reservas de espacios" }

/** "Sin datos de préstamos ni de reservas de espacios todavía." (RN-134). */
export function avisoFuentes(pendientes: string[]): string | null {
  if (pendientes.length === 0) return null
  return `Sin datos de ${pendientes.map((m) => NOMBRE_FUENTE[m] ?? m).join(" ni de ")} todavía.`
}

const formatoFecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA_LAB,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/** "24/12/2026, 11:05", en la hora del laboratorio. */
export const fechaLegible = (iso: string) => formatoFecha.format(new Date(iso))

export const nombreActor = (m: Pick<MovimientoDTO, "actor">) =>
  m.actor ? `${m.actor.nombre} ${m.actor.apellido}` : "Sistema"

export const nombreArchivo = (f: Pick<FiltrosAuditoria, "desde" | "hasta">) => `auditoria_${f.desde}_${f.hasta}.csv`
