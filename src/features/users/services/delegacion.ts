// ─── Delegación del Superadministrador (GLO-01, SPEC-13 Fase B) ───────────────
// Fechas en la zona del laboratorio: la delegación vence a las 23:59 del día elegido.
import { DESFASE_LAB, hoyLab } from "../../../lib/fechas"
import type { DelegacionDeSesionDTO, RolUsuario, UsuarioPublicoDTO } from "../../auth/types"
import { fechaLab } from "./disciplina"

export type Atajo = "dia" | "semana"
const DIAS_ATAJO: Record<Atajo, number> = { dia: 1, semana: 7 }

const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Fecha (`YYYY-MM-DD`) de un atajo, contada desde hoy en el laboratorio. */
export function fechaDeAtajo(atajo: Atajo, ahora: Date = new Date()): string {
  const hoy = hoyLab(ahora)
  hoy.setDate(hoy.getDate() + DIAS_ATAJO[atajo])
  return aTexto(hoy)
}

/** Instante con zona en que vence una delegación hasta `fecha`: las 23:59 del laboratorio. */
export const venceEnDeFecha = (fecha: string) => `${fecha}T23:59:00${DESFASE_LAB}`

/** Error de la fecha elegida, o `null` si el backend la va a aceptar (RN-115). */
export function validarVencimiento(fecha: string, maxDias: number, ahora: Date = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Elegí la fecha de fin."
  const vence = new Date(venceEnDeFecha(fecha)).getTime()
  if (vence <= ahora.getTime()) return "La fecha de fin tiene que ser futura."
  if (vence > ahora.getTime() + maxDias * 86_400_000)
    return `La delegación puede durar como máximo ${maxDias} días.`
  return null
}

/** Puede delegar: Superadministrador titular, sin delegación recibida (RN-112). */
export const esTitular = (u: Pick<UsuarioPublicoDTO, "rol" | "delegacion">) => u.rol === "SUPERADMIN" && !u.delegacion

type Actor = Pick<UsuarioPublicoDTO, "id" | "rol" | "delegacion">

/**
 * El delegado no edita ni cambia el estado de otra cuenta `SUPERADMIN` (RN-116, spec v1.0.2):
 * el backend responde `403`, así que la interfaz no le ofrece esas acciones.
 */
export const delegadoNoGestiona = (actor: Actor, objetivo: Pick<UsuarioPublicoDTO, "id" | "rol">) =>
  !!actor.delegacion && objetivo.rol === "SUPERADMIN" && objetivo.id !== actor.id

/** Roles que el actor puede asignar: el delegado no nombra `SUPERADMIN` (RN-116). `actual` se conserva. */
export const rolesAsignables = (actor: Actor, roles: RolUsuario[], actual?: RolUsuario) =>
  actor.delegacion ? roles.filter((r) => r !== "SUPERADMIN" || r === actual) : roles

/** Texto de la franja del delegado (§6.4, AC-168). */
export function textoFranja(d: DelegacionDeSesionDTO): string {
  const quien = d.delegante ? ` por ${d.delegante.nombre} ${d.delegante.apellido}` : ""
  return `Tenés el rol de Superadministrador delegado${quien} hasta el ${fechaLab(d.vence_en)}.`
}

export const MOTIVO_FIN_LABEL = {
  VENCIDA: "Venció",
  REVOCADA: "Revocada",
  CUENTA_INACTIVA: "Cuenta suspendida o dada de baja",
} as const
