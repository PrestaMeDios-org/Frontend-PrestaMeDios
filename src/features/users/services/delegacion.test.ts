import { describe, expect, it } from "vitest"
import { esTitular, fechaDeAtajo, textoFranja, validarVencimiento, venceEnDeFecha } from "./delegacion"

// 11/12/2026 20:00 en Ushuaia (23:00 UTC).
const AHORA = new Date("2026-12-11T23:00:00Z")

describe("atajos y vencimiento (SPEC-13 RN-115)", () => {
  it("los atajos cuentan desde hoy en la zona del laboratorio", () => {
    expect(fechaDeAtajo("dia", AHORA)).toBe("2026-12-12")
    expect(fechaDeAtajo("semana", AHORA)).toBe("2026-12-18")
    // A las 22:30 de Ushuaia ya es 12/12 en UTC; "mañana" sigue siendo el 12.
    expect(fechaDeAtajo("dia", new Date("2026-12-12T01:30:00Z"))).toBe("2026-12-12")
  })

  it("vence a las 23:59 del laboratorio", () => {
    expect(venceEnDeFecha("2026-12-18")).toBe("2026-12-18T23:59:00-03:00")
  })

  it("valida fecha futura y tope de días", () => {
    expect(validarVencimiento("", 60, AHORA)).toBe("Elegí la fecha de fin.")
    expect(validarVencimiento("2026-12-10", 60, AHORA)).toBe("La fecha de fin tiene que ser futura.")
    expect(validarVencimiento("2026-12-11", 60, AHORA)).toBeNull() // hoy a las 23:59
    expect(validarVencimiento("2027-02-08", 60, AHORA)).toBeNull()
    expect(validarVencimiento("2027-02-10", 60, AHORA)).toBe("La delegación puede durar como máximo 60 días.")
  })
})

describe("titular y franja (SPEC-13 §6.4, AC-168)", () => {
  it("sólo un Superadministrador sin delegación recibida es titular", () => {
    expect(esTitular({ rol: "SUPERADMIN", delegacion: null })).toBe(true)
    expect(esTitular({ rol: "SUPERADMIN" })).toBe(true)
    expect(esTitular({ rol: "SUPERADMIN", delegacion: { vence_en: "2027-01-31T22:00:00Z", delegante: null } })).toBe(false)
    expect(esTitular({ rol: "ADMIN_LOCAL", delegacion: null })).toBe(false)
  })

  it("la franja dice quién delegó y hasta cuándo", () => {
    expect(
      textoFranja({ vence_en: "2027-01-31T22:00:00Z", delegante: { id: 1, nombre: "Natalia", apellido: "Ader" } }),
    ).toBe("Tenés el rol de Superadministrador delegado por Natalia Ader hasta el 31/01/2027 19:00.")
  })
})
