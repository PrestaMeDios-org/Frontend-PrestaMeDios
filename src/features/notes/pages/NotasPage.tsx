import { useCallback, useEffect, useState, type CSSProperties } from "react"
import { Button } from "../../../components/ui/Button"
import { useConfirmar } from "../../../components/ui/Dialogo"
import { Alert } from "../../../components/ui/Form"
import { SearchInput } from "../../../components/ui/Input"
import { mensajeDeError } from "../../../lib/api"
import { useC } from "../../../theme"
import { useUsuario } from "../../auth/AuthContext"
import { NotaFormulario } from "../components/NotaFormulario"
import { NotaTarjeta } from "../components/NotaTarjeta"
import { archivarNota, listarEtiquetas, listarNotas } from "../services/notasApi"
import type { EtiquetaCantidadDTO, FiltrosNotas, NotaDTO } from "../types"

const POR_PAGINA = 20
type Alcance = "todas" | "mias" | "equipo"

/** Anotaciones privadas e internas de los administradores (GLO-05, SPEC-14 §4.4). */
export function NotasPage() {
  const actor = useUsuario()
  const C = useC()
  const confirmar = useConfirmar()
  const [q, setQ] = useState("")
  const [etiqueta, setEtiqueta] = useState<string | null>(null)
  const [alcance, setAlcance] = useState<Alcance>("todas")
  const [archivadas, setArchivadas] = useState(false)
  const [notas, setNotas] = useState<NotaDTO[]>([])
  const [total, setTotal] = useState(0)
  const [sugeridas, setSugeridas] = useState<EtiquetaCantidadDTO[]>([])
  const [editando, setEditando] = useState<NotaDTO | "nueva" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)

  const filtros = useCallback(
    (offset: number): FiltrosNotas => ({
      q: q.trim().length >= 2 ? q.trim() : "",
      etiqueta: etiqueta ?? "",
      visibilidad: alcance === "equipo" ? "EQUIPO" : "",
      mias: alcance === "mias",
      archivadas,
      limit: POR_PAGINA,
      offset,
    }),
    [q, etiqueta, alcance, archivadas],
  )

  const cargar = useCallback(
    (signal?: AbortSignal) => {
      setError(null)
      setCargando(true)
      listarNotas(filtros(0), signal)
        .then((p) => {
          setNotas(p.items)
          setTotal(p.total)
        })
        .catch((e) => !signal?.aborted && setError(mensajeDeError(e)))
        .finally(() => !signal?.aborted && setCargando(false))
      listarEtiquetas()
        .then(setSugeridas)
        .catch(() => undefined)
    },
    [filtros],
  )

  useEffect(() => {
    const ac = new AbortController()
    cargar(ac.signal)
    return () => ac.abort()
  }, [cargar])

  const cargarMas = async () => {
    try {
      const p = await listarNotas(filtros(notas.length))
      setNotas((actuales) => [...actuales, ...p.items])
      setTotal(p.total)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  const alternarArchivo = async (n: NotaDTO) => {
    const archivar = !n.archivada_en
    if (
      archivar &&
      !(await confirmar({
        titulo: "Archivar la nota",
        mensaje: `"${n.titulo}" deja de aparecer en la lista. La podés recuperar desde "Ver archivadas".`,
        aceptar: "Archivar",
      }))
    )
      return
    try {
      await archivarNota(n.id, archivar)
      setAviso(archivar ? "Nota archivada." : "Nota desarchivada.")
      cargar()
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  // RN-125, D-04: archiva el autor, o el Superadministrador una nota del equipo.
  const puedeArchivar = (n: NotaDTO) =>
    n.puede_editar || (actor.rol === "SUPERADMIN" && n.visibilidad === "EQUIPO")

  const chip = (activo: boolean): CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "6px 13px",
    borderRadius: 100,
    border: `1.5px solid ${activo ? C.crimson : C.border}`,
    background: activo ? C.crimson : C.card,
    color: activo ? "white" : C.textMuted,
    fontFamily: "'Outfit',sans-serif",
    fontSize: 12.5,
    cursor: "pointer",
  })

  return (
    <div style={{ padding: "24px 28px", flex: 1, overflowY: "auto", display: "grid", gap: 16, alignContent: "start" }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <SearchInput value={q} onChange={setQ} placeholder="Buscar en título y contenido…" />
        {(["todas", "mias", "equipo"] as const).map((a) => (
          <button key={a} type="button" aria-pressed={alcance === a} onClick={() => setAlcance(a)} style={chip(alcance === a)}>
            {a === "todas" ? "Todas" : a === "mias" ? "Mías" : "Del equipo"}
          </button>
        ))}
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontFamily: "'Inter',sans-serif", fontSize: 12.5, color: C.textMuted }}>
          <input type="checkbox" checked={archivadas} onChange={(e) => setArchivadas(e.target.checked)} />
          Ver archivadas
        </label>
        <span style={{ marginLeft: "auto" }}>
          <Button onClick={() => setEditando("nueva")}>+ Nueva nota</Button>
        </span>
      </div>

      {(sugeridas.length > 0 || etiqueta) && (
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
          {/* La etiqueta del filtro puede no estar entre las sugeridas (p. ej. si se archivó su
              última nota): se muestra igual para poder quitarla. */}
          {etiqueta && !sugeridas.slice(0, 12).some((s) => s.etiqueta === etiqueta) && (
            <button type="button" aria-pressed onClick={() => setEtiqueta(null)} style={chip(true)}>
              #{etiqueta} ✕
            </button>
          )}
          {sugeridas.slice(0, 12).map((s) => (
            <button
              key={s.etiqueta}
              type="button"
              aria-pressed={etiqueta === s.etiqueta}
              onClick={() => setEtiqueta(etiqueta === s.etiqueta ? null : s.etiqueta)}
              style={chip(etiqueta === s.etiqueta)}
            >
              #{s.etiqueta} <span style={{ opacity: 0.7 }}>{s.cantidad}</span>
            </button>
          ))}
        </div>
      )}

      {error && <Alert>{error}</Alert>}
      {aviso && <Alert tipo="ok">{aviso}</Alert>}

      {editando && (
        <NotaFormulario
          key={editando === "nueva" ? "nueva" : editando.id}
          nota={editando === "nueva" ? null : editando}
          sugeridas={sugeridas}
          onCancelar={() => setEditando(null)}
          onGuardada={() => {
            setAviso(editando === "nueva" ? "Nota creada." : "Cambios guardados.")
            setEditando(null)
            cargar()
          }}
        />
      )}

      {cargando && notas.length === 0 ? (
        <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.textMuted }}>Cargando notas…</span>
      ) : notas.length === 0 ? (
        <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.textMuted }}>
          {archivadas ? "No hay notas archivadas." : "No hay notas para estos filtros. Creá la primera con “+ Nueva nota”."}
        </span>
      ) : (
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
          {notas.map((n) => (
            <NotaTarjeta
              key={n.id}
              nota={n}
              puedeArchivar={puedeArchivar(n)}
              onEditar={() => setEditando(n)}
              onArchivar={() => alternarArchivo(n)}
              onEtiqueta={setEtiqueta}
            />
          ))}
        </div>
      )}
      {notas.length < total && (
        <div>
          <Button variant="ghost" onClick={cargarMas}>
            Cargar más ({total - notas.length})
          </Button>
        </div>
      )}
    </div>
  )
}
