import { useState } from "react"
import { Button } from "../../../components/ui/Button"
import { Alert, Card, Field, Grid, SelectField, TextField, useInputStyle } from "../../../components/ui/Form"
import { ApiError, mensajeDeError } from "../../../lib/api"
import { useUsuario } from "../../auth/AuthContext"
import { SEDES, type Sede } from "../../auth/types"
import { AVISO_DATOS, etiquetasDeTexto, LARGO_CONTENIDO, validarNota, VISIBILIDAD_LABEL, type ErroresNota } from "../services/notas"
import { crearNota, editarNota, obtenerNota } from "../services/notasApi"
import type { EtiquetaCantidadDTO, NotaDTO, VisibilidadNota } from "../types"

type SedeElegida = Sede | "AMBAS"

/**
 * Alta y edición de una nota (GLO-05, SPEC-14 §4.4). Si otra pestaña la cambió
 * (`409 CONFLICTO_VERSION`), conserva lo escrito y toma la versión nueva para volver a guardar.
 */
export function NotaFormulario({
  nota,
  sugeridas,
  onGuardada,
  onCancelar,
}: {
  nota: NotaDTO | null
  sugeridas: EtiquetaCantidadDTO[]
  onGuardada: (n: NotaDTO) => void
  onCancelar: () => void
}) {
  const actor = useUsuario()
  const esSuper = actor.rol === "SUPERADMIN"
  const [titulo, setTitulo] = useState(nota?.titulo ?? "")
  const [contenido, setContenido] = useState(nota?.contenido ?? "")
  const [etiquetas, setEtiquetas] = useState(nota?.etiquetas.join(", ") ?? "")
  const [visibilidad, setVisibilidad] = useState<VisibilidadNota>(nota?.visibilidad ?? "EQUIPO")
  const [sede, setSede] = useState<SedeElegida>(nota?.sede ?? (esSuper ? "AMBAS" : (actor.sede ?? "Ushuaia")))
  const [version, setVersion] = useState(nota?.version ?? 1)
  const [errores, setErrores] = useState<ErroresNota>({})
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const estiloTexto = useInputStyle(Boolean(errores.contenido))
  const estiloEtiquetas = useInputStyle(Boolean(errores.etiquetas))

  const guardar = async () => {
    setError(null)
    const lista = etiquetasDeTexto(etiquetas)
    const encontrados = validarNota({ titulo, contenido, etiquetas: lista })
    setErrores(encontrados)
    if (Object.keys(encontrados).length) return
    const datos = {
      titulo: titulo.trim(),
      contenido: contenido.trim(),
      etiquetas: lista,
      visibilidad,
      ...(visibilidad === "EQUIPO" && esSuper ? { sede: sede === "AMBAS" ? null : sede } : {}),
    }
    setGuardando(true)
    try {
      onGuardada(nota ? await editarNota(nota.id, { ...datos, version }) : await crearNota(datos))
    } catch (e) {
      if (nota && e instanceof ApiError && e.code === "CONFLICTO_VERSION") {
        const actual = await obtenerNota(nota.id).catch(() => null)
        if (actual) setVersion(actual.version)
        setError("La nota cambió en otra pestaña. Revisá tu texto y guardá de nuevo para reemplazarla.")
      } else {
        setError(mensajeDeError(e))
      }
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card title={nota ? "Editar nota" : "Nueva nota"}>
      {error && <Alert>{error}</Alert>}
      <Alert tipo="info">{AVISO_DATOS}</Alert>
      <TextField label="Título" value={titulo} onChange={setTitulo} error={errores.titulo} />
      <Field label="Contenido" error={errores.contenido} hint={`Hasta ${LARGO_CONTENIDO} caracteres.`}>
        {(descripcionId) => (
          <textarea
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            rows={6}
            aria-describedby={descripcionId}
            style={{ ...estiloTexto, resize: "vertical" }}
          />
        )}
      </Field>
      <Grid>
        <Field label="Etiquetas" error={errores.etiquetas} hint="Separadas por coma, hasta 10.">
          {(descripcionId) => (
            <>
              <input
                value={etiquetas}
                onChange={(e) => setEtiquetas(e.target.value)}
                list="notas-etiquetas"
                placeholder="pañol, mantenimiento"
                aria-describedby={descripcionId}
                style={estiloEtiquetas}
              />
              <datalist id="notas-etiquetas">
                {sugeridas.map((s) => (
                  <option key={s.etiqueta} value={s.etiqueta} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <SelectField<VisibilidadNota>
          label="Quién la ve"
          value={visibilidad}
          onChange={setVisibilidad}
          options={(["EQUIPO", "PERSONAL"] as const).map((v) => ({ value: v, label: VISIBILIDAD_LABEL[v] }))}
        />
        {visibilidad === "EQUIPO" && esSuper && (
          <SelectField<SedeElegida>
            label="Sede"
            value={sede}
            onChange={setSede}
            options={[...SEDES.map((s) => ({ value: s, label: s })), { value: "AMBAS" as const, label: "Ambas sedes" }]}
          />
        )}
      </Grid>
      <div style={{ display: "flex", gap: 8 }}>
        <Button onClick={guardar} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar"}
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    </Card>
  )
}
