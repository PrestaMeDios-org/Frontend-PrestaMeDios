import { afterEach, describe, expect, it, vi } from "vitest"
import { leerCargaAnual, puedeAnular, rangoLegible, resumenCarga, visiblesPara } from "./diasNoHabiles"
import { cargarAnio, obtenerDiasNoHabiles } from "./diasNoHabilesApi"
import type { RegistroDTO } from "../types"

const registro = (cambios: Partial<RegistroDTO> = {}): RegistroDTO => ({
  id: 1,
  tipo: "CIERRE",
  sede: "Ushuaia",
  desde: "2027-03-01",
  hasta: "2027-03-01",
  motivo: "Paro",
  creado_por: null,
  creado_en: "2027-02-20T13:00:00Z",
  anulado_por: null,
  anulado_en: null,
  ...cambios,
})

describe("leerCargaAnual (SPEC-15 §6, RN-143)", () => {
  it("lee dd/mm motivo y saltea las líneas vacías", () => {
    expect(leerCargaAnual("25/05 Revolución de Mayo\r\n\n  9/7   Día de la Independencia  \n", 2027)).toEqual({
      dias: [
        { fecha: "2027-05-25", motivo: "Revolución de Mayo" },
        { fecha: "2027-07-09", motivo: "Día de la Independencia" },
      ],
      errores: [],
    })
  })

  it("informa cada error con su número de línea", () => {
    const { dias, errores } = leerCargaAnual(
      ["01/01 Año Nuevo", "30/02 No existe", "", "02/04", "Navidad 25/12", "1/1 Otra vez", `03/04 ${"x".repeat(201)}`, "05/13 Mes"].join("\n"),
      2027,
    )
    expect(dias).toHaveLength(1)
    expect(errores.map((e) => e.linea)).toEqual([2, 4, 5, 6, 7, 8])
    expect(errores[0].mensaje).toBe("30/02 no existe en 2027.")
    expect(errores[1].mensaje).toBe("Falta el motivo.")
    expect(errores[3].mensaje).toBe("Repite la fecha de la línea 1.")
  })

  it("el 29/02 depende del año", () => {
    expect(leerCargaAnual("29/02 Bisiesto", 2028).errores).toEqual([])
    expect(leerCargaAnual("29/02 Bisiesto", 2027).errores).toHaveLength(1)
  })

  it("admite hasta 60 días", () => {
    const lineas = Array.from({ length: 61 }, (_, i) => `${(i % 28) + 1}/${Math.floor(i / 28) + 1} Día ${i}`)
    expect(leerCargaAnual(lineas.slice(0, 60).join("\n"), 2027).errores).toEqual([])
    const { dias, errores } = leerCargaAnual(lineas.join("\n"), 2027)
    expect(dias).toHaveLength(60)
    expect(errores).toEqual([{ linea: 61, mensaje: "Se pueden cargar hasta 60 días por vez." }])
  })
})

describe("permisos y textos (RN-142)", () => {
  it("el Administrador Local anula sólo los de su sede", () => {
    expect(puedeAnular(registro(), "Ushuaia")).toBe(true)
    expect(puedeAnular(registro(), "Río Grande")).toBe(false)
    expect(puedeAnular(registro({ sede: null }), "Ushuaia")).toBe(false)
    expect(puedeAnular(registro({ sede: null }), null)).toBe(true)
    expect(puedeAnular(registro({ anulado_en: "2027-02-21T13:00:00Z" }), null)).toBe(false)
  })

  it("con una sede elegida se ven los suyos y los de las dos", () => {
    const todos = [registro(), registro({ id: 2, sede: null }), registro({ id: 3, sede: "Río Grande" })]
    expect(visiblesPara(todos, "Ushuaia").map((r) => r.id)).toEqual([1, 2])
    expect(visiblesPara(todos, null)).toHaveLength(3)
  })

  it("rangos y resultado de la carga", () => {
    expect(rangoLegible(registro())).toBe("01/03/2027")
    expect(rangoLegible(registro({ hasta: "2027-03-03" }))).toBe("01/03/2027 al 03/03/2027")
    expect(resumenCarga(1, 0)).toBe("Se cargó 1 día.")
    expect(resumenCarga(3, 1)).toBe("Se cargaron 3 días. 1 ya estaba cargado y no se repitió.")
    expect(resumenCarga(0, 4)).toBe("No se cargó ningún día: los 4 ya estaban cargados.")
  })
})

describe("API", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })
  const responder = (body: unknown) =>
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }),
    )

  it("pide los días de una sede con tilde y espacio", async () => {
    const fetchMock = responder([{ fecha: "2027-03-06", motivo: "Fin de semana" }])
    expect(await obtenerDiasNoHabiles("Río Grande", "2027-03-01", "2027-03-07")).toHaveLength(1)
    const url = new URL(String(fetchMock.mock.calls[0][0]), "http://localhost")
    expect(url.pathname).toBe("/api/v1/config/dias-no-habiles")
    expect(Object.fromEntries(url.searchParams)).toEqual({ sede: "Río Grande", desde: "2027-03-01", hasta: "2027-03-07" })
  })

  it("la carga anual manda la sede aunque sea nula (PD-02)", async () => {
    const fetchMock = responder({ creados: [], omitidos: [] })
    await cargarAnio(2027, [{ tipo: "FERIADO", sede: null, desde: "2027-05-25", hasta: "2027-05-25", motivo: "Mayo" }])
    const cuerpo = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))
    expect(cuerpo.anio).toBe(2027)
    expect(cuerpo.registros[0]).toHaveProperty("sede", null)
  })
})
