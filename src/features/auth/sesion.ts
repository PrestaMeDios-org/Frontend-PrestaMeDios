// ─── Identidad de la sesión de esta pestaña (SPEC-12) ─────────────────────────
// Lee los claims del token sin verificar la firma (eso lo hace el backend): sirve para
// comparar lo que muestra la interfaz con el dueño del token de la pestaña.

/** Claims del JWT, o `null` si el token no tiene la forma `cabecera.claims.firma`. */
export function leerClaimsToken(token: string): Record<string, unknown> | null {
  const partes = token.split(".")
  if (partes.length !== 3) return null
  try {
    const base64 = partes[1].replace(/-/g, "+").replace(/_/g, "/")
    const relleno = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=")
    const claims: unknown = JSON.parse(atob(relleno))
    return claims && typeof claims === "object" && !Array.isArray(claims)
      ? (claims as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export interface IdentidadToken {
  /** Id del usuario dueño del token (`sub`). */
  sub: number
  /** Identificador de la sesión (`sid`); `null` en tokens anteriores a SPEC-12 Fase B. */
  sid: string | null
}

/** `sub` (id del usuario) y `sid` del token, o `null` si el token no los trae bien. */
export function leerIdentidadToken(token: string): IdentidadToken | null {
  const claims = leerClaimsToken(token)
  if (!claims || typeof claims.sub !== "string" || !/^\d+$/.test(claims.sub)) return null
  return { sub: Number(claims.sub), sid: typeof claims.sid === "string" ? claims.sid : null }
}

/**
 * ¿El usuario que devolvió `/auth/me` es el dueño del token de esta pestaña? (SPEC-12
 * RN-92). Si no lo es, la respuesta vino de una caché o de un proxy y no se usa.
 */
export function esDuenoDelToken(usuarioId: number, token: string): boolean {
  return leerIdentidadToken(token)?.sub === usuarioId
}

// ─── Cierre de sesión entre pestañas (SPEC-12 Fase B, RN-97…RN-99) ───────────
// Las copias de una pestaña comparten el `sid` del token. Al cerrar sesión en una, las
// demás se enteran por `BroadcastChannel` (D-04) y, si el navegador no lo tiene, por el
// `401 TOKEN_SESION_CERRADA` de su próximo pedido (RN-96).

export const NOMBRE_CANAL_SESION = "prestamedios.sesion"

export interface MensajeCierre {
  tipo: "cierre"
  sid: string
}

/** Lo que se usa de `BroadcastChannel`; se inyecta para probarlo sin navegador. */
export interface CanalBroadcast {
  postMessage(mensaje: unknown): void
  addEventListener(tipo: "message", fn: (evento: MessageEvent) => void): void
  removeEventListener(tipo: "message", fn: (evento: MessageEvent) => void): void
  close(): void
}

export type ConstructorCanal = new (nombre: string) => CanalBroadcast

export interface CanalSesion {
  /** Avisa a las demás pestañas que la sesión `sid` se cerró (RN-98). */
  publicarCierre(sid: string): void
  /** Llama a `fn` con el `sid` de cada cierre publicado por otra pestaña. Devuelve la baja. */
  escuchar(fn: (sid: string) => void): () => void
  cerrar(): void
}

function esMensajeCierre(dato: unknown): dato is MensajeCierre {
  if (!dato || typeof dato !== "object") return false
  const { tipo, sid } = dato as Record<string, unknown>
  return tipo === "cierre" && typeof sid === "string" && sid !== ""
}

/**
 * Canal `prestamedios.sesion`. Sin `BroadcastChannel` (navegadores viejos), publicar y
 * escuchar no hacen nada: el respaldo es el `401` del próximo pedido (RN-98).
 */
export function crearCanalSesion(
  Canal: ConstructorCanal | undefined = globalThis.BroadcastChannel as ConstructorCanal | undefined,
): CanalSesion {
  if (typeof Canal !== "function") {
    return { publicarCierre: () => undefined, escuchar: () => () => undefined, cerrar: () => undefined }
  }
  const canal = new Canal(NOMBRE_CANAL_SESION)
  return {
    publicarCierre: (sid) => canal.postMessage({ tipo: "cierre", sid } satisfies MensajeCierre),
    escuchar: (fn) => {
      const alRecibir = (evento: MessageEvent) => {
        if (esMensajeCierre(evento.data)) fn(evento.data.sid)
      }
      canal.addEventListener("message", alRecibir)
      return () => canal.removeEventListener("message", alRecibir)
    },
    cerrar: () => canal.close(),
  }
}

/**
 * Códigos de `401` que valen para toda la sesión y no sólo para el token de esta pestaña:
 * esos cierres avisan a las copias (RN-99, spec v1.0.3). `TOKEN_EXPIRADO` no está: una copia
 * puede tener un token renovado y vigente con el mismo `sid` (EC-67).
 */
const CIERRES_DE_TODA_LA_SESION = new Set(["TOKEN_SESION_CERRADA", "TOKEN_REVOCADO", "TOKEN_SESION_MAXIMA"])

/** ¿Un cierre automático por este código de error tiene que avisar a las demás pestañas? (RN-99) */
export function avisaALasCopias(codigo: string | undefined): boolean {
  return codigo !== undefined && CIERRES_DE_TODA_LA_SESION.has(codigo)
}

/** ¿Un cierre publicado con `sid` corresponde a la sesión del token de esta pestaña? (RN-98) */
export function cierraEstaSesion(sid: string, token: string | null): boolean {
  return token !== null && leerIdentidadToken(token)?.sid === sid
}

export interface OpcionesCierre {
  /** Token de la pestaña antes de borrarlo. */
  token: string | null
  canal: Pick<CanalSesion, "publicarCierre">
  /** Avisar a las demás pestañas (no, si el cierre vino del canal). */
  publicar: boolean
  /** Cerrar la sesión en el servidor: sólo cuando lo pide el usuario (RN-97, RN-99). */
  servidor: boolean
  cerrarEnServidor: (token: string) => Promise<unknown>
}

/**
 * Efectos de cerrar la sesión, después de limpiar el estado local (RN-97…RN-99): publica el
 * `sid` en el canal y, si lo pidió el usuario, manda `POST /auth/logout` con el token anterior
 * sin esperar la respuesta e ignorando sus errores (la sesión local ya se cerró).
 */
export function propagarCierre({ token, canal, publicar, servidor, cerrarEnServidor }: OpcionesCierre): void {
  if (!token) return
  const sid = leerIdentidadToken(token)?.sid ?? null
  if (publicar && sid) canal.publicarCierre(sid)
  if (servidor) cerrarEnServidor(token).catch(() => undefined)
}
