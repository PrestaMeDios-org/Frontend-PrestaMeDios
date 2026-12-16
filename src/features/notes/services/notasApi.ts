import { apiRequest } from "../../../lib/api"
import type { EtiquetaCantidadDTO, FiltrosNotas, NotaCreateDTO, NotaDTO, NotaUpdateDTO, PaginaNotasDTO } from "../types"

const BASE = "/api/v1/notes"

export function listarNotas(filtros: FiltrosNotas = {}, signal?: AbortSignal): Promise<PaginaNotasDTO> {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) {
    if (v !== undefined && v !== null && v !== "" && v !== false) params.set(k, String(v))
  }
  const qs = params.toString()
  return apiRequest(`${BASE}/notas${qs ? `?${qs}` : ""}`, { signal })
}

export const crearNota = (datos: NotaCreateDTO) => apiRequest<NotaDTO>(`${BASE}/notas`, { method: "POST", json: datos })

/** Sólo el autor; con la `version` que leyó (RN-124): si cambió, `409 CONFLICTO_VERSION`. */
export const editarNota = (id: number, datos: NotaUpdateDTO) =>
  apiRequest<NotaDTO>(`${BASE}/notas/${id}`, { method: "PATCH", json: datos })

export const obtenerNota = (id: number) => apiRequest<NotaDTO>(`${BASE}/notas/${id}`)

export const archivarNota = (id: number, archivar: boolean) =>
  apiRequest<NotaDTO>(`${BASE}/notas/${id}/archivo`, { method: archivar ? "POST" : "DELETE" })

export const listarEtiquetas = () => apiRequest<EtiquetaCantidadDTO[]>(`${BASE}/etiquetas`)
