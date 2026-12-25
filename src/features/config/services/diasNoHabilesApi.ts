import { apiRequest } from "../../../lib/api"
import type { Sede } from "../../auth/types"
import type {
  CargaAnualResultadoDTO,
  DiaNoHabilDTO,
  DiaNoHabilNuevoDTO,
  RegistroDTO,
} from "../types"

const BASE = "/api/v1/config/dias-no-habiles"

/**
 * Días no hábiles de una sede entre dos fechas (inclusive, hasta 366 días), fines de semana
 * incluidos: para deshabilitarlos en un calendario (SPEC-15 §5, CD-01).
 */
export const obtenerDiasNoHabiles = (sede: Sede, desde: string, hasta: string, signal?: AbortSignal) =>
  apiRequest<DiaNoHabilDTO[]>(`${BASE}?${new URLSearchParams({ sede, desde, hasta })}`, { signal })

/** Registros que tocan el año, de las dos sedes y con los anulados (administradores). */
export const listarRegistros = (anio: number, signal?: AbortSignal) =>
  apiRequest<RegistroDTO[]>(`${BASE}/registros?anio=${anio}`, { signal })

export const crearRegistro = (nuevo: DiaNoHabilNuevoDTO) =>
  apiRequest<RegistroDTO>(`${BASE}/registros`, { method: "POST", json: nuevo })

/** Todo o nada; lo que ya estaba cargado vuelve en `omitidos` (RN-143). Sólo `SUPERADMIN`. */
export const cargarAnio = (anio: number, registros: DiaNoHabilNuevoDTO[]) =>
  apiRequest<CargaAnualResultadoDTO>(`${BASE}/registros/lote`, { method: "POST", json: { anio, registros } })

export const anularRegistro = (id: number) =>
  apiRequest<RegistroDTO>(`${BASE}/registros/${id}/anulacion`, { method: "PATCH" })
