import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { Button } from "../../../components/ui/Button"
import { usePedirTexto } from "../../../components/ui/Dialogo"
import { Alert, Card } from "../../../components/ui/Form"
import { mensajeDeError } from "../../../lib/api"
import { useC } from "../../../theme"
import type { EstadoCuenta } from "../../auth/types"
import {
  avisoDeLlamado,
  ESTADO_LLAMADO_LABEL,
  fechaLab,
  puedeSuspender,
  resumenDisciplina,
} from "../services/disciplina"
import { anularLlamado, obtenerDisciplina, registrarLlamado, suspenderPorSancion } from "../services/usersApi"
import type { DisciplinaDTO, LlamadoPropioDTO } from "../types"
import { Semaforo } from "./Semaforo"

/**
 * Ficha disciplinaria de un estudiante para administradores (USR-09, SPEC-13 §5.7):
 * semáforo, registrar y anular llamados, faltas, suspensiones y "Suspender" con falta vigente.
 */
export function DisciplinaPanel({
  usuarioId,
  estadoCuenta,
  onCambio,
}: {
  usuarioId: number
  estadoCuenta: EstadoCuenta
  /** Avisa que cambió el semáforo o el estado de la cuenta (para recargar el directorio). */
  onCambio: () => void
}) {
  const pedirTexto = usePedirTexto()
  const [disciplina, setDisciplina] = useState<DisciplinaDTO | null>(null)
  const [estado, setEstado] = useState(estadoCuenta)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tipo: "ok" | "info"; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const cargar = useCallback(() => {
    obtenerDisciplina(usuarioId)
      .then(setDisciplina)
      .catch((e) => setError(mensajeDeError(e, "No se pudo cargar el historial disciplinario.")))
  }, [usuarioId])
  useEffect(cargar, [cargar])

  const pedirMotivo = (titulo: string, aceptar: string) =>
    pedirTexto({ titulo, etiqueta: "Motivo", aceptar, minimo: 3 })

  const accion = async (hacer: () => Promise<void>) => {
    setError(null)
    setAviso(null)
    setOcupado(true)
    try {
      await hacer()
      cargar()
      onCambio()
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setOcupado(false)
    }
  }

  const registrar = async () => {
    const motivo = await pedirMotivo("Registrar llamado de atención", "Registrar")
    if (!motivo) return
    await accion(async () => {
      const r = await registrarLlamado(usuarioId, motivo)
      if (r.suspendido_hasta) setEstado("SUSPENDIDO")
      setAviso(avisoDeLlamado(r))
    })
  }

  const anular = async (llamadoId: number) => {
    const motivo = await pedirMotivo("Anular llamado de atención", "Anular")
    if (!motivo) return
    await accion(async () => {
      await anularLlamado(usuarioId, llamadoId, motivo)
      setAviso({ tipo: "ok", texto: "Llamado anulado. Ya no cuenta para una falta." })
    })
  }

  const suspender = async () => {
    const motivo = await pedirMotivo("Suspender por sanción", "Suspender")
    if (!motivo) return
    await accion(async () => {
      const u = await suspenderPorSancion(usuarioId, motivo)
      setEstado(u.estado)
      setAviso({
        tipo: "info",
        texto: `Cuenta suspendida${u.suspendido_hasta ? ` hasta el ${fechaLab(u.suspendido_hasta)}` : ""}.`,
      })
    })
  }

  return (
    <Card title="Historial disciplinario (USR-09)">
      {error && <Alert>{error}</Alert>}
      {aviso && <Alert tipo={aviso.tipo}>{aviso.texto}</Alert>}
      {!disciplina ? (
        !error && <TextoTenue>Cargando…</TextoTenue>
      ) : (
        <>
          <ResumenDisciplina d={disciplina} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button onClick={registrar} disabled={ocupado}>
              Registrar llamado de atención
            </Button>
            {puedeSuspender(disciplina, estado) && (
              <Button variant="ghost" onClick={suspender} disabled={ocupado}>
                Suspender
              </Button>
            )}
          </div>
          <ListasDisciplina d={disciplina} onAnular={ocupado ? undefined : anular} />
        </>
      )}
    </Card>
  )
}

/** Semáforo, contadores y suspensión vigente; compartido con "Mi historial disciplinario". */
export function ResumenDisciplina({ d }: { d: DisciplinaDTO<LlamadoPropioDTO> }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <Semaforo valor={d.semaforo} />
      <TextoTenue>{resumenDisciplina(d)}</TextoTenue>
      {d.suspendido_hasta && <TextoTenue>· Suspendida hasta el {fechaLab(d.suspendido_hasta)}</TextoTenue>}
    </div>
  )
}

/** Llamados, faltas y suspensiones. Con `onAnular`, los pendientes muestran "Anular". */
export function ListasDisciplina({
  d,
  onAnular,
}: {
  d: DisciplinaDTO<LlamadoPropioDTO>
  onAnular?: (llamadoId: number) => void
}) {
  const C = useC()
  const item: CSSProperties = {
    display: "flex",
    gap: 10,
    alignItems: "baseline",
    flexWrap: "wrap",
    padding: "8px 0",
    borderBottom: `1px solid ${C.borderLight}`,
    fontFamily: "'Inter',sans-serif",
    fontSize: 13,
    color: C.text,
  }
  const subtitulo: CSSProperties = {
    margin: "8px 0 0",
    fontFamily: "'Outfit',sans-serif",
    fontSize: 13.5,
    fontWeight: 700,
    color: C.text,
  }
  return (
    <div>
      <h4 style={subtitulo}>Llamados de atención</h4>
      {d.llamados.length === 0 ? (
        <TextoTenue>No hay llamados registrados.</TextoTenue>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {d.llamados.map((l) => (
            <li key={l.id} style={{ ...item, opacity: l.estado === "anulado" ? 0.6 : 1 }}>
              <TextoTenue>{fechaLab(l.creado_en)}</TextoTenue>
              <span style={{ flex: 1, minWidth: 180 }}>
                {l.motivo}
                {l.orden_id && <TextoTenue> · Solicitud N° {l.orden_id}</TextoTenue>}
                {l.motivo_anulacion && <TextoTenue> · Anulado: {l.motivo_anulacion}</TextoTenue>}
              </span>
              <TextoTenue>{ESTADO_LLAMADO_LABEL[l.estado]}</TextoTenue>
              {onAnular && l.estado === "pendiente" && (
                <Button variant="ghost" onClick={() => onAnular(l.id)}>
                  Anular
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <h4 style={subtitulo}>Faltas</h4>
      {d.faltas.length === 0 ? (
        <TextoTenue>No hay faltas.</TextoTenue>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {d.faltas.map((f) => (
            <li key={f.id} style={item}>
              <TextoTenue>{fechaLab(f.creada_en)}</TextoTenue>
              <span>
                {f.vigente ? "Vigente" : f.usada_en_suspension_en ? "Usada en una suspensión automática" : "Vencida"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <h4 style={subtitulo}>Suspensiones por sanción</h4>
      {d.suspensiones.length === 0 ? (
        <TextoTenue>No hubo suspensiones.</TextoTenue>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {d.suspensiones.map((s) => (
            <li key={s.id} style={item}>
              <TextoTenue>{fechaLab(s.fecha)}</TextoTenue>
              <span>{s.motivo}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TextoTenue({ children }: { children: ReactNode }) {
  const C = useC()
  return <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 12.5, color: C.textMuted }}>{children}</span>
}
