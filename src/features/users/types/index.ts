// ─── DTOs espejo de app/modules/users/schemas.py (gestión administrativa) ─────
import type {
  EstadoCuenta,
  PersonaPublicaDTO,
  RolUsuario,
  Sede,
  UsuarioDetalleDTO,
  UsuarioResumenDTO,
} from "../../auth/types"

export type { EstadoCuenta, RolUsuario, Sede, UsuarioDetalleDTO, UsuarioResumenDTO }

/** Semáforo disciplinario (USR-09, SPEC-13 RN-107). */
export type Semaforo = "verde" | "amarillo" | "rojo"

/** Ítem del directorio con el semáforo (sólo estudiantes; `null` para los demás). */
export interface UsuarioDirectorioDTO extends UsuarioResumenDTO {
  estado_disciplinario?: Semaforo | null
}

export interface PaginaUsuariosDTO {
  items: UsuarioDirectorioDTO[]
  total: number
  limit: number
  offset: number
}

export interface FiltrosDirectorio {
  sede?: Sede | null
  rol?: RolUsuario | ""
  estado?: EstadoCuenta | ""
  q?: string
  /** El backend acepta `apellido` (por defecto) o `created_at` (fecha de alta). */
  ordenar_por?: "apellido" | "created_at"
  direccion?: "asc" | "desc"
  limit?: number
  offset?: number
}

export interface UsuarioAdminCreateDTO {
  email: string
  password: string
  nombre: string
  apellido: string
  dni: string
  telefono: string // obligatorio (USR-05, SPEC-09 RN-86)
  rol: RolUsuario
  sede: Sede | null
}

export type UsuarioAdminUpdateDTO = Partial<{
  nombre: string
  apellido: string
  dni: string
  telefono: string | null
  email: string
  rol: RolUsuario
  sede: Sede | null
  password_nueva: string
}>

export type EstadoDestino = "ACTIVO" | "RECHAZADO" | "SUSPENDIDO" | "INACTIVO"

// ─── Sanciones (USR-09, SPEC-13 Fase A) ───────────────────────────────────────
export type EstadoLlamado = "pendiente" | "en_falta" | "anulado"

export interface LlamadoPropioDTO {
  id: number
  motivo: string
  orden_id: number | null
  estado: EstadoLlamado
  falta_id: number | null
  creado_en: string
  anulado_en: string | null
  motivo_anulacion: string | null
}

export interface LlamadoDTO extends LlamadoPropioDTO {
  registrado_por_id: number | null
  anulado_por_id: number | null
}

export interface FaltaPropiaDTO {
  id: number
  creada_en: string
  usada_en_suspension_en: string | null
  /** Sólo en una falta directa (rotura o pérdida, RN-137); `null` si la formaron llamados. */
  motivo: string | null
  orden_id: number | null
  anulada_en: string | null
  motivo_anulacion: string | null
  /** Cuenta para la suspensión: sin usar, sin anular y del año en curso (RN-102). */
  vigente: boolean
}

export interface FaltaDTO extends FaltaPropiaDTO {
  registrado_por_id: number | null
  anulada_por_id: number | null
}

export interface SuspensionSancionDTO {
  id: number
  fecha: string
  motivo: string | null
}

export interface EstadoDisciplinarioDTO {
  semaforo: Semaforo
  llamados_pendientes: number
  faltas_vigentes: number
  llamados_por_falta: number
  faltas_para_suspension: number
}

export interface DisciplinaDTO<
  L extends LlamadoPropioDTO = LlamadoDTO,
  F extends FaltaPropiaDTO = FaltaDTO,
> extends EstadoDisciplinarioDTO {
  suspendido_hasta: string | null
  llamados: L[]
  faltas: F[]
  suspensiones: SuspensionSancionDTO[]
}

export type DisciplinaPropiaDTO = DisciplinaDTO<LlamadoPropioDTO, FaltaPropiaDTO>

export interface ResultadoFaltaDTO {
  falta: FaltaDTO
  /** Fin de la suspensión automática que disparó esta falta, si la hubo (RN-104). */
  suspendido_hasta: string | null
  estado_disciplinario: EstadoDisciplinarioDTO
}

export interface ResultadoLlamadoDTO {
  llamado: LlamadoDTO
  falta_creada: boolean
  /** Fin de la suspensión automática que disparó este llamado, si la hubo (RN-104). */
  suspendido_hasta: string | null
  estado_disciplinario: EstadoDisciplinarioDTO
}

// ─── Delegación del Superadministrador (GLO-01, SPEC-13 Fase B) ───────────────

export interface DelegacionDTO {
  id: number
  delegante: PersonaPublicaDTO | null
  delegado: PersonaPublicaDTO | null
  sede_original: Sede
  motivo: string | null
  inicio_en: string
  vence_en: string
  finalizada_en: string | null
  motivo_fin: "VENCIDA" | "REVOCADA" | "CUENTA_INACTIVA" | null
  finalizada_por_id: number | null
  activa: boolean
}
