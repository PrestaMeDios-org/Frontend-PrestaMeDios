import { useState } from "react"
import { Button } from "../../../components/ui/Button"
import { Alert, Field, useInputStyle } from "../../../components/ui/Form"
import { Modal } from "../../../components/ui/Modal"
import { useC } from "../../../theme"

interface Props {
  titulo: string
  /** Equipo y unidad que vuelven, para confirmar que es la correcta. */
  detalle: string
  onClose: () => void
  /** Registra la devolución; si falla, devuelve el mensaje a mostrar. */
  onConfirmar: (observacion: string, aMantenimiento: boolean) => Promise<string | null>
}

/**
 * Recibir la devolución en el mostrador (PRE-13, RN-L20): observación del estado físico,
 * que queda en el historial de la unidad (PRE-12), y "vuelve con daño", que la pasa a
 * mantenimiento en la misma operación.
 */
export function DevolucionModal({ titulo, detalle, onClose, onConfirmar }: Props) {
  const C = useC()
  const [observacion, setObservacion] = useState("")
  const [aMantenimiento, setAMantenimiento] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const estilo = useInputStyle()

  const confirmar = async () => {
    setEnviando(true)
    setError(await onConfirmar(observacion.trim(), aMantenimiento))
    setEnviando(false)
  }

  return (
    <Modal titulo={titulo} onClose={onClose} ancho={520} cerrarAfuera={false} conCerrar>
      <p style={{ margin: 0, fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text }}>{detalle}</p>
      <Field label="Observación (opcional)">
        <textarea
          value={observacion}
          maxLength={500}
          rows={3}
          placeholder="Estado en que vuelve: accesorios, golpes, faltantes… Queda en el historial de la unidad."
          onChange={(e) => {
            setObservacion(e.target.value)
            setError(null)
          }}
          style={{ ...estilo, resize: "vertical" }}
        />
      </Field>
      <label
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          fontFamily: "'Inter',sans-serif",
          fontSize: 13,
          color: C.text,
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={aMantenimiento}
          onChange={(e) => {
            setAMantenimiento(e.target.checked)
            setError(null)
          }}
          style={{ marginTop: 2 }}
        />
        <span>
          <strong>Vuelve con daño: pasar a mantenimiento.</strong>
          <span style={{ display: "block", fontSize: 12, color: C.textMuted }}>
            La unidad no se va a poder asignar hasta que se reactive desde Control de Stock.
          </span>
        </span>
      </label>
      {error && <Alert>{error}</Alert>}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <Button variant="ghost" onClick={onClose} disabled={enviando}>
          Volver
        </Button>
        <Button onClick={() => void confirmar()} disabled={enviando}>
          {enviando ? "Guardando…" : "Registrar devolución"}
        </Button>
      </div>
    </Modal>
  )
}
