import { describe, expect, it } from "vitest"
import type { RolUsuario, Sede } from "../../auth/types"
import { puedeEditarParametro } from "./permisos"

const CLAVES = [
  "horario.ushuaia.apertura",
  "horario.ushuaia.cierre",
  "horario.rio_grande.apertura",
  "horario.rio_grande.cierre",
  "contacto.ushuaia.email",
  "contacto.rio_grande.email",
  "contacto.general.email",
  "prestamo.general.max_dias",
]
const OBSOLETAS = ["horario.apertura", "horario.cierre"]

const editables = (rol: RolUsuario, sede: Sede | null) =>
  [...CLAVES.map((clave) => ({ clave, editable: true })), ...OBSOLETAS.map((clave) => ({ clave, editable: false }))]
    .filter((p) => puedeEditarParametro({ rol, sede }, p))
    .map((p) => p.clave)

describe("puedeEditarParametro (SPEC-09 RN-85, AC-199)", () => {
  it("el ADMIN_LOCAL edita sólo el horario de su sede", () => {
    expect(editables("ADMIN_LOCAL", "Ushuaia")).toEqual(["horario.ushuaia.apertura", "horario.ushuaia.cierre"])
    expect(editables("ADMIN_LOCAL", "Río Grande")).toEqual([
      "horario.rio_grande.apertura",
      "horario.rio_grande.cierre",
    ])
  })

  it("el SUPERADMIN edita todo menos las obsoletas", () => {
    expect(editables("SUPERADMIN", null)).toEqual(CLAVES)
  })

  it("el resto no edita nada", () => {
    expect(editables("DOCENTE", "Ushuaia")).toEqual([])
    expect(editables("ESTUDIANTE", "Río Grande")).toEqual([])
  })

  it("respeta `editable` también para el ADMIN_LOCAL", () => {
    const bloqueada = { clave: "horario.ushuaia.cierre", editable: false }
    expect(puedeEditarParametro({ rol: "ADMIN_LOCAL", sede: "Ushuaia" }, bloqueada)).toBe(false)
  })
})
