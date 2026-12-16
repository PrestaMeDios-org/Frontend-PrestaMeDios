import { describe, expect, it } from "vitest"
import { etiquetasDeTexto, extracto, normalizarEtiquetas, textoVisibilidad, validarNota } from "./notas"

describe("etiquetas (SPEC-14 RN-121)", () => {
  it("normaliza como el backend", () => {
    expect(normalizarEtiquetas([" Pañol ", "#PAÑOL", "Río Grande", "pañol", "#", ""])).toEqual(["pañol", "río grande"])
  })

  it("lee etiquetas separadas por coma", () => {
    expect(etiquetasDeTexto("Pañol, #Taller,, taller ")).toEqual(["pañol", "taller"])
  })
})

describe("validarNota (SPEC-14 RN-121)", () => {
  const base = { titulo: "Trípode", contenido: "Rosca gastada", etiquetas: ["taller"] }

  it("acepta una nota válida", () => {
    expect(validarNota(base)).toEqual({})
  })

  it("pide título y contenido", () => {
    expect(validarNota({ ...base, titulo: "  ", contenido: "" })).toEqual({
      titulo: "Poné un título.",
      contenido: "Escribí el contenido.",
    })
  })

  it("controla largos y cantidad de etiquetas", () => {
    expect(validarNota({ ...base, titulo: "x".repeat(151) }).titulo).toBe("Hasta 150 caracteres.")
    expect(validarNota({ ...base, etiquetas: Array.from({ length: 11 }, (_, i) => `e${i}`) }).etiquetas).toBe(
      "Hasta 10 etiquetas.",
    )
    expect(validarNota({ ...base, etiquetas: ["x".repeat(31)] }).etiquetas).toBe("Cada etiqueta tiene hasta 30 caracteres.")
  })
})

describe("textos", () => {
  it("extracto corta sin romper y une líneas", () => {
    expect(extracto("Línea uno\n\nlínea   dos")).toBe("Línea uno línea dos")
    expect(extracto("a".repeat(200), 10)).toBe("aaaaaaaaa…")
  })

  it("visibilidad con la sede", () => {
    expect(textoVisibilidad({ visibilidad: "PERSONAL", sede: null })).toBe("Personal")
    expect(textoVisibilidad({ visibilidad: "EQUIPO", sede: "Ushuaia" })).toBe("Del equipo · Ushuaia")
    expect(textoVisibilidad({ visibilidad: "EQUIPO", sede: null })).toBe("Del equipo · Ambas sedes")
  })
})
