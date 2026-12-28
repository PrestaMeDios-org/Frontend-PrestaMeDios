// ─── Sanciones (USR-09, SPEC-13 Fase A): textos y reglas de la interfaz ───────
// La lógica vive en el backend; acá sólo se decide qué mostrar.
import { ZONA_LAB } from "../../../lib/fechas"
import type { EstadoCuenta, RolUsuario } from "../../auth/types"
import type {
  EstadoDisciplinarioDTO,
  EstadoLlamado,
  FaltaPropiaDTO,
  ResultadoFaltaDTO,
  ResultadoLlamadoDTO,
  Semaforo,
} from "../types"

export const SEMAFORO_LABEL: Record<Semaforo, string> = {
  verde: "Sin sanciones",
  amarillo: "Con llamados o faltas",
  rojo: "Suspendido",
}

export const ESTADO_LLAMADO_LABEL: Record<EstadoLlamado, string> = {
  pendiente: "Pendiente",
  en_falta: "En una falta",
  anulado: "Anulado",
}

/** Estudiantes y docentes pueden recibir sanciones; los administradores, no (RN-100). */
export const tieneDisciplina = (rol: RolUsuario) => rol === "ESTUDIANTE" || rol === "DOCENTE"

/** Texto accesible del indicador (`aria-label`). */
export const etiquetaSemaforo = (s: Semaforo) => `Estado disciplinario: ${s} (${SEMAFORO_LABEL[s]})`

const formatoLab = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA_LAB,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/** "18/12/2026 14:30" en la zona del laboratorio, como `_fecha_legible` del backend. */
export function fechaLab(iso: string): string {
  const p = Object.fromEntries(formatoLab.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

/** "1 de 3 llamados antes de una falta · 0 de 2 faltas" para la ficha. */
export function resumenDisciplina(e: EstadoDisciplinarioDTO): string {
  return (
    `${e.llamados_pendientes} de ${e.llamados_por_falta} llamados antes de una falta · ` +
    `${e.faltas_vigentes} de ${e.faltas_para_suspension} faltas antes de una suspensión`
  )
}

/** "Suspender" sólo con una falta vigente y la cuenta activa (RN-103, AC-167). */
export const puedeSuspender = (e: Pick<EstadoDisciplinarioDTO, "faltas_vigentes">, estado: EstadoCuenta) =>
  e.faltas_vigentes > 0 && estado === "ACTIVO"

/** Aviso al registrar un llamado: dice si se creó una falta o se suspendió la cuenta (AC-166). */
export function avisoDeLlamado(r: ResultadoLlamadoDTO): { tipo: "ok" | "info"; texto: string } {
  if (r.suspendido_hasta)
    return {
      tipo: "info",
      texto:
        `Llamado registrado. Se completó una falta y la cuenta quedó suspendida ` +
        `automáticamente hasta el ${fechaLab(r.suspendido_hasta)}.`,
    }
  if (r.falta_creada)
    return {
      tipo: "info",
      texto:
        `Llamado registrado. Se completó una falta (${r.estado_disciplinario.faltas_vigentes} de ` +
        `${r.estado_disciplinario.faltas_para_suspension} para la suspensión automática). ` +
        `Ya podés suspender la cuenta si corresponde.`,
    }
  const { llamados_pendientes: n, llamados_por_falta: max } = r.estado_disciplinario
  return { tipo: "ok", texto: `Llamado registrado (${n} de ${max} antes de una falta).` }
}

/** Aviso al registrar una rotura o pérdida: es una falta directa, y puede suspender (AC-197). */
export function avisoDeFalta(r: ResultadoFaltaDTO): { tipo: "ok" | "info"; texto: string } {
  if (r.suspendido_hasta)
    return {
      tipo: "info",
      texto:
        `Falta directa registrada. La cuenta quedó suspendida automáticamente ` +
        `hasta el ${fechaLab(r.suspendido_hasta)}.`,
    }
  const { semaforo, faltas_vigentes: n, faltas_para_suspension: max } = r.estado_disciplinario
  return {
    tipo: "info",
    texto:
      `Falta directa registrada (${n} de ${max} para la suspensión automática). ` +
      (semaforo === "rojo"
        ? "La cuenta ya estaba suspendida: la suspensión no se extiende."
        : "Ya podés suspender la cuenta si corresponde."),
  }
}

/** Situación de una falta en el historial (RN-102, RN-138). */
export function estadoDeFalta(f: Pick<FaltaPropiaDTO, "vigente" | "usada_en_suspension_en" | "anulada_en">): string {
  if (f.anulada_en) return "Anulada"
  if (f.usada_en_suspension_en) return "Usada en una suspensión automática"
  return f.vigente ? "Vigente" : "De un año anterior"
}

/** Sólo una falta directa (con motivo) y vigente se anula (RN-138). */
export const puedeAnularFalta = (f: Pick<FaltaPropiaDTO, "vigente" | "motivo">) => f.vigente && f.motivo !== null
