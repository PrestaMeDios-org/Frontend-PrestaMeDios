// ─── DTOs espejo de app/modules/users/schemas.py (snake_case) ─────────────────
import type { Sede } from "../inventory/types"

export type { Sede }
export const SEDES: Sede[] = ["Ushuaia", "Río Grande"]

export type RolUsuario = "SUPERADMIN" | "ADMIN_LOCAL" | "DOCENTE" | "ESTUDIANTE"
export type EstadoCuenta =
  | "PENDIENTE_APROBACION"
  | "ACTIVO"
  | "RECHAZADO"
  | "SUSPENDIDO"
  | "INACTIVO"

export interface UsuarioResumenDTO {
  id: number
  email: string
  nombre: string
  apellido: string
  dni: string
  rol: RolUsuario
  sede: Sede | null
  estado: EstadoCuenta
  created_at: string
  /** Foto de perfil vigente (USR-03); se descarga con `descargarArchivo`. */
  foto_id: string | null
}

/** Nombre y apellido de otra persona (P6). */
export interface PersonaPublicaDTO {
  id: number
  nombre: string
  apellido: string
}

/** Delegación activa del usuario de la sesión (GLO-01, SPEC-13 §6.3). */
export interface DelegacionDeSesionDTO {
  vence_en: string
  delegante: PersonaPublicaDTO | null
}

export interface UsuarioPublicoDTO extends UsuarioResumenDTO {
  telefono: string | null
  debe_cambiar_password: boolean
  /** Sólo en `/auth/me` y en las respuestas con token: `null` si no es un delegado. */
  delegacion?: DelegacionDeSesionDTO | null
}

export interface UsuarioDetalleDTO extends UsuarioPublicoDTO {
  motivo_estado: string | null
  suspendido_hasta: string | null
  ultimo_login_en: string | null
  aprobado_por_id: number | null
  aprobado_en: string | null
  updated_at: string
  /** Semáforo de USR-09 (SPEC-13 RN-107); `null` para quien no es estudiante. */
  estado_disciplinario?: "verde" | "amarillo" | "rojo" | null
}

export interface TokenResponseDTO {
  access_token: string
  token_type: "bearer"
  expires_in: number
  usuario: UsuarioPublicoDTO
}

export interface RegistroDTO {
  email: string
  password: string
  nombre: string
  apellido: string
  dni: string
  telefono: string // obligatorio (USR-05, SPEC-09 RN-86)
  rol: "ESTUDIANTE" | "DOCENTE"
  sede: Sede
}

export interface PerfilUpdateDTO {
  telefono?: string | null
  email?: string
  password_actual?: string
}

export interface CambioPasswordDTO {
  password_actual: string
  password_nueva: string
}
