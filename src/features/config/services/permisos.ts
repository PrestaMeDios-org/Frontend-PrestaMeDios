import type { RolUsuario, Sede } from "../../auth/types"
import type { ParametroDTO } from "../types"

/** Segmento de cada sede en las claves, espejo de `SEGMENTO_SEDE` del backend (SPEC-09 RN-78). */
const SEGMENTO_SEDE: Record<Sede, string> = {
  Ushuaia: "ushuaia",
  "Río Grande": "rio_grande",
}

/**
 * Quién ve "Editar" en el panel (SPEC-09 RN-85, AC-199): el SUPERADMIN, en todo lo
 * editable; el ADMIN_LOCAL, sólo en la apertura y el cierre de su sede. El permiso lo
 * controla el backend; esto sólo evita mostrar un botón que respondería 403.
 */
export function puedeEditarParametro(
  usuario: { rol: RolUsuario; sede: Sede | null },
  parametro: Pick<ParametroDTO, "clave" | "editable">,
): boolean {
  if (!parametro.editable) return false
  if (usuario.rol === "SUPERADMIN") return true
  if (usuario.rol !== "ADMIN_LOCAL" || !usuario.sede) return false
  const horario = `horario.${SEGMENTO_SEDE[usuario.sede]}`
  return parametro.clave === `${horario}.apertura` || parametro.clave === `${horario}.cierre`
}
