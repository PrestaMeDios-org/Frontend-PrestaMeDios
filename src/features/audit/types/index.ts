// ─── DTOs espejo de app/modules/audit/schemas.py (USR-08, SPEC-14 §6.3) ───────
import type { PersonaPublicaDTO, Sede } from "../../auth/types"

export type TipoMovimiento =
  | "CUENTA_ESTADO"
  | "CUENTA_EDICION"
  | "SANCION"
  | "DELEGACION"
  | "PARAMETRO"
  | "ORDEN"
  | "ENTREGA"
  | "RESERVA"
  | "BLOQUEO"

export interface MovimientoDTO {
  fecha: string
  tipo: TipoMovimiento
  sede: Sede | null
  /** `null`: lo hizo el sistema. */
  actor: PersonaPublicaDTO | null
  afectado: string
  resumen: string
  referencia: { modulo: string; id: number } | null
}

export interface PaginaMovimientosDTO {
  items: MovimientoDTO[]
  /** Cursor para `antes_de`; `null` si no hay más. */
  siguiente: string | null
  /** Módulos que todavía no exponen sus movimientos (RN-134). */
  fuentes_pendientes: string[]
}

export interface FiltrosAuditoria {
  /** Días del laboratorio, "AAAA-MM-DD", los dos incluidos. */
  desde: string
  hasta: string
  sede: Sede | null
  tipos: TipoMovimiento[]
  personaId: number | null
}
