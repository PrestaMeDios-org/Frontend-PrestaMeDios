import { apiRequest } from "../../../lib/api"
import type { FiltrosAuditoria, PaginaMovimientosDTO } from "../types"
import { parametros } from "./auditoria"

const BASE = "/api/v1/audit"

export const listarMovimientos = (filtros: FiltrosAuditoria, cursor?: string | null, signal?: AbortSignal) =>
  apiRequest<PaginaMovimientosDTO>(`${BASE}/movimientos?${parametros(filtros, cursor)}`, { signal })

/** CSV con los mismos filtros, hasta 10 000 filas (RN-136). Con `Authorization`: no sirve un enlace. */
export const exportarMovimientos = (filtros: FiltrosAuditoria) =>
  apiRequest<Blob>(`${BASE}/movimientos.csv?${parametros(filtros)}`, { responseType: "blob" })
