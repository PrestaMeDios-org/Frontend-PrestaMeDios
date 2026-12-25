import { describe, expect, it } from "vitest"
import type { FiltrosAuditoria } from "../types"
import {
  avisoFuentes,
  fechaLegible,
  nombreActor,
  nombreArchivo,
  parametros,
  rangoInvertido,
  rangoPorDefecto,
  tiposVisibles,
} from "./auditoria"

const base: FiltrosAuditoria = { desde: "2026-12-18", hasta: "2026-12-24", sede: null, tipos: [], personaId: null }

describe("rango (SPEC-14 RN-135)", () => {
  it("por defecto son 7 días que terminan hoy en el laboratorio, aunque en UTC ya sea mañana", () => {
    expect(rangoPorDefecto(new Date("2026-12-25T02:30:00Z"))).toEqual({ desde: "2026-12-18", hasta: "2026-12-24" })
  })

  it("cruza el cambio de año", () => {
    expect(rangoPorDefecto(new Date("2027-01-03T15:00:00Z"))).toEqual({ desde: "2026-12-28", hasta: "2027-01-03" })
  })

  it("detecta el rango invertido; un solo día vale", () => {
    expect(rangoInvertido({ desde: "2026-12-25", hasta: "2026-12-24" })).toBe(true)
    expect(rangoInvertido({ desde: "2026-12-24", hasta: "2026-12-24" })).toBe(false)
  })
})

describe("parametros", () => {
  it("incluye el último día completo, en la zona del laboratorio", () => {
    const p = parametros({ ...base, hasta: "2026-12-31" })
    expect(p.get("desde")).toBe("2026-12-18T00:00:00-03:00")
    expect(p.get("hasta")).toBe("2027-01-01T00:00:00-03:00")
    expect([...p.keys()]).toEqual(["desde", "hasta"])
  })

  it("agrega sede, varios tipos, persona y cursor", () => {
    const p = parametros({ ...base, sede: "Río Grande", tipos: ["SANCION", "ORDEN"], personaId: 7 }, "abc=")
    expect(p.get("sede")).toBe("Río Grande")
    expect(p.getAll("tipo")).toEqual(["SANCION", "ORDEN"])
    expect(p.get("persona_id")).toBe("7")
    expect(p.get("antes_de")).toBe("abc=")
  })
})

describe("textos", () => {
  it("avisa de las fuentes pendientes (RN-134)", () => {
    expect(avisoFuentes([])).toBeNull()
    expect(avisoFuentes(["loans"])).toBe("Sin datos de préstamos todavía.")
    expect(avisoFuentes(["loans", "spaces"])).toBe("Sin datos de préstamos ni de reservas de espacios todavía.")
  })

  it("sólo ofrece tipos sin sede a quien mira ambas sedes (RN-130)", () => {
    expect(tiposVisibles(null)).toContain("PARAMETRO")
    expect(tiposVisibles("Ushuaia")).not.toContain("PARAMETRO")
    expect(tiposVisibles("Ushuaia")).not.toContain("DELEGACION")
    expect(tiposVisibles("Ushuaia")).toContain("SANCION")
  })

  it("muestra la fecha del laboratorio, el actor y el nombre del archivo", () => {
    expect(fechaLegible("2026-12-24T02:05:00Z")).toBe("23/12/2026, 23:05")
    expect(nombreActor({ actor: null })).toBe("Sistema")
    expect(nombreActor({ actor: { id: 1, nombre: "Natalia", apellido: "Ader" } })).toBe("Natalia Ader")
    expect(nombreArchivo(base)).toBe("auditoria_2026-12-18_2026-12-24.csv")
  })
})
