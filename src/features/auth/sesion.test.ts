import { describe, expect, it, vi } from "vitest"
import {
  avisaALasCopias,
  cierraEstaSesion,
  crearCanalSesion,
  esDuenoDelToken,
  leerClaimsToken,
  leerIdentidadToken,
  NOMBRE_CANAL_SESION,
  propagarCierre,
  type CanalBroadcast,
} from "./sesion"

function jwt(claims: unknown): string {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.firma`
}

const SID = "4459918f-8e23-44fd-a28b-35f166f657c7"

describe("leerClaimsToken", () => {
  it("devuelve los claims de un token bien formado", () => {
    expect(leerClaimsToken(jwt({ sub: "7", iat: 10 }))).toEqual({ sub: "7", iat: 10 })
  })

  it("devuelve null si el token no tiene la forma esperada", () => {
    expect(leerClaimsToken("")).toBeNull()
    expect(leerClaimsToken("a.b")).toBeNull()
    expect(leerClaimsToken("a.%%%.c")).toBeNull()
    expect(leerClaimsToken(jwt([1, 2]))).toBeNull()
    expect(leerClaimsToken(jwt("texto"))).toBeNull()
  })
})

describe("leerIdentidadToken", () => {
  it("lee sub como número y sid", () => {
    expect(leerIdentidadToken(jwt({ sub: "7", sid: SID }))).toEqual({ sub: 7, sid: SID })
  })

  it("un token sin sid (anterior a SPEC-12 Fase B) da sid null", () => {
    expect(leerIdentidadToken(jwt({ sub: "7" }))).toEqual({ sub: 7, sid: null })
  })

  it("devuelve null sin un sub numérico", () => {
    expect(leerIdentidadToken(jwt({ sid: SID }))).toBeNull()
    expect(leerIdentidadToken(jwt({ sub: 7 }))).toBeNull()
    expect(leerIdentidadToken(jwt({ sub: "7a" }))).toBeNull()
    expect(leerIdentidadToken(jwt({ sub: "" }))).toBeNull()
    expect(leerIdentidadToken("no-es-un-token")).toBeNull()
  })
})

describe("esDuenoDelToken (SPEC-12 RN-92)", () => {
  it("acepta el /auth/me del dueño del token", () => {
    expect(esDuenoDelToken(7, jwt({ sub: "7" }))).toBe(true)
  })

  it("rechaza el /auth/me de otro usuario, como el que devolvía la caché", () => {
    expect(esDuenoDelToken(6, jwt({ sub: "7" }))).toBe(false)
  })

  it("rechaza si el token no se puede leer", () => {
    expect(esDuenoDelToken(7, "a.b")).toBe(false)
  })
})

// ─── SPEC-12 Fase B ───────────────────────────────────────────────────────────

/** `BroadcastChannel` en memoria: entrega a las demás instancias con el mismo nombre. */
function canalFalso() {
  const instancias: CanalFalso[] = []
  class CanalFalso implements CanalBroadcast {
    readonly oyentes = new Set<(evento: MessageEvent) => void>()
    readonly enviados: unknown[] = []
    cerrado = false
    constructor(readonly nombre: string) {
      instancias.push(this)
    }
    postMessage(mensaje: unknown) {
      this.enviados.push(mensaje)
      for (const otra of instancias)
        if (otra !== this && otra.nombre === this.nombre && !otra.cerrado)
          otra.oyentes.forEach((fn) => fn({ data: mensaje } as MessageEvent))
    }
    addEventListener(_: "message", fn: (evento: MessageEvent) => void) {
      this.oyentes.add(fn)
    }
    removeEventListener(_: "message", fn: (evento: MessageEvent) => void) {
      this.oyentes.delete(fn)
    }
    close() {
      this.cerrado = true
    }
  }
  return { CanalFalso, instancias }
}

describe("crearCanalSesion (SPEC-12 RN-98)", () => {
  it("publica { tipo: 'cierre', sid } en prestamedios.sesion y la otra pestaña lo recibe", () => {
    const { CanalFalso, instancias } = canalFalso()
    const pestanaA = crearCanalSesion(CanalFalso)
    const pestanaB = crearCanalSesion(CanalFalso)
    const recibidos: string[] = []
    pestanaB.escuchar((sid) => recibidos.push(sid))

    pestanaA.publicarCierre(SID)

    expect(instancias[0].nombre).toBe(NOMBRE_CANAL_SESION)
    expect(instancias[0].enviados).toEqual([{ tipo: "cierre", sid: SID }])
    expect(recibidos).toEqual([SID])
  })

  it("ignora mensajes de otro tipo o mal formados", () => {
    const { CanalFalso, instancias } = canalFalso()
    const fn = vi.fn()
    crearCanalSesion(CanalFalso).escuchar(fn)
    const otra = new CanalFalso(NOMBRE_CANAL_SESION)
    for (const mensaje of [null, "cierre", { tipo: "otro", sid: SID }, { tipo: "cierre" }, { tipo: "cierre", sid: "" }])
      otra.postMessage(mensaje)
    expect(fn).not.toHaveBeenCalled()
    expect(instancias).toHaveLength(2)
  })

  it("deja de escuchar y cierra el canal", () => {
    const { CanalFalso, instancias } = canalFalso()
    const fn = vi.fn()
    const canal = crearCanalSesion(CanalFalso)
    canal.escuchar(fn)()
    new CanalFalso(NOMBRE_CANAL_SESION).postMessage({ tipo: "cierre", sid: SID })
    canal.cerrar()
    expect(fn).not.toHaveBeenCalled()
    expect(instancias[0].cerrado).toBe(true)
  })

  it("sin BroadcastChannel no falla y no hace nada", () => {
    const canal = crearCanalSesion(undefined)
    expect(() => canal.publicarCierre(SID)).not.toThrow()
    const dejar = canal.escuchar(vi.fn())
    expect(() => {
      dejar()
      canal.cerrar()
    }).not.toThrow()
  })
})

describe("cierraEstaSesion (SPEC-12 RN-98)", () => {
  it("cierra la pestaña cuyo token tiene ese sid", () => {
    expect(cierraEstaSesion(SID, jwt({ sub: "7", sid: SID }))).toBe(true)
  })

  it("un mensaje con otro sid no cierra la sesión (AC-137)", () => {
    expect(cierraEstaSesion("otro-sid", jwt({ sub: "7", sid: SID }))).toBe(false)
  })

  it("no hace nada sin sesión o con un token sin sid", () => {
    expect(cierraEstaSesion(SID, null)).toBe(false)
    expect(cierraEstaSesion(SID, jwt({ sub: "7" }))).toBe(false)
  })
})

describe("propagarCierre (SPEC-12 RN-97…RN-99, AC-137)", () => {
  const token = jwt({ sub: "7", sid: SID })

  function preparar(cerrarEnServidor = vi.fn(() => Promise.resolve())) {
    return { canal: { publicarCierre: vi.fn() }, cerrarEnServidor }
  }

  it("el cierre pedido por el usuario manda POST /auth/logout con el token anterior y publica", () => {
    const { canal, cerrarEnServidor } = preparar()
    propagarCierre({ token, canal, publicar: true, servidor: true, cerrarEnServidor })
    expect(cerrarEnServidor).toHaveBeenCalledWith(token)
    expect(canal.publicarCierre).toHaveBeenCalledWith(SID)
  })

  it("un cierre automático publica pero no llama al servidor (RN-99)", () => {
    const { canal, cerrarEnServidor } = preparar()
    propagarCierre({ token, canal, publicar: true, servidor: false, cerrarEnServidor })
    expect(cerrarEnServidor).not.toHaveBeenCalled()
    expect(canal.publicarCierre).toHaveBeenCalledWith(SID)
  })

  it("un cierre recibido por el canal no se vuelve a publicar", () => {
    const { canal, cerrarEnServidor } = preparar()
    propagarCierre({ token, canal, publicar: false, servidor: false, cerrarEnServidor })
    expect(canal.publicarCierre).not.toHaveBeenCalled()
  })

  it("un error del servidor se ignora (RN-97)", async () => {
    const fallo = Promise.reject(new Error("sin conexión"))
    const { canal, cerrarEnServidor } = preparar(vi.fn(() => fallo))
    expect(() =>
      propagarCierre({ token, canal, publicar: true, servidor: true, cerrarEnServidor }),
    ).not.toThrow()
    await expect(fallo.catch(() => "ignorado")).resolves.toBe("ignorado")
  })

  it("sin token no hace nada; un token sin sid llama al servidor pero no publica", () => {
    const { canal, cerrarEnServidor } = preparar()
    propagarCierre({ token: null, canal, publicar: true, servidor: true, cerrarEnServidor })
    expect(cerrarEnServidor).not.toHaveBeenCalled()
    const sinSid = jwt({ sub: "7" })
    propagarCierre({ token: sinSid, canal, publicar: true, servidor: true, cerrarEnServidor })
    expect(cerrarEnServidor).toHaveBeenCalledWith(sinSid)
    expect(canal.publicarCierre).not.toHaveBeenCalled()
  })
})

describe("avisaALasCopias (SPEC-12 RN-99 v1.0.3, EC-67, AC-137)", () => {
  it("avisan los cierres que valen para toda la sesión", () => {
    for (const codigo of ["TOKEN_SESION_CERRADA", "TOKEN_REVOCADO", "TOKEN_SESION_MAXIMA"])
      expect(avisaALasCopias(codigo)).toBe(true)
  })

  it("un token vencido o inválido es de esta pestaña: no cierra las copias", () => {
    for (const codigo of ["TOKEN_EXPIRADO", "TOKEN_INVALIDO", undefined]) expect(avisaALasCopias(codigo)).toBe(false)
  })
})
