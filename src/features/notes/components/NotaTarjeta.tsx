import { useState, type CSSProperties } from "react"
import { Button } from "../../../components/ui/Button"
import { useC } from "../../../theme"
import { fechaLab } from "../../users/services/disciplina"
import { extracto, textoVisibilidad } from "../services/notas"
import type { NotaDTO } from "../types"

/** Una nota en la lista (GLO-05, SPEC-14 §4.4). */
export function NotaTarjeta({
  nota,
  puedeArchivar,
  onEditar,
  onArchivar,
  onEtiqueta,
}: {
  nota: NotaDTO
  puedeArchivar: boolean
  onEditar: () => void
  onArchivar: () => void
  onEtiqueta: (etiqueta: string) => void
}) {
  const C = useC()
  const [abierta, setAbierta] = useState(false)
  const corta = extracto(nota.contenido)
  const larga = corta !== nota.contenido.trim()
  const personal = nota.visibilidad === "PERSONAL"
  const chip: CSSProperties = {
    padding: "2px 9px",
    borderRadius: 100,
    border: "none",
    background: C.mineBg,
    color: C.mine,
    fontFamily: "'Inter',sans-serif",
    fontSize: 11.5,
    fontWeight: 600,
    cursor: "pointer",
  }
  return (
    <article
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        padding: 16,
        display: "grid",
        gap: 10,
        alignContent: "start",
        opacity: nota.archivada_en ? 0.75 : 1,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <h3 style={{ margin: 0, fontFamily: "'Outfit',sans-serif", fontSize: 15, fontWeight: 700, color: C.text }}>
          {nota.titulo}
        </h3>
        <span
          style={{
            flexShrink: 0,
            padding: "2px 9px",
            borderRadius: 100,
            background: personal ? C.premiumBg : C.crimsonLight,
            color: personal ? C.premium : C.crimson,
            fontFamily: "'Inter',sans-serif",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {textoVisibilidad(nota)}
        </span>
      </div>
      <p style={{ margin: 0, fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text, whiteSpace: abierta ? "pre-wrap" : "normal" }}>
        {abierta ? nota.contenido : corta}
      </p>
      {larga && (
        <button
          type="button"
          onClick={() => setAbierta((a) => !a)}
          style={{ justifySelf: "start", border: "none", background: "none", padding: 0, color: C.mine, cursor: "pointer", fontSize: 12.5 }}
        >
          {abierta ? "Ver menos" : "Ver todo"}
        </button>
      )}
      {nota.etiquetas.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {nota.etiquetas.map((e) => (
            <button key={e} type="button" style={chip} onClick={() => onEtiqueta(e)} title={`Ver las notas con "${e}"`}>
              #{e}
            </button>
          ))}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 12, color: C.textMuted }}>
          {nota.autor ? `${nota.autor.nombre} ${nota.autor.apellido}` : "—"} · {fechaLab(nota.actualizada_en)}
          {nota.archivada_en && " · Archivada"}
        </span>
        <span style={{ display: "flex", gap: 6 }}>
          {nota.puede_editar && !nota.archivada_en && (
            <Button variant="ghost" onClick={onEditar}>
              Editar
            </Button>
          )}
          {puedeArchivar && (
            <Button variant="ghost" onClick={onArchivar}>
              {nota.archivada_en ? "Desarchivar" : "Archivar"}
            </Button>
          )}
        </span>
      </div>
    </article>
  )
}
