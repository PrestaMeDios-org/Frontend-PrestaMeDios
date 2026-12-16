// ─── DTOs espejo de app/modules/notes/schemas.py (GLO-05, SPEC-14 §4.3) ───────
import type { PersonaPublicaDTO, Sede } from "../../auth/types"

export type VisibilidadNota = "PERSONAL" | "EQUIPO"

export interface NotaDTO {
  id: number
  titulo: string
  contenido: string
  etiquetas: string[]
  visibilidad: VisibilidadNota
  /** Sólo en una nota del equipo; `null` = ambas sedes. */
  sede: Sede | null
  version: number
  autor: PersonaPublicaDTO | null
  archivada_en: string | null
  creada_en: string
  actualizada_en: string
  puede_editar: boolean
}

export interface PaginaNotasDTO {
  items: NotaDTO[]
  total: number
  limit: number
  offset: number
}

export interface NotaCreateDTO {
  titulo: string
  contenido: string
  etiquetas: string[]
  visibilidad: VisibilidadNota
  sede?: Sede | null
}

export type NotaUpdateDTO = Partial<NotaCreateDTO> & { version: number }

export interface FiltrosNotas {
  q?: string
  etiqueta?: string
  visibilidad?: VisibilidadNota | ""
  mias?: boolean
  archivadas?: boolean
  limit?: number
  offset?: number
}

export interface EtiquetaCantidadDTO {
  etiqueta: string
  cantidad: number
}
