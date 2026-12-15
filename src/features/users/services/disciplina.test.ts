import { describe, expect, it } from "vitest"
import type { ResultadoLlamadoDTO } from "../types"
import { avisoDeLlamado, etiquetaSemaforo, puedeSuspender, resumenDisciplina } from "./disciplina"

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
