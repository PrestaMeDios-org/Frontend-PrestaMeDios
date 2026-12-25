import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"
import { Button } from "../../../components/ui/Button"
import { DatePicker } from "../../../components/ui/DatePicker"
import { useConfirmar } from "../../../components/ui/Dialogo"
import { Alert, Card, Field, Grid, SelectField, TextField, useInputStyle } from "../../../components/ui/Form"
import { sumarDias } from "../../../components/ui/calendario/mes"
import { mensajeDeError } from "../../../lib/api"
import { hoyLab } from "../../../lib/fechas"
import { useC } from "../../../theme"
import { useSede, useUsuario } from "../../auth/AuthContext"
import { SEDES, type Sede } from "../../auth/types"
import {
  leerCargaAnual,
  MAX_DIAS,
  MAX_MOTIVO,
  puedeAnular,
  rangoLegible,
  resumenCarga,
  sedeLegible,
  TIPO_LABEL,
  visiblesPara,
} from "../services/diasNoHabiles"
import { anularRegistro, cargarAnio, crearRegistro, listarRegistros } from "../services/diasNoHabilesApi"
import type { RegistroDTO, TipoDiaNoHabil } from "../types"

/** "" hasta que se elija: "las dos sedes" tiene que ser una decisión, no un olvido (PD-02). */
type SedeElegida = Sede | "AMBAS" | ""
const OPCIONES_SEDE: { value: SedeElegida; label: string }[] = [
  { value: "", label: "Elegí la sede" },
  ...SEDES.map((s) => ({ value: s, label: s })),
  { value: "AMBAS", label: sedeLegible(null) },
]
const aSede = (s: Exclude<SedeElegida, "">): Sede | null => (s === "AMBAS" ? null : s)

/**
 * Feriados, asuetos y cierres del laboratorio (SPEC-15 §6, GLO-03, PRE-06). El `ADMIN_LOCAL`
 * carga y anula en su sede; lo de las dos sedes y la carga anual son del `SUPERADMIN` (RN-142).
 */
export function DiasNoHabilesPage() {
  const C = useC()
  const usuario = useUsuario()
  const { sedeVista, puedeElegir } = useSede()
  const confirmar = useConfirmar()
  const sedePropia = puedeElegir ? null : usuario.sede
  const [anio, setAnio] = useState(() => hoyLab().getFullYear())
  const [registros, setRegistros] = useState<RegistroDTO[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const raiz = useRef<HTMLDivElement>(null)

  // El aviso está arriba y la acción pudo hacerse desde el final de la página.
  useEffect(() => {
    if (aviso || error) raiz.current?.scrollTo({ top: 0 })
  }, [aviso, error, version])

  useEffect(() => {
    const ac = new AbortController()
    listarRegistros(anio, ac.signal)
      .then(setRegistros)
      .catch((e) => !ac.signal.aborted && setError(mensajeDeError(e)))
    return () => ac.abort()
  }, [anio, version])

  const elegirAnio = (nuevo: number) => {
    if (nuevo === anio) return
    setRegistros(null)
    setError(null)
    setAviso(null)
    setAnio(nuevo)
  }

  const guardado = useCallback((mensaje: string) => {
    setError(null)
    setAviso(mensaje)
    setVersion((v) => v + 1)
  }, [])

  const alIntentar = useCallback(() => setAviso(null), [])

  const anular = async (r: RegistroDTO) => {
    const ok = await confirmar({
      titulo: "Anular el registro",
      mensaje: `${rangoLegible(r)} · ${sedeLegible(r.sede)} · ${r.motivo}. Deja de contar como no hábil y queda en la lista como anulado.`,
      aceptar: "Anular",
      peligro: true,
    })
    if (!ok) return
    setAviso(null)
    try {
      await anularRegistro(r.id)
      guardado(`"${r.motivo}" quedó anulado.`)
    } catch (e) {
      setError(mensajeDeError(e))
      setVersion((v) => v + 1) // p. ej. ya lo anuló otra persona
    }
  }

  const lista = registros && visiblesPara(registros, puedeElegir ? sedeVista : null)
  const texto: CSSProperties = { fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.textMuted }
  const celda: CSSProperties = { padding: "9px 10px", textAlign: "left", verticalAlign: "top" }

  return (
    <div
      ref={raiz}
      style={{
        padding: "24px 28px",
        flex: 1,
        overflowY: "auto",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)", // la tabla se desplaza sola, no la página
        gap: 16,
        alignContent: "start",
      }}
    >
      <Alert tipo="info">
        Rige para las solicitudes, aprobaciones y ajustes nuevos: lo ya aprobado no cambia. Los fines de semana no hace
        falta cargarlos.
      </Alert>
      {error && <Alert>{error}</Alert>}
      {aviso && <Alert tipo="ok">{aviso}</Alert>}

      <AltaRegistro
        key={sedeVista ?? "ambas"}
        sedePropia={sedePropia}
        sedeInicial={sedeVista ?? ""}
        onIntento={alIntentar}
        onGuardado={(r) => {
          elegirAnio(Number(r.desde.slice(0, 4)))
          guardado(`Se cargó "${r.motivo}": ${rangoLegible(r)}.`)
        }}
      />

      {puedeElegir && registros && (
        <CargaAnual
          key={anio}
          anio={anio}
          abiertaAlInicio={!registros.some((r) => r.tipo === "FERIADO" && r.anulado_en === null)}
          onIntento={alIntentar}
          onGuardado={guardado}
        />
      )}

      <Card
        title={`Registros de ${anio}`}
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="ghost" onClick={() => elegirAnio(anio - 1)}>
              ‹ {anio - 1}
            </Button>
            <Button variant="ghost" onClick={() => elegirAnio(anio + 1)}>
              {anio + 1} ›
            </Button>
          </div>
        }
      >
        {!lista || lista.length === 0 ? (
          <span style={texto}>
            {lista ? `No hay registros de ${anio}.` : error ? "No se pudieron cargar los registros." : "Cargando…"}
          </span>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text }}>
              <thead>
                <tr style={{ color: C.textMuted, fontSize: 12 }}>
                  {["Fechas", "Tipo", "Sede", "Motivo", "Cargó", ""].map((h) => (
                    <th key={h || "acciones"} scope="col" style={{ ...celda, fontWeight: 600 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lista.map((r) => {
                  const anulado = r.anulado_en !== null
                  const color = anulado ? C.textFaint : undefined
                  return (
                    <tr key={r.id} style={{ borderTop: `1px solid ${C.border}`, color }}>
                      <td style={{ ...celda, whiteSpace: "nowrap", textDecoration: anulado ? "line-through" : undefined }}>
                        {rangoLegible(r)}
                      </td>
                      <td style={celda}>{TIPO_LABEL[r.tipo]}</td>
                      <td style={{ ...celda, whiteSpace: "nowrap" }}>{sedeLegible(r.sede)}</td>
                      <td style={{ ...celda, minWidth: 180, overflowWrap: "anywhere" }}>{r.motivo}</td>
                      <td style={celda}>{r.creado_por ? `${r.creado_por.nombre} ${r.creado_por.apellido}` : "—"}</td>
                      <td style={{ ...celda, textAlign: "right" }}>
                        {anulado ? (
                          <span>
                            Anulado{r.anulado_por ? ` por ${r.anulado_por.nombre} ${r.anulado_por.apellido}` : ""}
                          </span>
                        ) : (
                          puedeAnular(r, sedePropia) && (
                            <Button variant="ghost" onClick={() => anular(r)}>
                              Anular
                            </Button>
                          )
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

/** Un campo de fecha con su título; sin `<label>`, que volvería a abrir el desplegable al elegir. */
function CampoFecha({ titulo, ...props }: { titulo: string } & Parameters<typeof DatePicker>[0]) {
  const C = useC()
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
      <span style={{ fontFamily: "'Outfit',sans-serif", fontSize: 12.5, fontWeight: 600, color: C.text }}>{titulo}</span>
      <DatePicker ariaLabel={titulo} {...props} />
    </div>
  )
}

function AltaRegistro({
  sedePropia,
  sedeInicial,
  onIntento,
  onGuardado,
}: {
  sedePropia: Sede | null
  sedeInicial: SedeElegida
  onIntento: () => void
  onGuardado: (r: RegistroDTO) => void
}) {
  const [tipo, setTipo] = useState<TipoDiaNoHabil>("CIERRE")
  const [sede, setSede] = useState<SedeElegida>(sedePropia ?? sedeInicial)
  const [desde, setDesde] = useState("")
  const [hasta, setHasta] = useState("")
  const [motivo, setMotivo] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const completo = sede !== "" && desde !== "" && motivo.trim() !== ""

  const guardar = async () => {
    if (sede === "") return
    setGuardando(true)
    setError(null)
    onIntento()
    try {
      const r = await crearRegistro({ tipo, sede: aSede(sede), desde, hasta: hasta || desde, motivo: motivo.trim() })
      setDesde("")
      setHasta("")
      setMotivo("")
      onGuardado(r)
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card title="Cargar un día o un período">
      <Grid min={170}>
        <SelectField
          label="Tipo"
          value={tipo}
          onChange={setTipo}
          options={(["CIERRE", "ASUETO", "FERIADO"] as const).map((t) => ({ value: t, label: TIPO_LABEL[t] }))}
        />
        <SelectField
          label="Sede"
          value={sede}
          onChange={setSede}
          disabled={sedePropia !== null}
          options={sedePropia ? [{ value: sedePropia, label: sedePropia }] : OPCIONES_SEDE}
        />
        <CampoFecha
          titulo="Desde"
          value={desde}
          onChange={(d) => {
            setDesde(d)
            if (hasta && (hasta < d || hasta > sumarDias(d, MAX_DIAS - 1))) setHasta("")
          }}
        />
        <CampoFecha
          titulo="Hasta (si es más de un día)"
          value={hasta}
          onChange={setHasta}
          min={desde || undefined}
          max={desde ? sumarDias(desde, MAX_DIAS - 1) : undefined}
          borrable
        />
      </Grid>
      <TextField
        label="Motivo"
        value={motivo}
        onChange={(m) => setMotivo(m.slice(0, MAX_MOTIVO))}
        placeholder="Por ejemplo: paro docente"
        hint="Lo puede ver cualquier usuario del sistema."
      />
      {error && <Alert>{error}</Alert>}
      <div>
        <Button onClick={guardar} disabled={!completo || guardando}>
          {guardando ? "Guardando…" : "Cargar"}
        </Button>
      </div>
    </Card>
  )
}

/** Feriados y asuetos de un año, pegados como lista, con vista previa (RN-143). */
function CargaAnual({
  anio,
  abiertaAlInicio,
  onIntento,
  onGuardado,
}: {
  anio: number
  abiertaAlInicio: boolean
  onIntento: () => void
  onGuardado: (mensaje: string) => void
}) {
  const C = useC()
  const estilo = useInputStyle()
  const [abierta, setAbierta] = useState(abiertaAlInicio)
  const [tipo, setTipo] = useState<"FERIADO" | "ASUETO">("FERIADO")
  const [sede, setSede] = useState<SedeElegida>("AMBAS")
  const [lista, setLista] = useState("")
  const [previa, setPrevia] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { dias, errores } = leerCargaAnual(lista, anio)
  const texto: CSSProperties = { fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text }

  const confirmarCarga = async () => {
    if (sede === "") return
    setGuardando(true)
    setError(null)
    onIntento()
    try {
      const r = await cargarAnio(
        anio,
        dias.map((d) => ({ tipo, sede: aSede(sede), desde: d.fecha, hasta: d.fecha, motivo: d.motivo })),
      )
      setLista("")
      setPrevia(false)
      onGuardado(resumenCarga(r.creados.length, r.omitidos.length))
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card
      title={`Carga anual de ${anio}`}
      actions={
        <Button variant="ghost" onClick={() => setAbierta((a) => !a)}>
          {abierta ? "Ocultar" : "Abrir"}
        </Button>
      }
    >
      {abierta && !previa && (
        <>
          <Grid min={170}>
            <SelectField
              label="Tipo"
              value={tipo}
              onChange={setTipo}
              options={(["FERIADO", "ASUETO"] as const).map((t) => ({ value: t, label: TIPO_LABEL[t] }))}
            />
            <SelectField label="Sede" value={sede} onChange={setSede} options={OPCIONES_SEDE} />
          </Grid>
          <Field label="Un día por línea: dd/mm motivo" hint="Repetir la carga no duplica: lo que ya está se saltea.">
            {(descripcionId) => (
              <textarea
                rows={6}
                value={lista}
                onChange={(e) => setLista(e.target.value)}
                aria-describedby={descripcionId}
                placeholder={"25/05 Revolución de Mayo\n09/07 Día de la Independencia"}
                style={{ ...estilo, resize: "vertical" }}
              />
            )}
          </Field>
          {errores.length > 0 && (
            <Alert>
              {errores.map((e) => (
                <div key={e.linea}>
                  Línea {e.linea}: {e.mensaje}
                </div>
              ))}
            </Alert>
          )}
          <div>
            <Button onClick={() => setPrevia(true)} disabled={sede === "" || dias.length === 0 || errores.length > 0}>
              Ver antes de cargar
            </Button>
          </div>
        </>
      )}
      {abierta && previa && sede !== "" && (
        <>
          <span style={texto}>
            {TIPO_LABEL[tipo]} · {sedeLegible(aSede(sede))} · {dias.length === 1 ? "1 día" : `${dias.length} días`}
          </span>
          <ul style={{ ...texto, margin: 0, paddingLeft: 18, display: "grid", gap: 4, maxHeight: 260, overflowY: "auto" }}>
            {dias.map((d) => (
              <li key={d.fecha} style={{ overflowWrap: "anywhere" }}>
                {rangoLegible({ desde: d.fecha, hasta: d.fecha })} · {d.motivo}
              </li>
            ))}
          </ul>
          {error && <Alert>{error}</Alert>}
          <div style={{ display: "flex", gap: 8 }}>
            <Button onClick={confirmarCarga} disabled={guardando}>
              {guardando ? "Cargando…" : "Confirmar carga"}
            </Button>
            <Button variant="ghost" onClick={() => setPrevia(false)} disabled={guardando}>
              Volver a editar
            </Button>
          </div>
        </>
      )}
    </Card>
  )
}
