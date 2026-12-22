import { apiRequest } from "../../../lib/api"
import type { UsuarioPublicoDTO } from "../../auth/types"
import type {
  DelegacionDTO,
  DisciplinaDTO,
  DisciplinaPropiaDTO,
  FaltaDTO,
  LlamadoDTO,
  ResultadoFaltaDTO,
  ResultadoLlamadoDTO,
  EstadoDestino,
  FiltrosDirectorio,
  PaginaUsuariosDTO,
  UsuarioAdminCreateDTO,
  UsuarioAdminUpdateDTO,
  UsuarioDetalleDTO,
} from "../types"

const BASE = "/api/v1/users"
const AUTH = "/api/v1/auth"

export function listarUsuarios(filtros: FiltrosDirectorio = {}, signal?: AbortSignal): Promise<PaginaUsuariosDTO> {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v))
  }
  const qs = params.toString()
  return apiRequest(`${BASE}${qs ? `?${qs}` : ""}`, { signal })
}

export const obtenerUsuario = (id: number) => apiRequest<UsuarioDetalleDTO>(`${BASE}/${id}`)

export const crearUsuario = (datos: UsuarioAdminCreateDTO) =>
  apiRequest<UsuarioDetalleDTO>(BASE, { method: "POST", json: datos })

export const editarUsuario = (id: number, datos: UsuarioAdminUpdateDTO) =>
  apiRequest<UsuarioDetalleDTO>(`${BASE}/${id}`, { method: "PATCH", json: datos })

export const cambiarEstado = (id: number, nuevo_estado: EstadoDestino, motivo?: string) =>
  apiRequest<UsuarioDetalleDTO>(`${BASE}/${id}/estado`, {
    method: "PATCH",
    json: { nuevo_estado, ...(motivo ? { motivo } : {}) },
  })

/** Quita la foto de una cuenta (RN-64: el `ADMIN_LOCAL`, sólo de estudiantes y docentes). */
export const quitarFotoDeUsuario = (id: number) =>
  apiRequest<UsuarioDetalleDTO>(`${BASE}/${id}/foto`, { method: "DELETE" })

/** Sube o reemplaza la foto propia (SPEC-03 §6.3): multipart con el campo `archivo`. */
export const subirFoto = (archivo: File) => {
  const form = new FormData()
  form.append("archivo", archivo)
  return apiRequest<UsuarioPublicoDTO>(`${AUTH}/me/foto`, { method: "PUT", form })
}

export const quitarFoto = () => apiRequest<UsuarioPublicoDTO>(`${AUTH}/me/foto`, { method: "DELETE" })

// ─── Sanciones (USR-09, SPEC-13 §5.3) ─────────────────────────────────────────

/** Registra un llamado; puede crear una falta o suspender la cuenta (RN-101, RN-104). */
export const registrarLlamado = (id: number, motivo: string, orden_id?: number) =>
  apiRequest<ResultadoLlamadoDTO>(`${BASE}/${id}/llamados`, {
    method: "POST",
    json: { motivo, ...(orden_id ? { orden_id } : {}) },
  })

/** Anula un llamado pendiente (RN-106). */
export const anularLlamado = (id: number, llamadoId: number, motivo: string) =>
  apiRequest<LlamadoDTO>(`${BASE}/${id}/llamados/${llamadoId}/anulacion`, { method: "PATCH", json: { motivo } })

/** Registra una falta directa por rotura o pérdida; puede suspender la cuenta (RN-137, RN-104). */
export const registrarFalta = (id: number, motivo: string, orden_id?: number) =>
  apiRequest<ResultadoFaltaDTO>(`${BASE}/${id}/faltas`, {
    method: "POST",
    json: { motivo, ...(orden_id ? { orden_id } : {}) },
  })

/** Anula una falta directa vigente (RN-138). */
export const anularFalta = (id: number, faltaId: number, motivo: string) =>
  apiRequest<FaltaDTO>(`${BASE}/${id}/faltas/${faltaId}/anulacion`, { method: "PATCH", json: { motivo } })

/** Suspensión decidida, con una falta vigente (RN-103). */
export const suspenderPorSancion = (id: number, motivo: string) =>
  apiRequest<UsuarioDetalleDTO>(`${BASE}/${id}/sanciones/suspender`, { method: "POST", json: { motivo } })

export const obtenerDisciplina = (id: number) => apiRequest<DisciplinaDTO>(`${BASE}/${id}/disciplina`)

/** Historial propio, sin datos de quien registró cada llamado (P6). */
export const obtenerMiDisciplina = () => apiRequest<DisciplinaPropiaDTO>(`${BASE}/me/disciplina`)

// ─── Delegación del Superadministrador (GLO-01, SPEC-13 §6.3) ─────────────────

/** Sólo un titular, en un Administrador Local activo (RN-112). `vence_en` con zona. */
export const delegarRol = (delegado_id: number, vence_en: string, motivo?: string) =>
  apiRequest<DelegacionDTO>(`${BASE}/delegaciones`, {
    method: "POST",
    json: { delegado_id, vence_en, ...(motivo ? { motivo } : {}) },
  })

export const revocarDelegacion = (id: number) =>
  apiRequest<DelegacionDTO>(`${BASE}/delegaciones/${id}/revocacion`, { method: "POST" })

export const listarDelegaciones = () => apiRequest<DelegacionDTO[]>(`${BASE}/delegaciones`)
