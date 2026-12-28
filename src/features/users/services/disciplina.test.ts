import { describe, expect, it } from "vitest"
import type { FaltaDTO, ResultadoFaltaDTO, ResultadoLlamadoDTO } from "../types"
import {
  avisoDeFalta,
  avisoDeLlamado,
  estadoDeFalta,
  etiquetaSemaforo,
  puedeAnularFalta,
  puedeSuspender,
  resumenDisciplina,
  tieneDisciplina,
} from "./disciplina"

const estado = { semaforo: "amarillo" as const, llamados_pendientes: 1, faltas_vigentes: 0, llamados_por_falta: 3, faltas_para_suspension: 2 }

function resultado(extra: Partial<ResultadoLlamadoDTO> = {}): ResultadoLlamadoDTO {
  return {
    llamado: {
      id: 1, motivo: "Demora", orden_id: null, estado: "pendiente", falta_id: null, creado_en: "2026-12-11T14:00:00Z",
      anulado_en: null, motivo_anulacion: null, registrado_por_id: 3, anulado_por_id: null,
    },
    falta_creada: false,
    suspendido_hasta: null,
    estado_disciplinario: estado,
    ...extra,
  }
}

describe("avisoDeLlamado (SPEC-13 AC-166)", () => {
  it("un llamado sin consecuencias cuenta los pendientes", () => {
    expect(avisoDeLlamado(resultado())).toEqual({ tipo: "ok", texto: "Llamado registrado (1 de 3 antes de una falta)." })
  })

  it("avisa cuando el llamado completa una falta", () => {
    const r = resultado({ falta_creada: true, estado_disciplinario: { ...estado, llamados_pendientes: 0, faltas_vigentes: 1 } })
    const aviso = avisoDeLlamado(r)
    expect(aviso.tipo).toBe("info")
    expect(aviso.texto).toContain("Se completó una falta (1 de 2")
    expect(aviso.texto).toContain("Ya podés suspender")
  })

  it("avisa la suspensión automática con la fecha en la zona del laboratorio", () => {
    const r = resultado({ falta_creada: true, suspendido_hasta: "2026-12-18T17:30:00Z" })
    const aviso = avisoDeLlamado(r)
    expect(aviso.tipo).toBe("info")
    expect(aviso.texto).toContain("suspendida automáticamente hasta el 18/12/2026 14:30.")
  })
})

const falta: FaltaDTO = {
  id: 2, creada_en: "2026-12-11T14:00:00Z", usada_en_suspension_en: null, motivo: "Lente roto", orden_id: null,
  anulada_en: null, motivo_anulacion: null, vigente: true, registrado_por_id: 3, anulada_por_id: null,
}

function resultadoFalta(extra: Partial<ResultadoFaltaDTO> = {}): ResultadoFaltaDTO {
  return { falta, suspendido_hasta: null, estado_disciplinario: { ...estado, faltas_vigentes: 1 }, ...extra }
}

describe("avisoDeFalta (SPEC-13 AC-197)", () => {
  it("dice que es una falta directa y cuántas faltan para la suspensión", () => {
    const { texto } = avisoDeFalta(resultadoFalta())
    expect(texto).toContain("Falta directa registrada (1 de 2")
    expect(texto).toContain("Ya podés suspender")
  })

  it("muestra la suspensión automática con la fecha del laboratorio", () => {
    const { texto } = avisoDeFalta(resultadoFalta({ suspendido_hasta: "2026-12-18T17:30:00Z" }))
    expect(texto).toContain("suspendida automáticamente hasta el 18/12/2026 14:30.")
  })

  it("con la cuenta ya suspendida aclara que no se extiende (EC-83)", () => {
    const r = resultadoFalta({ estado_disciplinario: { ...estado, semaforo: "rojo", faltas_vigentes: 1 } })
    expect(avisoDeFalta(r).texto).toContain("no se extiende")
    expect(avisoDeFalta(r).texto).not.toContain("podés suspender")
  })
})

describe("faltas en el historial (SPEC-13 RN-102, RN-138)", () => {
  it("describe la situación de cada falta", () => {
    expect(estadoDeFalta(falta)).toBe("Vigente")
    expect(estadoDeFalta({ ...falta, vigente: false })).toBe("De un año anterior")
    expect(estadoDeFalta({ ...falta, vigente: false, usada_en_suspension_en: falta.creada_en })).toBe(
      "Usada en una suspensión automática",
    )
    expect(estadoDeFalta({ ...falta, vigente: false, anulada_en: falta.creada_en })).toBe("Anulada")
  })

  it("sólo se anula una directa vigente", () => {
    expect(puedeAnularFalta(falta)).toBe(true)
    expect(puedeAnularFalta({ ...falta, motivo: null })).toBe(false)
    expect(puedeAnularFalta({ ...falta, vigente: false })).toBe(false)
  })
})

describe("puedeSuspender (SPEC-13 RN-103, AC-167)", () => {
  it("sólo con una falta vigente y la cuenta activa", () => {
    expect(puedeSuspender({ faltas_vigentes: 1 }, "ACTIVO")).toBe(true)
    expect(puedeSuspender({ faltas_vigentes: 0 }, "ACTIVO")).toBe(false)
    expect(puedeSuspender({ faltas_vigentes: 1 }, "SUSPENDIDO")).toBe(false)
  })
})

describe("textos", () => {
  it("resumen con los umbrales vigentes", () => {
    expect(resumenDisciplina(estado)).toBe(
      "1 de 3 llamados antes de una falta · 0 de 2 faltas antes de una suspensión",
    )
  })

  it("etiqueta accesible del semáforo", () => {
    expect(etiquetaSemaforo("rojo")).toBe("Estado disciplinario: rojo (Suspendido)")
  })
})

describe("tieneDisciplina (RN-100)", () => {
  it("alcanza a estudiantes y docentes, no a los administradores", () => {
    expect(tieneDisciplina("ESTUDIANTE")).toBe(true)
    expect(tieneDisciplina("DOCENTE")).toBe(true)
    expect(tieneDisciplina("ADMIN_LOCAL")).toBe(false)
    expect(tieneDisciplina("SUPERADMIN")).toBe(false)
  })
})
