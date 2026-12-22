import { Alert } from "../../../components/ui/Form"
import type { DelegacionDeSesionDTO } from "../../auth/types"
import { textoFranja } from "../services/delegacion"

/**
 * Franja fija para el Superadministrador delegado (GLO-01, SPEC-13 §6.4, AC-168). Al vencer,
 * el próximo pedido responde `401 TOKEN_REVOCADO` y la sesión vuelve al login.
 */
export function FranjaDelegacion({ delegacion }: { delegacion: DelegacionDeSesionDTO }) {
  return (
    <div style={{ padding: "12px 28px 0" }} role="status">
      <Alert tipo="info">{textoFranja(delegacion)}</Alert>
    </div>
  )
}
