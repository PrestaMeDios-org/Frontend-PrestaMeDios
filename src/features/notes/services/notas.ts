// ─── Anotaciones (GLO-05, SPEC-14 Fase A): reglas que se prueban sin navegador ─
import type { NotaDTO, VisibilidadNota } from "../types"

export const MAX_ETIQUETAS = 10
export const LARGO_ETIQUETA = 30
export const LARGO_TITULO = 150
export const LARGO_CONTENIDO = 5000

/** Igual que el backend (RN-121): minúsculas, sin `#` ni espacios en los extremos, sin repetir. */
export function normalizarEtiquetas(crudas: string[]): string[] {
  const resultado: string[] = []
  for (const cruda of crudas) {
    const e = cruda.trim().replace(/^#+/, "").trim().toLowerCase()
    if (e && !resultado.includes(e)) resultado.push(e)
  }
  return resultado
}

/** Etiquetas escritas separadas por coma: "Pañol, #Taller" → ["pañol", "taller"]. */
export const etiquetasDeTexto = (texto: string) => normalizarEtiquetas(texto.split(","))

export interface ErroresNota {
  titulo?: string
  contenido?: string
  etiquetas?: string
}

export function validarNota(d: { titulo: string; contenido: string; etiquetas: string[] }): ErroresNota {
  const errores: ErroresNota = {}
  const titulo = d.titulo.trim()
  if (!titulo) errores.titulo = "Poné un título."
  else if (titulo.length > LARGO_TITULO) errores.titulo = `Hasta ${LARGO_TITULO} caracteres.`
  const contenido = d.contenido.trim()
  if (!contenido) errores.contenido = "Escribí el contenido."
  else if (contenido.length > LARGO_CONTENIDO) errores.contenido = `Hasta ${LARGO_CONTENIDO} caracteres.`
  if (d.etiquetas.length > MAX_ETIQUETAS) errores.etiquetas = `Hasta ${MAX_ETIQUETAS} etiquetas.`
  else if (d.etiquetas.some((e) => e.length > LARGO_ETIQUETA))
    errores.etiquetas = `Cada etiqueta tiene hasta ${LARGO_ETIQUETA} caracteres.`
  return errores
}

/** Primeras líneas del contenido para la tarjeta. */
export function extracto(contenido: string, largo = 180): string {
  const plano = contenido.replace(/\s+/g, " ").trim()
  return plano.length <= largo ? plano : `${plano.slice(0, largo - 1).trimEnd()}…`
}

/** "Personal", "Del equipo · Ushuaia" o "Del equipo · Ambas sedes" (RN-122). */
export function textoVisibilidad(n: Pick<NotaDTO, "visibilidad" | "sede">): string {
  if (n.visibilidad === "PERSONAL") return "Personal"
  return `Del equipo · ${n.sede ?? "Ambas sedes"}`
}

export const VISIBILIDAD_LABEL: Record<VisibilidadNota, string> = {
  PERSONAL: "Personal (sólo yo)",
  EQUIPO: "Del equipo (administradores de la sede)",
}

/** Aviso de RN-128: no cargar datos personales sensibles. */
export const AVISO_DATOS =
  "No cargues DNI, teléfonos, datos de salud ni otros datos personales sensibles: las notas del equipo las leen otros administradores."
