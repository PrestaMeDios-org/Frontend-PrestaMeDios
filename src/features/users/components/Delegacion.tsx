import { useCallback, useEffect, useState } from "react"
import { Button } from "../../../components/ui/Button"
import { useConfirmar } from "../../../components/ui/Dialogo"
import { Alert, Card, Grid, TextField } from "../../../components/ui/Form"
import { mensajeDeError } from "../../../lib/api"
import { useC } from "../../../theme"
import { useUsuario } from "../../auth/AuthContext"
import { obtenerParametro } from "../../config/services/configApi"
import { fechaLab } from "../services/disciplina"
import {
  esTitular,
  fechaDeAtajo,
  MOTIVO_FIN_LABEL,
  validarVencimiento,
  venceEnDeFecha,
} from "../services/delegacion"
import { delegarRol, listarDelegaciones, revocarDelegacion } from "../services/usersApi"
import type { DelegacionDTO, UsuarioDetalleDTO } from "../types"

const MAX_DIAS_POR_DEFECTO = 60

/**
 * "Delegar mi rol" en la ficha de un Administrador Local, sólo para titulares
 * (GLO-01, SPEC-13 §6.4, RN-112, RN-115).
 */
export function DelegarRol({
  usuario,
  onDelegado,
}: {
  usuario: UsuarioDetalleDTO
  /** Recibe el aviso para mostrarlo fuera de la ficha, que queda desactualizada. */
  onDelegado: (aviso: string) => void
}) {
  const confirmar = useConfirmar()
  const [maxDias, setMaxDias] = useState(MAX_DIAS_POR_DEFECTO)
  const [fecha, setFecha] = useState(() => fechaDeAtajo("semana"))
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    obtenerParametro("delegacion.max_dias")
      .then((p) => typeof p.valor === "number" && setMaxDias(p.valor))
      .catch(() => undefined) // el backend valida igual (RN-115)
  }, [])

  const errorFecha = validarVencimiento(fecha, maxDias)
  const delegar = async () => {
    setError(null)
    if (errorFecha) return
    const ok = await confirmar({
      titulo: `Delegar tu rol en ${usuario.nombre} ${usuario.apellido}`,
      mensaje:
        `Hasta el ${fecha.split("-").reverse().join("/")} a las 23:59, tendrá el rol de Superadministrador ` +
        "en ambas sedes. Sus sesiones se cierran ahora y al terminar. Podés revocarla antes.",
      aceptar: "Delegar",
    })
    if (!ok) return
    setEnviando(true)
    try {
      const d = await delegarRol(usuario.id, venceEnDeFecha(fecha), motivo.trim() || undefined)
      onDelegado(
        `${usuario.nombre} ${usuario.apellido} tiene tu rol de Superadministrador hasta el ` +
          `${fechaLab(d.vence_en)}. La podés revocar desde la pestaña Delegaciones.`,
      )
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card title="Delegar mi rol de Superadministrador (GLO-01)">
      {error && <Alert>{error}</Alert>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="ghost" onClick={() => setFecha(fechaDeAtajo("dia"))}>
          Hasta mañana
        </Button>
        <Button variant="ghost" onClick={() => setFecha(fechaDeAtajo("semana"))}>
          Una semana
        </Button>
      </div>
      <Grid>
        <TextField
          label="Hasta el día (inclusive)"
          type="date"
          value={fecha}
          onChange={setFecha}
          error={errorFecha}
          hint={`Vence a las 23:59 de ese día; como máximo ${maxDias} días.`}
        />
        <TextField label="Motivo (opcional)" value={motivo} onChange={setMotivo} placeholder="Vacaciones de enero" />
      </Grid>
      <div>
        <Button onClick={delegar} disabled={enviando || !!errorFecha}>
          {enviando ? "Delegando…" : "Delegar mi rol"}
        </Button>
      </div>
    </Card>
  )
}

/** Delegaciones activas y pasadas; "Revocar" sólo para titulares (RN-117, D-11). */
export function DelegacionesLista() {
  const actor = useUsuario()
  const C = useC()
  const confirmar = useConfirmar()
  const [filas, setFilas] = useState<DelegacionDTO[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const cargar = useCallback(() => {
    listarDelegaciones()
      .then(setFilas)
      .catch((e) => setError(mensajeDeError(e)))
  }, [])
  useEffect(cargar, [cargar])

  const revocar = async (d: DelegacionDTO) => {
    const nombre = d.delegado ? `${d.delegado.nombre} ${d.delegado.apellido}` : "el delegado"
    const ok = await confirmar({
      titulo: "Revocar la delegación",
      mensaje: `${nombre} vuelve a ser Administrador Local de ${d.sede_original} y sus sesiones se cierran.`,
      aceptar: "Revocar",
      peligro: true,
    })
    if (!ok) return
    setError(null)
    try {
      await revocarDelegacion(d.id)
      setAviso(`Delegación revocada: ${nombre} volvió a su sede.`)
      cargar()
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  const persona = (p: DelegacionDTO["delegante"]) => (p ? `${p.apellido}, ${p.nombre}` : "—")
  const celda = { padding: "9px 10px", fontFamily: "'Inter',sans-serif", fontSize: 13, color: C.text, borderBottom: `1px solid ${C.borderLight}` }
  const encabezado = { ...celda, fontFamily: "'Outfit',sans-serif", fontSize: 12, color: C.textMuted, textAlign: "left" as const }
  return (
    <Card title="Delegaciones del rol de Superadministrador">
      {error && <Alert>{error}</Alert>}
      {aviso && <Alert tipo="ok">{aviso}</Alert>}
      {filas && filas.length === 0 && (
        <span style={{ fontFamily: "'Inter',sans-serif", fontSize: 13, opacity: 0.6 }}>
          Todavía no hubo delegaciones. Se delega desde la ficha de un Administrador Local.
        </span>
      )}
      {filas && filas.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={encabezado}>Delegado</th>
                <th style={encabezado}>Delegó</th>
                <th style={encabezado}>Sede original</th>
                <th style={encabezado}>Hasta</th>
                <th style={encabezado}>Estado</th>
                <th style={encabezado}>Motivo</th>
                <th style={encabezado} />
              </tr>
            </thead>
            <tbody>
              {filas.map((d) => (
                <tr key={d.id}>
                  <td style={celda}>{persona(d.delegado)}</td>
                  <td style={celda}>{persona(d.delegante)}</td>
                  <td style={celda}>{d.sede_original}</td>
                  <td style={celda}>{fechaLab(d.vence_en)}</td>
                  <td style={celda}>{d.activa ? "Activa" : MOTIVO_FIN_LABEL[d.motivo_fin ?? "VENCIDA"]}</td>
                  <td style={{ ...celda, color: C.textMuted }}>{d.motivo ?? "—"}</td>
                  <td style={celda}>
                    {d.activa && esTitular(actor) && (
                      <Button variant="ghost" onClick={() => revocar(d)}>
                        Revocar
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
