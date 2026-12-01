import { describe, expect, it } from "vitest"
import { ApiError } from "../../../lib/api"
import type { EstadoDetalle, LineaOrden, Orden } from "../types"
import { filasDeEntregas, filtrarFilas, mensajeDeErrorMostrador, mismoDiaLab } from "./entregasVista"

// 2026-11-30 12:00 en Ushuaia (UTC-3).
const AHORA = new Date("2026-11-30T15:00:00Z")

let siguienteLinea = 1
const linea = (estado: EstadoDetalle, retiro: string, devolucion: string, p: Partial<LineaOrden> = {}): LineaOrden => ({
  id: siguienteLinea++,
  equipamientoId: 12,
  unidadId: 101,
  estado,
  retiro: new Date(retiro),
  devolucion: new Date(devolucion),
  finOcupacion: new Date(devolucion),
  entregadoEn: null,
  devueltoEn: null,
  observacionDevolucion: null,
  motivoCancelacion: null,
  ...p,
})

const orden = (id: number, lineas: LineaOrden[], p: Partial<Orden> = {}): Orden => ({
  id,
  solicitanteId: 7,
  solicitante: { id: 7, nombre: "Ana", apellido: "Pérez", nombreCompleto: "Ana Pérez" },
  sede: "Ushuaia",
  asignaturaId: 3,
  estado: "aprobada",
  situacion: "en_curso",
  demorado: false,
  fechaSolicitud: new Date("2026-11-20T12:00:00Z"),
  resueltoEn: null,
  motivoResolucion: null,
  observacionDocente: null,
  esRenovado: false,
  avalArchivoId: null,
  retiro: lineas[0]?.retiro ?? null,
  devolucion: lineas[0]?.devolucion ?? null,
  lineas,
  ...p,
})

describe("filasDeEntregas", () => {
  it("reparte las líneas: reservado a entregar, entregado en préstamo, el resto afuera", () => {
    const o = orden(1, [
      linea("reservado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z"),
      linea("entregado", "2026-11-28T13:00:00Z", "2026-12-02T18:00:00Z"),
      linea("devuelto", "2026-11-25T13:00:00Z", "2026-11-26T18:00:00Z"),
      linea("cancelado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z"),
    ])
    const { entregar, prestamo } = filasDeEntregas([o], AHORA)
    expect(entregar.map((f) => f.linea.estado)).toEqual(["reservado"])
    expect(prestamo.map((f) => f.linea.estado)).toEqual(["entregado"])
    expect(entregar[0]!.solicitante).toBe("Ana Pérez")
  })

  it("ignora las órdenes que no están aprobadas", () => {
    const o = orden(1, [linea("reservado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z")], { estado: "cancelada" })
    expect(filasDeEntregas([o], AHORA)).toEqual({ entregar: [], prestamo: [] })
  })

  it("para entregar: por retiro ascendente, con marcas de vencido y de hoy", () => {
    const manana = orden(1, [linea("reservado", "2026-12-01T13:00:00Z", "2026-12-03T18:00:00Z")])
    const hoyTarde = orden(2, [linea("reservado", "2026-11-30T19:00:00Z", "2026-12-02T18:00:00Z")])
    const vencida = orden(3, [linea("reservado", "2026-11-30T13:00:00Z", "2026-12-02T18:00:00Z")])
    const filas = filasDeEntregas([manana, hoyTarde, vencida], AHORA).entregar
    expect(filas.map((f) => f.orden.id)).toEqual([3, 2, 1])
    expect(filas.map((f) => f.marca)).toEqual(["vencido", "hoy", null])
  })

  it("en préstamo: primero las demoradas, después por devolución", () => {
    const vuelveManana = orden(1, [linea("entregado", "2026-11-28T13:00:00Z", "2026-12-01T18:00:00Z")])
    const vuelveHoy = orden(2, [linea("entregado", "2026-11-28T13:00:00Z", "2026-11-30T20:00:00Z")])
    const demoradaVieja = orden(3, [linea("entregado", "2026-11-20T13:00:00Z", "2026-11-25T18:00:00Z")])
    const demoradaHoy = orden(4, [linea("entregado", "2026-11-28T13:00:00Z", "2026-11-30T13:00:00Z")])
    const filas = filasDeEntregas([vuelveManana, vuelveHoy, demoradaVieja, demoradaHoy], AHORA).prestamo
    expect(filas.map((f) => f.orden.id)).toEqual([3, 4, 2, 1])
    expect(filas.map((f) => f.marca)).toEqual(["demorado", "demorado", "hoy", null])
  })

  it("sin datos del solicitante muestra el id", () => {
    const o = orden(1, [linea("reservado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z")], { solicitante: null })
    expect(filasDeEntregas([o], AHORA).entregar[0]!.solicitante).toBe("Usuario #7")
  })
})

describe("mismoDiaLab", () => {
  it("compara en la hora del laboratorio, no en UTC", () => {
    // 30/11 22:00 y 30/11 23:30 en Ushuaia son el 1/12 en UTC para la segunda.
    expect(mismoDiaLab(new Date("2026-12-01T01:00:00Z"), new Date("2026-12-01T02:30:00Z"))).toBe(true)
    expect(mismoDiaLab(new Date("2026-12-01T01:00:00Z"), new Date("2026-12-01T03:30:00Z"))).toBe(false)
  })
})

describe("filtrarFilas", () => {
  const filas = filasDeEntregas(
    [
      orden(15, [linea("reservado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z", { equipamientoId: 1, unidadId: 9 })]),
      orden(16, [linea("reservado", "2026-12-02T13:00:00Z", "2026-12-04T18:00:00Z", { equipamientoId: 2 })], {
        solicitante: { id: 8, nombre: "Joaquín", apellido: "Ríos", nombreCompleto: "Joaquín Ríos" },
      }),
    ],
    AHORA,
  ).entregar
  const equipo = (id: number) => (id === 1 ? "Cámara Sony" : "Trípode")
  const unidad = (id: number | null) => (id === 9 ? "CAM-S-01 · locker 3" : "")

  it("sin texto devuelve todas", () => {
    expect(filtrarFilas(filas, "  ")).toHaveLength(2)
  })

  it("busca por solicitante sin tildes ni mayúsculas, por número de orden, equipo y unidad", () => {
    expect(filtrarFilas(filas, "joaquin").map((f) => f.orden.id)).toEqual([16])
    expect(filtrarFilas(filas, "#15").map((f) => f.orden.id)).toEqual([15])
    expect(filtrarFilas(filas, "sony", equipo).map((f) => f.orden.id)).toEqual([15])
    expect(filtrarFilas(filas, "cam-s-01", equipo, unidad).map((f) => f.orden.id)).toEqual([15])
  })
})

describe("mensajeDeErrorMostrador", () => {
  it("unidad que no está en el estante (EC-L06, EC-L07)", () => {
    const e = new ApiError(409, "detalle", "TRANSICION_ESTADO_INVALIDA")
    expect(mensajeDeErrorMostrador(e, "CAM-S-01")).toMatch(/^CAM-S-01 no está en el estante.*cancelación forzada/)
  })

  it("línea que otro administrador ya gestionó", () => {
    const e = new ApiError(409, "detalle", "TRANSICION_INVALIDA", {}, { estado_actual: "entregado", detalle_id: 3 })
    expect(mensajeDeErrorMostrador(e)).toMatch(/ya está entregado/)
  })

  it("motivo faltante, orden fuera de alcance y otros", () => {
    expect(mensajeDeErrorMostrador(new ApiError(422, "x", "MOTIVO_REQUERIDO"))).toMatch(/motivo/)
    expect(mensajeDeErrorMostrador(new ApiError(404, "x", "ORDEN_NO_ENCONTRADA"))).toMatch(/no es de tu sede/)
    expect(mensajeDeErrorMostrador(new ApiError(500, "Falla", "OTRO"))).toBe("Falla")
    expect(mensajeDeErrorMostrador(new Error("red"))).toMatch(/conexión/)
  })
})
